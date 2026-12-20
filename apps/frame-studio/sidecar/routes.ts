import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

import {
  type EventStream,
  type Studio,
  openStudio,
  readJsonBody,
  sendJson,
} from "@cardanvil/frame-kit/studio";

import type { InstallStatus, RepoState } from "../src/sidecarProtocol.ts";
import { hasDependencies, installDependencies } from "./dependencies.ts";
import { type Preview, clearPreview, startPreview } from "./preview.ts";

export interface Routes {
  /** Answers `url` if it is one of the sidecar's routes; false if not. */
  handle: (
    req: IncomingMessage,
    res: ServerResponse,
    url: URL,
  ) => Promise<boolean>;
  close: () => Promise<void>;
}

interface OpenRepo {
  readonly root: string;
  readonly studio: Studio;
  readonly preview: Preview;
}

/** A repository chosen, whose dependencies are installing before it opens. */
interface Installing {
  readonly root: string;
  status: InstallStatus;
}

/** How many lines of an install's output the window is sent. */
const LOG_LINES = 200;
/** How often, at most, the window hears of an install's progress. */
const LOG_EVERY_MS = 150;

/**
 * The sidecar's own routes — the open repository and its preview — in front
 * of the studio's, which answer once a repository is open.
 */
export function createRoutes(options: {
  previewDir: string;
  events: EventStream;
}): Routes {
  const { previewDir, events } = options;
  let repo: OpenRepo | undefined;
  let installing: Installing | undefined;
  /** The folder whose studio is starting, so it is named while it does. */
  let starting: string | undefined;
  /** Opening is slow; a second open waits for the first instead of racing it. */
  let opening: Promise<unknown> = Promise.resolve();

  async function closeRepo(): Promise<void> {
    const current = repo;
    repo = undefined;
    installing = undefined;
    if (current) {
      await Promise.all([current.studio.close(), current.preview.close()]);
    }
  }

  /**
   * Installs `root`'s dependencies, then opens it, unless it was closed or another was opened
   * meanwhile. Runs on after the request that started it has been answered.
   */
  function install(root: string): void {
    const current: Installing = {
      root,
      status: { state: "running", log: [], error: null },
    };
    installing = current;
    const log: string[] = [];
    let timer: NodeJS.Timeout | undefined;
    const report = () => {
      timer = undefined;
      if (installing === current) {
        current.status = { ...current.status, log: [...log] };
        events.send({ type: "install", status: current.status });
      }
    };
    report();
    installDependencies(root, (line) => {
      log.push(line);
      if (log.length > LOG_LINES) {
        log.shift();
      }
      timer ??= setTimeout(report, LOG_EVERY_MS);
    }).then(
      () => {
        clearTimeout(timer);
        if (installing === current) {
          queueOpen(root).catch((error: unknown) => {
            fail(current, log, error);
          });
        }
      },
      (error: unknown) => {
        clearTimeout(timer);
        fail(current, log, error);
      },
    );
  }

  function fail(current: Installing, log: string[], error: unknown): void {
    if (installing === current) {
      current.status = {
        state: "failed",
        log: [...log],
        error: error instanceof Error ? error.message : String(error),
      };
      events.send({ type: "install", status: current.status });
    }
  }

  async function openRepo(root: string): Promise<void> {
    await closeRepo();
    if (!(await hasDependencies(root))) {
      install(root);
      events.send({ type: "repo", root });
      return;
    }
    starting = root;
    try {
      const studio = await openStudio({ root, events });
      const preview = await startPreview({
        root,
        dir: previewDir,
        onChange: (status) => {
          events.send({ type: "preview", status });
        },
      });
      repo = { root, studio, preview };
    } finally {
      starting = undefined;
    }
    events.send({ type: "repo", root });
  }

  /** Opens `root` once any open under way has finished, instead of racing it. */
  function queueOpen(root: string): Promise<void> {
    const next = opening.then(() => openRepo(root));
    opening = next.catch(() => undefined);
    return next;
  }

  const describe = (): RepoState => ({
    root: repo?.root ?? installing?.root ?? starting ?? null,
    previewDir,
    preview: repo?.preview.status() ?? null,
    install: installing?.status ?? null,
  });

  return {
    handle: async (req, res, url) => {
      switch (url.pathname) {
        case "/api/repo":
          if (req.method === "POST") {
            const body = await readJsonBody(req);
            const given =
              typeof body === "object" && body !== null && "root" in body
                ? body.root
                : undefined;
            if (typeof given !== "string" || given === "") {
              sendJson(res, 400, { error: "root must be a folder's path" });
              return true;
            }
            const root = path.resolve(given);
            const info = await stat(root).catch(() => undefined);
            if (!info?.isDirectory()) {
              sendJson(res, 400, { error: `${root} is not a folder` });
              return true;
            }
            await queueOpen(root);
          }
          sendJson(res, 200, describe());
          return true;
        case "/api/repo/install":
          // Again, after an install that failed.
          if (req.method === "POST" && installing?.status.state === "failed") {
            install(installing.root);
          }
          sendJson(res, 200, describe());
          return true;
        case "/api/repo/close":
          await closeRepo();
          await clearPreview(previewDir);
          events.send({ type: "repo", root: null });
          sendJson(res, 200, describe());
          return true;
        default:
          if (repo) {
            return repo.studio.handle(req, res, url);
          }
          if (url.pathname.startsWith("/api/")) {
            sendJson(res, 409, { error: "no repository is open" });
            return true;
          }
          return false;
      }
    },
    close: closeRepo,
  };
}

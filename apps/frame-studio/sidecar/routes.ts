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

import type { RepoState } from "../src/sidecarProtocol.ts";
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
  /** Opening is slow; a second open waits for the first instead of racing it. */
  let opening: Promise<unknown> = Promise.resolve();

  async function closeRepo(): Promise<void> {
    const current = repo;
    repo = undefined;
    if (current) {
      await Promise.all([current.studio.close(), current.preview.close()]);
    }
  }

  async function openRepo(root: string): Promise<OpenRepo> {
    await closeRepo();
    const studio = await openStudio({ root, events });
    const preview = await startPreview({
      root,
      dir: previewDir,
      onChange: (status) => {
        events.send({ type: "preview", status });
      },
    });
    repo = { root, studio, preview };
    events.send({ type: "repo", root });
    return repo;
  }

  const describe = (): RepoState => ({
    root: repo?.root ?? null,
    previewDir,
    preview: repo?.preview.status() ?? null,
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
            const next = opening.then(() => openRepo(root));
            opening = next.catch(() => undefined);
            await next;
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

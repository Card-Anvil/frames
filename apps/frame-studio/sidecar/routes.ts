import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

import {
  type EventStream,
  type Studio,
  readJsonBody,
  sendJson,
} from "@cardanvil/frame-kit/studio";

import type {
  InstallStatus,
  NewFrameOptions,
  NewFrameRequest,
  NewRepoRequest,
  PsdRunRequest,
  PsdRunResult,
  RepoState,
} from "../src/sidecarProtocol.ts";
import { hasDependencies, installDependencies } from "./dependencies.ts";
import { type Kit, buildWindowKit, loadKit } from "./kit.ts";
import { gitUserName, repoOwner } from "./gitInfo.ts";
import { LAYOUTS, supportedLayouts } from "./scaffold/layouts.ts";
import { migrateScaffold, scaffoldStatus } from "./scaffold/migrations.ts";
import { checkNewFrame, writeNewFrame } from "./scaffold/newFrame.ts";
import { createRepository } from "./scaffold/repo.ts";
import { type Preview, clearPreview, startPreview } from "./preview.ts";
import { createRecipe, findRecipes, psdArgs, runFrameKit } from "./psd.ts";
import {
  frameKitStatus,
  outdatedPins,
  updateFrameKit,
  updatePins,
  validate,
} from "./updates.ts";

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
  readonly kit: Kit;
  readonly studio: Studio;
  readonly preview: Preview;
  /** The window's frame-kit module, built the first time the window asks. */
  windowKit?: Promise<string>;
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
      await current.kit.close();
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
      const kit = await loadKit(root);
      try {
        const studio = await kit.studio.openStudio({ root, events });
        const preview = await startPreview({
          root,
          dir: previewDir,
          packaging: kit.packaging,
          onChange: (status) => {
            events.send({ type: "preview", status });
          },
        });
        repo = { root, kit, studio, preview };
      } catch (error) {
        await kit.close();
        throw error;
      }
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
    kit: repo?.kit.state ?? null,
  });

  /** The open repository's folder, once it has loaded; null with a 409 sent if none has. */
  const openRoot = (res: ServerResponse): string | null => {
    if (repo === undefined) {
      sendJson(res, 409, { error: "no repository is open" });
      return null;
    }
    return repo.root;
  };

  return {
    handle: async (req, res, url) => {
      switch (url.pathname) {
        case "/api/repos/new": {
          if (req.method !== "POST") {
            return false;
          }
          // Shapes the form sends; the checks that matter are createRepository's.
          const body = (await readJsonBody(req)) as Partial<NewRepoRequest>;
          if (typeof body.dir !== "string" || typeof body.name !== "string") {
            sendJson(res, 400, { error: "dir and name are required" });
            return true;
          }
          const request: NewRepoRequest = {
            dir: path.resolve(body.dir),
            name: body.name,
            description: body.description ?? "",
            author: body.author ?? "",
          };
          try {
            await createRepository(request);
          } catch (error) {
            sendJson(res, 400, {
              error: error instanceof Error ? error.message : String(error),
            });
            return true;
          }
          await queueOpen(request.dir);
          sendJson(res, 200, describe());
          return true;
        }
        case "/api/frames/new": {
          const root = openRoot(res);
          if (root === null) {
            return true;
          }
          if (req.method !== "POST") {
            const supported = await supportedLayouts(root);
            const options: NewFrameOptions = {
              layouts: LAYOUTS.map((layout) => ({
                key: layout.key,
                label: layout.label,
                description: layout.description,
                available: supported.has(layout.key),
              })),
              owner: await repoOwner(root),
              author: await gitUserName(root),
            };
            sendJson(res, 200, options);
            return true;
          }
          const request = (await readJsonBody(req)) as NewFrameRequest;
          const supported = await supportedLayouts(root);
          const missing = request.layouts.filter((key) => !supported.has(key));
          const problem =
            missing.length > 0
              ? `This repository's frame-kit has no ${missing.map((key) => LAYOUTS.find((layout) => layout.key === key)?.label ?? key).join(" or ")} layout. Update frame-kit first.`
              : await checkNewFrame(root, request);
          if (problem !== null) {
            sendJson(res, 400, { error: problem });
            return true;
          }
          await writeNewFrame(root, request);
          sendJson(res, 200, { slug: request.slug });
          return true;
        }
        case "/api/scaffold": {
          const root = openRoot(res);
          if (root !== null) {
            sendJson(res, 200, await scaffoldStatus(root));
          }
          return true;
        }
        case "/api/scaffold/migrate": {
          const root = openRoot(res);
          if (root !== null && req.method === "POST") {
            sendJson(res, 200, await migrateScaffold(root));
          }
          return true;
        }
        case "/api/psd": {
          const root = openRoot(res);
          if (root === null) {
            return true;
          }
          if (req.method !== "POST") {
            sendJson(res, 200, { recipes: await findRecipes(root) });
            return true;
          }
          const request = (await readJsonBody(req)) as Partial<PsdRunRequest>;
          let args: string[];
          try {
            if (
              typeof request.recipe !== "string" ||
              request.step === undefined
            ) {
              throw new Error("recipe and step are required");
            }
            const recipe = path.resolve(root, request.recipe);
            if (path.relative(root, recipe).startsWith("..")) {
              throw new Error("The recipe must be in this repository.");
            }
            args = psdArgs(request.step, recipe, request.psd);
          } catch (error) {
            sendJson(res, 400, {
              error: error instanceof Error ? error.message : String(error),
            });
            return true;
          }
          const result: PsdRunResult = await runFrameKit(root, args);
          sendJson(res, 200, result);
          return true;
        }
        case "/api/psd/recipe": {
          const root = openRoot(res);
          if (root === null || req.method !== "POST") {
            return true;
          }
          const body = (await readJsonBody(req)) as { slug?: unknown };
          try {
            const file = await createRecipe(
              root,
              typeof body.slug === "string" ? body.slug : "",
            );
            sendJson(res, 200, { file });
          } catch (error) {
            sendJson(res, 409, {
              error: error instanceof Error ? error.message : String(error),
            });
          }
          return true;
        }
        case "/api/updates": {
          const root = openRoot(res);
          if (root !== null) {
            const [frameKit, scaffold, actions] = await Promise.all([
              frameKitStatus(root),
              scaffoldStatus(root),
              outdatedPins(root),
            ]);
            sendJson(res, 200, { frameKit, scaffold, actions });
          }
          return true;
        }
        case "/api/updates/frame-kit": {
          const root = openRoot(res);
          if (root === null || req.method !== "POST") {
            return true;
          }
          const body = (await readJsonBody(req)) as { version?: unknown };
          if (
            typeof body.version !== "string" ||
            !/^\d+\.\d+\.\d+$/.test(body.version)
          ) {
            sendJson(res, 400, { error: "version must be x.y.z" });
            return true;
          }
          try {
            sendJson(res, 200, await updateFrameKit(root, body.version));
          } catch (error) {
            sendJson(res, 500, {
              error: error instanceof Error ? error.message : String(error),
            });
          }
          return true;
        }
        case "/api/updates/actions": {
          const root = openRoot(res);
          if (root !== null && req.method === "POST") {
            sendJson(res, 200, { changed: await updatePins(root) });
          }
          return true;
        }
        case "/api/validate": {
          const root = openRoot(res);
          if (root !== null && req.method === "POST") {
            sendJson(res, 200, await validate(root));
          }
          return true;
        }
        case "/api/kit/window.js": {
          // The open repository's frame-kit, for the window to draw with; only when the studio
          // runs it; the window's own is the app's.
          const current = repo;
          if (current?.kit.state.source !== "repository") {
            sendJson(res, 404, {
              error: "the studio runs the app's frame-kit",
            });
            return true;
          }
          current.windowKit ??= buildWindowKit(current.root);
          let code: string;
          try {
            code = await current.windowKit;
          } catch (error) {
            current.windowKit = undefined;
            sendJson(res, 500, {
              error: error instanceof Error ? error.message : String(error),
            });
            return true;
          }
          res.writeHead(200, {
            "Content-Type": "text/javascript; charset=utf-8",
            "Cache-Control": "no-store",
          });
          res.end(code);
          return true;
        }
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
        case "/api/repo/reinstall":
          // After an update is undone: its lockfile is back, so its packages must be too.
          if (req.method === "POST" && repo) {
            const root = repo.root;
            await closeRepo();
            install(root);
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

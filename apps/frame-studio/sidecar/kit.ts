/**
 * Which frame-kit the studio runs for a repository: the repository's own, or the app's.
 *
 * A repository's frames are written for the frame-kit it has installed, so that is what loads them,
 * edits them, builds their preview and, in the window, draws them, whenever the app can work with
 * it. frame-kit says so in its package.json, `frameStudio.api`: a `major.minor` version of what the
 * app uses from it (the studio's routes and what they send, `./studio`, `./packaging` and
 * `./layout`). frame-kit raises the minor when it adds to that and the major when it changes or
 * removes any of it. The app works with its own major, from `MIN_MINOR` on, so a frame-kit release
 * reaches Frame Studio without a Frame Studio release unless it breaks that.
 *
 * A frame-kit from before `frameStudio.api`, or one the app can't work with, runs on the app's own
 * frame-kit instead, as every repository did before; the Updates drawer says which side to update.
 */
import { readFile } from "node:fs/promises";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import * as appPackaging from "@cardanvil/frame-kit/packaging";
import * as appStudio from "@cardanvil/frame-kit/studio";

import type { KitState } from "../src/sidecarProtocol.ts";
import frameKitManifest from "../../../packages/frame-kit/package.json" with { type: "json" };

export type StudioModule = typeof appStudio;
export type PackagingModule = typeof appPackaging;

export interface StudioApi {
  readonly major: number;
  readonly minor: number;
}

/** Reads a `frameStudio.api` value; null for anything else. */
export function parseApi(value: unknown): StudioApi | null {
  if (typeof value !== "string") {
    return null;
  }
  const match = /^(\d+)\.(\d+)$/.exec(value.trim());
  if (!match?.[1] || !match[2]) {
    return null;
  }
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
  };
}

const builtWith = parseApi(frameKitManifest.frameStudio.api);
if (builtWith === null) {
  throw new Error("frame-kit's package.json has no frameStudio.api");
}

/**
 * The studio API this app works with: the major of the frame-kit it is built with, from the lowest
 * minor that has everything it uses. Raise `minor` when the app starts using something frame-kit
 * added; the major follows the build.
 */
export const APP_API = { major: builtWith.major, minor: 0 } as const;

/** What a repository has installed. */
export interface InstalledKit {
  readonly version: string;
  /** Null for a frame-kit from before `frameStudio.api`. */
  readonly api: StudioApi | null;
}

/** The frame-kit installed in `root`, or null when none is. */
export async function readInstalledKit(
  root: string,
): Promise<InstalledKit | null> {
  try {
    const manifest = JSON.parse(
      await readFile(
        path.join(root, "node_modules/@cardanvil/frame-kit/package.json"),
        "utf8",
      ),
    ) as { version?: unknown; frameStudio?: { api?: unknown } };
    if (typeof manifest.version !== "string") {
      return null;
    }
    return {
      version: manifest.version,
      api: parseApi(manifest.frameStudio?.api),
    };
  } catch {
    return null;
  }
}

/**
 * How the app stands with a frame-kit's studio API: `ok` when it runs it, `repo-behind` when the
 * repository's frame-kit is older than the app works with, `app-behind` when it is newer.
 */
export function apiSupport(
  api: StudioApi,
): "ok" | "repo-behind" | "app-behind" {
  if (api.major > APP_API.major) {
    return "app-behind";
  }
  if (api.major < APP_API.major || api.minor < APP_API.minor) {
    return "repo-behind";
  }
  return "ok";
}

/** The frame-kit the studio runs for a repository, with what it was loaded from. */
export interface Kit {
  readonly state: KitState;
  readonly studio: StudioModule;
  readonly packaging: PackagingModule;
  /** Lets go of what loading it took. */
  readonly close: () => Promise<void>;
}

/** The app's own frame-kit. */
export const APP_KIT: Kit = {
  state: {
    source: "app",
    version: frameKitManifest.version,
    api: frameKitManifest.frameStudio.api,
  },
  studio: appStudio,
  packaging: appPackaging,
  close: () => Promise.resolve(),
};

/**
 * Loads `root`'s own frame-kit when the app works with its studio API, else the app's. Loading it
 * goes through Vite, as frame-kit loads frames: an installed frame-kit is plain JavaScript that
 * Node imports, and a workspace's, such as this repository's own, is TypeScript that Vite compiles.
 */
export async function loadKit(root: string): Promise<Kit> {
  const installed = await readInstalledKit(root);
  if (installed?.api == null || apiSupport(installed.api) !== "ok") {
    return APP_KIT;
  }
  const vite = await import("vite");
  const cacheDir = await mkdtemp(path.join(tmpdir(), "frame-studio-kit-"));
  const server = await vite.createServer({
    configFile: false,
    root,
    appType: "custom",
    logLevel: "warn",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    cacheDir,
    resolve: { dedupe: ["zod"] },
  });
  const close = async () => {
    await server.close();
    await rm(cacheDir, { recursive: true, force: true });
  };
  try {
    const importer = path.join(root, "package.json");
    const load = async (specifier: string): Promise<unknown> => {
      const resolved = await server.environments.ssr.pluginContainer.resolveId(
        specifier,
        importer,
      );
      if (resolved === null) {
        throw new Error(`couldn't find ${specifier} in ${root}`);
      }
      return server.ssrLoadModule(resolved.id);
    };
    const [studio, packaging] = await Promise.all([
      load("@cardanvil/frame-kit/studio"),
      load("@cardanvil/frame-kit/packaging"),
    ]);
    return {
      state: {
        source: "repository",
        version: installed.version,
        api: `${String(installed.api.major)}.${String(installed.api.minor)}`,
      },
      studio: studio as StudioModule,
      packaging: packaging as PackagingModule,
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

/** The virtual module the window's frame-kit is built from, and Rollup's name for it. */
const WINDOW_ENTRY = "virtual:frame-studio-window-kit";
const WINDOW_ENTRY_ID = `\0${WINDOW_ENTRY}`;

/**
 * `root`'s frame-kit, as one ES module for the window: `layout`, what the canvas draws with, and
 * `root`, frame-kit's main entry. Built with Vite from the repository, so its imports, such as zod,
 * are the repository's too.
 */
export async function buildWindowKit(root: string): Promise<string> {
  const vite = await import("vite");
  const outDir = await mkdtemp(path.join(tmpdir(), "frame-studio-window-kit-"));
  try {
    const result = await vite.build({
      configFile: false,
      root,
      logLevel: "warn",
      publicDir: false,
      plugins: [
        {
          name: "frame-studio-window-kit",
          resolveId: (id) => (id === WINDOW_ENTRY ? WINDOW_ENTRY_ID : null),
          load: (id) =>
            id === WINDOW_ENTRY_ID
              ? [
                  'export * as layout from "@cardanvil/frame-kit/layout";',
                  'export * as root from "@cardanvil/frame-kit";',
                ].join("\n")
              : null,
        },
      ],
      resolve: { dedupe: ["zod"] },
      build: {
        write: false,
        outDir,
        emptyOutDir: false,
        minify: false,
        copyPublicDir: false,
        reportCompressedSize: false,
        // An app build with one entry, not a library build, whose entry must be a file. Its
        // exports are what the window reads, so they're kept, which an app build doesn't do.
        modulePreload: false,
        rolldownOptions: {
          input: WINDOW_ENTRY,
          preserveEntrySignatures: "strict",
          output: { format: "es", codeSplitting: false },
        },
      },
    });
    const outputs = Array.isArray(result) ? result : [result];
    for (const output of outputs) {
      if ("output" in output) {
        const chunk = output.output.find(
          (item) => item.type === "chunk" && item.isEntry,
        );
        if (chunk?.type === "chunk") {
          return chunk.code;
        }
      }
    }
    throw new Error("Vite built no module for the window's frame-kit");
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}

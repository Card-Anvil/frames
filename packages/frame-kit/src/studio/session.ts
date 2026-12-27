import { statSync } from "node:fs";
import path from "node:path";

import { devUrlToFile } from "../cli/devUrl.js";

import { walkAssets } from "../manifest/walk.js";
import { setAtPath } from "../manifest/walk.js";
import type { Frame } from "../schema/frame.js";
import {
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
} from "../schema/frame.js";
import { FrameSchema } from "../schema/frame.js";
import { splitVariants } from "../layout/frameVariants.js";
import { loadFrames } from "../cli/api.js";
import {
  type DiscoveredFrame,
  discoverFrames,
  relativePosix,
} from "../cli/discover.js";
import {
  type FrameServer,
  invalidateFrameModules,
  startFrameServer,
} from "../cli/loadFrame.js";
import { type Problem, Reporter } from "../cli/report.js";
import { type LayoutSlot, layoutSlots } from "./boxSets.js";
import { createSourceIndex } from "./edit/sourceIndex.js";
import {
  type SourceIndex,
  isUnderRoot,
  normalizeFile,
} from "./edit/sourceIndex.js";
import { type TypeScriptApi, loadTypeScript } from "./edit/ts.js";

/** One box / asset / mask set present in a frame, addressed by logical path. */
export interface FrameSlot extends LayoutSlot {
  /** `null` for `config.layouts`, else the `alternateLayouts` key. */
  readonly variant: string | null;
  readonly layout: string;
  readonly path: readonly string[];
  /** Which `CardBoxes` members this set actually defines. */
  readonly boxKeys?: readonly string[];
}

export interface FramePayload {
  readonly slug: string;
  readonly id: string;
  readonly name: string;
  /** Bumps on every successful reload, so the client can drop stale state. */
  readonly revision: number;
  readonly canvas: { readonly width: number; readonly height: number };
  /** The validated frame, with asset URLs rewritten to studio endpoints. */
  readonly frame: unknown;
  readonly slots: readonly FrameSlot[];
  /** Root-relative POSIX paths of every source file the frame was built from. */
  readonly sourceFiles: readonly string[];
  readonly problems: readonly Problem[];
  /** True when this is the last good load and the newest one failed. */
  readonly stale: boolean;
  readonly staleProblems?: readonly Problem[];
}

export interface FrameSummary {
  readonly slug: string;
  readonly id: string;
  readonly name: string;
  readonly stale: boolean;
  /** Its layouts' keys, sorted, as a release's `frame-index.json` lists them. */
  readonly layouts: readonly string[];
  /** The other frames in its bundle, as that index lists them. Left out when there are none. */
  readonly variants?: readonly {
    readonly key: string;
    readonly name: string;
    readonly layouts: readonly string[];
  }[];
  /** Checked, but never released. */
  readonly private: boolean;
  /** The newest load's problems, counted: when it failed, those of the load that failed. */
  readonly errors: number;
  readonly warnings: number;
}

interface Entry {
  payload: FramePayload;
  /** The frame before URL rewriting — what edits are verified against. */
  raw: Frame;
  discovered: DiscoveredFrame;
}

export interface StudioSession {
  readonly root: string;
  readonly index: SourceIndex;
  readonly api: TypeScriptApi;
  readonly frameServer: FrameServer;
  list: () => FrameSummary[];
  get: (slug: string) => Entry | undefined;
  /** Absolute source files worth watching, across every loaded frame. */
  watchDirs: () => string[];
  reload: (only?: readonly string[]) => Promise<string[]>;
  close: () => Promise<void>;
}

/** How many of `problems` are errors, and how many warnings. */
function countProblems(problems: readonly Problem[]): {
  errors: number;
  warnings: number;
} {
  const errors = problems.filter(
    (problem) => problem.severity === "error",
  ).length;
  return { errors, warnings: problems.length - errors };
}

/** Every box/asset/mask set a loaded frame actually defines. */
function slotsFor(frame: Frame): FrameSlot[] {
  const slots = layoutSlots();
  const found: FrameSlot[] = [];

  const collect = (
    container: Record<string, unknown> | undefined,
    variant: string | null,
    prefix: readonly string[],
  ) => {
    for (const [layout, config] of Object.entries(container ?? {})) {
      if (!config || typeof config !== "object") {
        continue;
      }
      const record = config as Record<string, unknown>;
      for (const slot of slots) {
        const value = record[slot.key];
        if (!value || typeof value !== "object") {
          continue;
        }
        found.push({
          ...slot,
          variant,
          layout,
          path: [...prefix, layout, slot.key],
          ...(slot.kind === "boxes" ? { boxKeys: Object.keys(value) } : {}),
        });
      }
    }
  };

  const config = frame.config as unknown as {
    layouts?: Record<string, unknown>;
    alternateLayouts?: Record<string, Record<string, unknown>>;
  };
  collect(config.layouts, null, ["config", "layouts"]);
  for (const [variant, layouts] of Object.entries(
    config.alternateLayouts ?? {},
  )) {
    collect(layouts, variant, ["config", "alternateLayouts", variant]);
  }
  return found;
}

/**
 * Rewrites every asset URL to the studio's own endpoint.
 *
 * Driven by `walkAssets` rather than a field list, so an asset field added to
 * the contract is served without touching this.
 */
function rewriteAssets(frame: Frame, fileOf: (url: string) => string): unknown {
  const plain: unknown = JSON.parse(JSON.stringify(frame));
  for (const occurrence of walkAssets(FrameSchema, plain)) {
    // Versioned by the file's modification time, so an image replaced in
    // place reloads, and one left alone stays cached however often the frame
    // is edited.
    let version = "";
    try {
      version = `&v=${statSync(fileOf(occurrence.url)).mtimeMs.toString(36)}`;
    } catch {
      // Not a file the studio can see: served, or refused, as before.
    }
    setAtPath(
      plain,
      occurrence.path,
      `/api/asset?u=${encodeURIComponent(occurrence.url)}${version}`,
    );
  }
  return plain;
}

/**
 * Owns the Vite server, the loaded frames, and the last-good cache.
 *
 * A frame that fails to load keeps its previous payload — an author mid-save
 * produces a syntax error on almost every keystroke, and blanking the canvas
 * each time would make the studio unusable. `loadFrames` already routes every
 * failure into the reporter instead of throwing, so a failed pass simply
 * yields no frame for that slug.
 */
export async function startSession(
  root: string,
  only: readonly string[] = [],
): Promise<StudioSession> {
  const resolvedRoot = path.resolve(root);
  const frameServer = await startFrameServer(resolvedRoot);
  const api = await loadTypeScript();
  const index = createSourceIndex(api);
  const cache = new Map<string, Entry>();
  let revision = 0;

  async function reload(slugs?: readonly string[]): Promise<string[]> {
    invalidateFrameModules(frameServer);
    const reporter = new Reporter();
    const wanted = slugs ?? only;
    const loaded = await loadFrames(
      { root: resolvedRoot, ...(wanted.length > 0 ? { only: wanted } : {}) },
      reporter,
      frameServer,
    );

    const seen = new Set<string>();
    const sourceFiles = [
      ...frameServer.server.environments.ssr.moduleGraph.fileToModulesMap.keys(),
    ]
      .filter(
        (file) => isUnderRoot(file, resolvedRoot) && /\.[cm]?tsx?$/.test(file),
      )
      .map((file) => relativePosix(resolvedRoot, file))
      .sort();

    for (const item of loaded) {
      const { discovered, frame } = item;
      seen.add(discovered.slug);
      revision += 1;
      const canvas = frame.config.canvas ?? {
        width: DEFAULT_CANVAS_WIDTH,
        height: DEFAULT_CANVAS_HEIGHT,
      };
      cache.set(discovered.slug, {
        raw: frame,
        discovered,
        payload: {
          slug: discovered.slug,
          id: discovered.meta.id,
          name: frame.name,
          revision,
          canvas,
          frame: rewriteAssets(frame, (url) =>
            devUrlToFile(url, frameServer.root, frameServer.base),
          ),
          slots: slotsFor(frame),
          sourceFiles,
          problems: reporter.problems.filter(
            (problem) => problem.frame === discovered.slug,
          ),
          stale: false,
        },
      });
    }

    // Anything asked for that did not come back kept its last good payload.
    for (const [slug, entry] of cache) {
      if (seen.has(slug) || (wanted.length > 0 && !wanted.includes(slug))) {
        continue;
      }
      const problems = reporter.problems.filter(
        (problem) => problem.frame === slug || problem.frame === undefined,
      );
      cache.set(slug, {
        ...entry,
        payload: { ...entry.payload, stale: true, staleProblems: problems },
      });
    }

    return [...seen];
  }

  await reload();

  return {
    root: resolvedRoot,
    index,
    api,
    frameServer,
    list: () =>
      [...cache.values()]
        .map((entry) => ({
          slug: entry.payload.slug,
          id: entry.payload.id,
          name: entry.payload.name,
          stale: entry.payload.stale,
          layouts: [
            ...new Set(
              entry.payload.slots
                .filter((slot) => slot.variant === null)
                .map((slot) => slot.layout),
            ),
          ].sort(),
          ...variantsOf(entry.raw),
          private: entry.discovered.meta.private,
          ...countProblems(
            entry.payload.stale
              ? (entry.payload.staleProblems ?? [])
              : entry.payload.problems,
          ),
        }))
        .sort((a, b) => a.slug.localeCompare(b.slug)),
    get: (slug) => cache.get(slug),
    watchDirs: () => {
      const dirs = new Set<string>([resolvedRoot]);
      for (const entry of cache.values()) {
        dirs.add(normalizeFile(entry.discovered.dir));
      }
      return [...dirs];
    },
    reload,
    close: () => frameServer.close(),
  };
}

/** A frame's variants, as its summary has them. */
function variantsOf(frame: Frame): Pick<FrameSummary, "variants"> {
  const variants = Object.entries(splitVariants(frame).variants);
  return variants.length === 0
    ? {}
    : {
        variants: variants.map(([key, { name, config }]) => ({
          key,
          name,
          layouts: Object.keys(config.layouts).sort(),
        })),
      };
}

/** Frames discoverable under `root`, for a startup message. */
export async function countFrames(root: string): Promise<number> {
  return (await discoverFrames(path.resolve(root), new Reporter())).length;
}

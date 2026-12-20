/**
 * `frame-kit migrate`: rewrites a repository's frames for the frame-kit it now depends on. Each
 * breaking release adds a codemod here, so an upgrade changes the frames' source instead of
 * leaving their author a changelog to follow. Frame Studio runs it after it raises a repository's
 * frame-kit; anyone can run it from a terminal too.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { writeFileAtomic } from "./atomic.js";
import { type DiscoveredFrame, discoverFrames } from "./discover.js";
import { Reporter } from "./report.js";

/** What a codemod is given: the frames, and a way to change a file that records what changed. */
export interface CodemodContext {
  readonly root: string;
  readonly frames: readonly DiscoveredFrame[];
  /**
   * Rewrites `file` with `change`, which gets its text and returns the new text. A file
   * `change` returns unchanged is left alone. In a dry run nothing is written.
   */
  readonly edit: (
    file: string,
    change: (text: string) => string,
  ) => Promise<void>;
}

/** One release's rewrite of frames written for the release before it. */
export interface Codemod {
  /** The frame-kit version that needs it: it runs for an upgrade from below this to this or above. */
  readonly version: string;
  /** What it changes, in a sentence for the author. */
  readonly summary: string;
  readonly run: (context: CodemodContext) => Promise<void>;
}

/**
 * Every codemod, oldest first. None yet: no frame-kit release has broken a frame. A breaking
 * change adds one here, with a test, in the release that makes it.
 */
export const CODEMODS: readonly Codemod[] = [];

/** `x.y.z` as numbers; a pre-release tag is ignored, and a missing part is 0. */
function parts(version: string): [number, number, number] {
  const [release = ""] = version.replace(/^v/, "").split("-");
  const [major = 0, minor = 0, patch = 0] = release
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  return [major, minor, patch];
}

/** Negative when `a` is older than `b`, positive when newer, 0 when they're the same. */
export function compareVersions(a: string, b: string): number {
  const [a1, a2, a3] = parts(a);
  const [b1, b2, b3] = parts(b);
  return a1 - b1 || a2 - b2 || a3 - b3;
}

/** The codemods an upgrade from `from` to `to` needs, in order. */
export function pendingCodemods(
  from: string,
  to: string,
  codemods: readonly Codemod[] = CODEMODS,
): Codemod[] {
  return codemods
    .filter(
      (codemod) =>
        compareVersions(codemod.version, from) > 0 &&
        compareVersions(codemod.version, to) <= 0,
    )
    .sort((a, b) => compareVersions(a.version, b.version));
}

export interface MigrateOptions {
  readonly root: string;
  /** The frame-kit the frames were written for. */
  readonly from: string;
  /** The frame-kit they're moving to: this one, unless a test says otherwise. */
  readonly to: string;
  readonly dryRun?: boolean;
  readonly codemods?: readonly Codemod[];
}

export interface MigrateResult {
  /** The codemods that ran, by version and summary. */
  readonly ran: readonly {
    readonly version: string;
    readonly summary: string;
  }[];
  /** Root-relative POSIX paths of the files they changed, or would change in a dry run. */
  readonly changed: readonly string[];
}

/** Runs every codemod an upgrade from `from` to `to` needs over the repository's frames. */
export async function migrateFrames(
  options: MigrateOptions,
): Promise<MigrateResult> {
  const root = path.resolve(options.root);
  const codemods = pendingCodemods(options.from, options.to, options.codemods);
  if (codemods.length === 0) {
    return { ran: [], changed: [] };
  }
  const frames = await discoverFrames(root, new Reporter());
  const changed = new Set<string>();
  const context: CodemodContext = {
    root,
    frames,
    edit: async (file, change) => {
      const absolute = path.resolve(root, file);
      const relative = path.relative(root, absolute);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        throw new Error(
          `A codemod tried to change ${file}, outside the repository.`,
        );
      }
      const before = await readFile(absolute, "utf8");
      const after = change(before);
      if (after === before) {
        return;
      }
      changed.add(relative.split(path.sep).join("/"));
      if (options.dryRun !== true) {
        await writeFileAtomic(absolute, after);
      }
    },
  };
  for (const codemod of codemods) {
    await codemod.run(context);
  }
  return {
    ran: codemods.map(({ version, summary }) => ({ version, summary })),
    changed: [...changed].sort(),
  };
}

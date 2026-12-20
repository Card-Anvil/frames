/**
 * Scaffold migrations: what brings a repository made from an older template up to the one Frame
 * Studio writes today, in order. A repository records the version it is at in its package.json
 * (`frameStudio.scaffold`); one made from Card-Anvil/frame-template, before that, is at 0.
 *
 * Each migration changes files only. Reviewing and committing what it changed is the user's,
 * through the app's changes view.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ScaffoldStatus } from "../../src/sidecarProtocol.ts";

/** The version a new repository is made at. */
export const SCAFFOLD_VERSION = 1;

type Manifest = Record<string, unknown> & {
  scripts?: Record<string, string>;
  frameStudio?: { scaffold?: number };
};

interface Migration {
  /** The version it brings a repository to. */
  readonly to: number;
  /** What it changes, for the user to read before running it. */
  readonly summary: string;
  readonly apply: (manifest: Manifest) => Manifest;
}

const MIGRATIONS: readonly Migration[] = [
  {
    to: 1,
    summary:
      "Removes the studio script, since frame-kit no longer has a studio command (Frame Studio replaced it), and records the scaffold version.",
    apply: (manifest) => {
      const scripts = { ...manifest.scripts };
      if (scripts.studio?.startsWith("frame-kit studio") === true) {
        delete scripts.studio;
      }
      return { ...manifest, scripts };
    },
  },
];

async function readManifest(root: string): Promise<Manifest | null> {
  const text = await readFile(path.join(root, "package.json"), "utf8").catch(
    () => undefined,
  );
  if (text === undefined) {
    return null;
  }
  const parsed: unknown = JSON.parse(text);
  return typeof parsed === "object" && parsed !== null
    ? (parsed as Manifest)
    : null;
}

/**
 * Whether Frame Studio's scaffold applies to `manifest`: one it made, or one made from the
 * template, which validates with `frame-kit validate`. A workspace such as Card-Anvil/frames
 * keeps its own tooling.
 */
function isScaffolded(manifest: Manifest): boolean {
  return (
    manifest.frameStudio !== undefined ||
    manifest.scripts?.validate === "frame-kit validate"
  );
}

function statusOf(manifest: Manifest | null): ScaffoldStatus {
  if (manifest === null || !isScaffolded(manifest)) {
    return {
      managed: false,
      version: 0,
      latest: SCAFFOLD_VERSION,
      pending: [],
    };
  }
  const version = manifest.frameStudio?.scaffold ?? 0;
  return {
    managed: true,
    version,
    latest: SCAFFOLD_VERSION,
    pending: MIGRATIONS.filter((migration) => migration.to > version).map(
      ({ to, summary }) => ({ to, summary }),
    ),
  };
}

/** Which scaffold `root` is at, and the migrations that would bring it up to date. */
export async function scaffoldStatus(root: string): Promise<ScaffoldStatus> {
  return statusOf(await readManifest(root));
}

/** Runs every pending migration on `root`, in order. */
export async function migrateScaffold(root: string): Promise<ScaffoldStatus> {
  let manifest = await readManifest(root);
  const status = statusOf(manifest);
  if (manifest === null || !status.managed || status.pending.length === 0) {
    return status;
  }
  for (const migration of MIGRATIONS) {
    if (migration.to > status.version) {
      manifest = {
        ...migration.apply(manifest),
        frameStudio: { ...manifest.frameStudio, scaffold: migration.to },
      };
    }
  }
  await writeFile(
    path.join(root, "package.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return statusOf(manifest);
}

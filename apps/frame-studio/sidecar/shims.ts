/**
 * `node` and `pnpm` for whatever a repository runs that expects them on the path — its Git hooks
 * above all: the template's pre-commit runs lint-staged and `pnpm validate`. Each is a small
 * script calling the Node running this, and its corepack, written for sh (Git's hooks, on every
 * platform) and for cmd (scripts pnpm runs on Windows). Git commands the app runs put the folder
 * first on the path (`src-tauri/src/git.rs`).
 */
import { chmod, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { corepackScript } from "./dependencies.ts";

/** A path as sh reads it: forward slashes, which Git's sh on Windows takes too. */
const forSh = (file: string) => file.replaceAll("\\", "/");

/** The shims for `node` running at `node`: each file's name and content. */
export function shimFiles(
  node: string,
  corepack: string,
): Record<string, string> {
  return {
    node: `#!/bin/sh\nexec "${forSh(node)}" "$@"\n`,
    pnpm: `#!/bin/sh\nexec "${forSh(node)}" "${forSh(corepack)}" pnpm "$@"\n`,
    "node.cmd": `@"${node}" %*\r\n`,
    "pnpm.cmd": `@"${node}" "${corepack}" pnpm %*\r\n`,
  };
}

/** Writes the shims into `dir`, replacing any from an earlier run. */
export async function writeShims(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  const files = shimFiles(process.execPath, corepackScript());
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, name);
    await writeFile(file, content);
    await chmod(file, 0o755);
  }
}

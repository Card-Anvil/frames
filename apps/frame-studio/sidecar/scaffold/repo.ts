/**
 * A new frames repository, made on disk: the template's files, Frame Studio's example frame,
 * whole and private, its art drawn for it, and `git init`. Publishing it to GitHub is Rust's
 * (`src-tauri/src/github.rs`), which holds the token.
 */
import { execFile } from "node:child_process";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import type { NewRepoRequest } from "../../src/sidecarProtocol.ts";
import { SCAFFOLD_VERSION } from "./migrations.ts";
import { type Paint, writeExampleFrame } from "./example/writeExample.ts";
import { frameDir, slugify } from "./newFrame.ts";
import { TEMPLATE_FILES } from "./template.ts";

const run = promisify(execFile);

/** The template's files for `request`: its package named for it, and its licence for its author. */
export function repoFiles(
  request: NewRepoRequest,
  year = new Date().getFullYear(),
): Record<string, string> {
  const files = { ...TEMPLATE_FILES };
  const manifest = JSON.parse(files["package.json"] ?? "{}") as Record<
    string,
    unknown
  >;
  const named = {
    ...manifest,
    name: slugify(request.name) || "my-card-frames",
    description: request.description || "Custom frames for Card Anvil.",
    frameStudio: { scaffold: SCAFFOLD_VERSION },
  };
  files["package.json"] = `${JSON.stringify(named, null, 2)}\n`;
  files.LICENSE = (files.LICENSE ?? "").replace(
    /^Copyright \(c\) .*$/m,
    `Copyright (c) ${String(year)} ${request.author}`,
  );
  return files;
}

/** Why `dir` can't take a new repository: it isn't empty. Null if it can. */
export async function checkNewRepo(dir: string): Promise<string | null> {
  const entries = await readdir(dir).catch(() => []);
  return entries.length > 0
    ? `${dir} isn't empty. Choose an empty folder, or a new one.`
    : null;
}

/**
 * Writes a new repository in `request.dir`, an example frame in it, and makes it a Git repository
 * on the branch `main`, which its workflows expect. Without Git, the files are still written.
 * `paint` draws the example's art; a test stands in its own.
 */
export async function createRepository(
  request: NewRepoRequest,
  paint?: Paint,
): Promise<void> {
  const problem = await checkNewRepo(request.dir);
  if (problem !== null) {
    throw new Error(problem);
  }
  for (const [file, content] of Object.entries(repoFiles(request))) {
    const target = path.join(request.dir, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, { flag: "wx" });
  }
  // Every layout and option frame-kit offers, working from the first run, to read and to copy
  // from. It's private, so it never ships.
  await writeExampleFrame(
    frameDir(request.dir, "example"),
    {
      name: "Example",
      description:
        "Every layout and option, in placeholder art. It never ships.",
      id: "com.example.example",
      author: request.author || "Your Name",
      license: "CC-BY-4.0",
      exportName: "exampleFrame",
      private: true,
    },
    paint,
  );
  await run("git", ["init", "--initial-branch=main"], {
    cwd: request.dir,
    windowsHide: true,
  }).catch(() => undefined);
}

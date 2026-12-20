/**
 * Building a frame's art from a layered Photoshop template: `frame-kit psd`, run with the
 * repository's own frame-kit and the Node the app carries, behind the window's PSD form.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import type { PsdRecipeInfo, PsdStep } from "../src/sidecarProtocol.ts";

/** Where a frame's recipe goes, by the psd-import skill's convention. */
export const RECIPE_FILE = "psd-recipe.json";

/** Every recipe in the repository: one per frame folder that has one. */
export async function findRecipes(root: string): Promise<PsdRecipeInfo[]> {
  const framesDir = path.join(root, "frames");
  let slugs: string[];
  try {
    slugs = (await readdir(framesDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
  const found: PsdRecipeInfo[] = [];
  for (const slug of slugs) {
    const file = path.join(framesDir, slug, RECIPE_FILE);
    try {
      const recipe = JSON.parse(await readFile(file, "utf8")) as {
        frame?: unknown;
        renders?: unknown;
      };
      found.push({
        slug,
        file: path.relative(root, file).split(path.sep).join("/"),
        frame: typeof recipe.frame === "string" ? recipe.frame : slug,
        renders: Array.isArray(recipe.renders) ? recipe.renders.length : 0,
      });
    } catch {
      // No recipe, or one that isn't JSON yet: `frame-kit psd` says which.
    }
  }
  return found;
}

/** A recipe with only what the first step needs: the frame's name for its work folder. */
export function starterRecipe(slug: string): string {
  return `${JSON.stringify(
    {
      $schema:
        "../../node_modules/@cardanvil/frame-kit/schema/psd-recipe.schema.json",
      frame: slug,
    },
    null,
    2,
  )}\n`;
}

/** Writes a frame's starter recipe; refuses to replace one. */
export async function createRecipe(
  root: string,
  slug: string,
): Promise<string> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error(`${slug} isn't a frame folder's name.`);
  }
  const file = path.join(root, "frames", slug, RECIPE_FILE);
  await writeFile(file, starterRecipe(slug), { flag: "wx" }).catch(
    (error: unknown) => {
      throw (error as NodeJS.ErrnoException).code === "EEXIST"
        ? new Error(`frames/${slug} already has a recipe.`)
        : error;
    },
  );
  return path.relative(root, file).split(path.sep).join("/");
}

/** The repository's own frame-kit command-line script. */
export function frameKitCli(root: string): string {
  const require = createRequire(path.join(root, "package.json"));
  const manifest = require.resolve("@cardanvil/frame-kit/package.json");
  const { bin } = JSON.parse(readFileSync(manifest, "utf8")) as {
    bin?: string | Record<string, string>;
  };
  const script = typeof bin === "string" ? bin : bin?.["frame-kit"];
  if (script === undefined) {
    throw new Error("This repository's frame-kit has no command-line script.");
  }
  return path.join(path.dirname(manifest), script);
}

/** The arguments for one step of the PSD flow. */
export function psdArgs(
  step: PsdStep,
  recipe: string,
  psd: string | undefined,
): string[] {
  switch (step) {
    case "layers":
      if (psd === undefined) {
        throw new Error("Choose the .psd to read its layers from.");
      }
      return ["psd", "export", recipe, "--psd", psd, "--dump-only"];
    case "export":
      if (psd === undefined) {
        throw new Error("Choose the .psd to export from.");
      }
      return ["psd", "export", recipe, "--psd", psd, "--dump"];
    case "assets":
      return ["psd", "assets", recipe];
  }
}

export interface PsdRun {
  readonly ok: boolean;
  readonly output: string;
}

/** Runs `frame-kit` in `root` with `args`, and gives back what it printed. */
export function runFrameKit(
  root: string,
  args: readonly string[],
): Promise<PsdRun> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [frameKitCli(root), ...args], {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, FORCE_COLOR: "0" },
    });
    let output = "";
    const keep = (chunk: Buffer) => {
      output += chunk.toString("utf8");
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ ok: code === 0, output });
    });
  });
}

import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createRecipe, findRecipes, frameKitCli, psdArgs } from "./psd.ts";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-studio-psd-"));
  await mkdir(path.join(root, "frames", "m15"), { recursive: true });
  await mkdir(path.join(root, "frames", "plain"), { recursive: true });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("recipes", () => {
  it("starts one for a frame, finds it, and won't replace it", async () => {
    expect(await findRecipes(root)).toEqual([]);
    expect(await createRecipe(root, "m15")).toBe("frames/m15/psd-recipe.json");
    expect(
      JSON.parse(
        await readFile(
          path.join(root, "frames", "m15", "psd-recipe.json"),
          "utf8",
        ),
      ),
    ).toMatchObject({ frame: "m15" });
    expect(await findRecipes(root)).toEqual([
      {
        slug: "m15",
        file: "frames/m15/psd-recipe.json",
        frame: "m15",
        renders: 0,
      },
    ]);
    await expect(createRecipe(root, "m15")).rejects.toThrow(
      /already has a recipe/,
    );
    await expect(createRecipe(root, "../x")).rejects.toThrow(
      /isn't a frame folder/,
    );
  });
});

describe("psdArgs", () => {
  it("builds each step's command, needing the template where Photoshop reads it", () => {
    expect(psdArgs("layers", "r.json", "t.psd")).toEqual([
      "psd",
      "export",
      "r.json",
      "--psd",
      "t.psd",
      "--dump-only",
    ]);
    expect(psdArgs("assets", "r.json", undefined)).toEqual([
      "psd",
      "assets",
      "r.json",
    ]);
    expect(() => psdArgs("export", "r.json", undefined)).toThrow(
      /Choose the .psd/,
    );
  });
});

describe("frameKitCli", () => {
  it("finds the repository's own frame-kit script", async () => {
    const kit = path.join(root, "node_modules", "@cardanvil", "frame-kit");
    await mkdir(kit, { recursive: true });
    await writeFile(path.join(root, "package.json"), "{}");
    await writeFile(
      path.join(kit, "package.json"),
      JSON.stringify({
        name: "@cardanvil/frame-kit",
        bin: { "frame-kit": "./dist/cli/main.js" },
      }),
    );
    expect(frameKitCli(root)).toBe(path.join(kit, "dist", "cli", "main.js"));
  });
});

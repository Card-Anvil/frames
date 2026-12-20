import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { NewFrameRequest } from "../../src/sidecarProtocol.ts";
import {
  checkNewFrame,
  exportNameFor,
  frameFiles,
  slugify,
  tsLiteral,
  writeNewFrame,
} from "./newFrame.ts";

const request: NewFrameRequest = {
  name: "Parchment",
  slug: "parchment",
  id: "io.github.ada.parchment",
  description: "Old paper.",
  author: "Ada",
  license: "CC-BY-4.0",
  layouts: ["normal", "saga"],
};

const made: string[] = [];
function repo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "frame-studio-frame-"));
  made.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of made.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("names", () => {
  it("slugs and export names", () => {
    expect(slugify("  Old Parchment (v2)! ")).toBe("old-parchment-v2");
    expect(exportNameFor("old-parchment")).toBe("oldParchmentFrame");
    expect(exportNameFor("my-frame")).toBe("myFrame");
    expect(exportNameFor("2024-style")).toBe("frame2024StyleFrame");
  });
});

describe("tsLiteral", () => {
  it("writes objects expanded with trailing commas, as Prettier does", () => {
    expect(
      tsLiteral({ art: { x: 1, color: "white" }, "odd-key": [1, 2] }),
    ).toBe(
      [
        "{",
        "  art: {",
        "    x: 1,",
        '    color: "white",',
        "  },",
        '  "odd-key": [1, 2],',
        "}",
      ].join("\n"),
    );
  });
});

// Each test draws every layout's art at full size: seconds of work, more with the suite beside it.
describe("frameFiles", { timeout: 30_000 }, () => {
  it("writes each layout's boxes, art and config, and an index that puts them together", () => {
    const files = frameFiles(request);
    const paths = files.map((file) => file.path);
    expect(paths).toContain("frame.meta.json");
    expect(paths).toContain("preview.png");
    expect(paths).toContain("normal/base/w.png");
    expect(paths).toContain("saga/saga/badge.png");
    const index = files.find((file) => file.path === "index.ts")?.content;
    expect(index).toContain("export const parchmentFrame = {");
    expect(index).toContain("      saga,");
    const meta = files.find((file) => file.path === "frame.meta.json")?.content;
    expect(JSON.parse(String(meta))).toMatchObject({
      id: "io.github.ada.parchment",
      export: "parchmentFrame",
    });
    expect(JSON.parse(String(meta))).not.toHaveProperty("private");
  });

  it("names a planeswalker's layout by its key, and imports in path order", () => {
    const files = frameFiles({
      ...request,
      layouts: ["normal_planeswalker", "normal"],
    });
    const index = String(
      files.find((file) => file.path === "index.ts")?.content,
    );
    expect(index).toContain("normal_planeswalker: planeswalker,");
    expect(index.indexOf('"./normal/layout"')).toBeLessThan(
      index.indexOf('"./planeswalker/layout"'),
    );
  });
});

describe("checkNewFrame", { timeout: 30_000 }, () => {
  it("passes a frame that fits, and writes it", async () => {
    const root = repo();
    expect(await checkNewFrame(root, request)).toBeNull();
    const dir = await writeNewFrame(root, request);
    expect(dir).toBe(path.join(root, "frames", "parchment"));
  });

  it("refuses ids and slugs frame-kit would, and ones already taken", async () => {
    const root = repo();
    expect(await checkNewFrame(root, { ...request, id: "Parchment" })).toMatch(
      /^The id must be reverse-DNS/,
    );
    expect(await checkNewFrame(root, { ...request, layouts: [] })).toBe(
      "Pick at least one layout.",
    );
    mkdirSync(path.join(root, "frames", "old"), { recursive: true });
    writeFileSync(
      path.join(root, "frames", "old", "frame.meta.json"),
      JSON.stringify({
        id: "io.github.ada.parchment",
        entry: "./index.ts",
        export: "oldFrame",
        author: { name: "Ada" },
        license: "MIT",
      }),
    );
    writeFileSync(path.join(root, "frames", "old", "index.ts"), "");
    expect(await checkNewFrame(root, request)).toBe(
      "Another frame already has the id io.github.ada.parchment.",
    );
  });
});

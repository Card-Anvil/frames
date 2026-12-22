import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { NewFrameRequest } from "../../src/sidecarProtocol.ts";
import { standIn } from "./example/standIn.ts";
import {
  checkNewFrame,
  exampleFrameKit,
  exportNameFor,
  frameKitProblem,
  slugify,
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
  variants: ["textless"],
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

describe("checkNewFrame", { timeout: 30_000 }, () => {
  it("passes a frame that fits, and writes it", async () => {
    const root = repo();
    expect(await checkNewFrame(root, request)).toBeNull();
    const dir = await writeNewFrame(root, request, standIn);
    expect(dir).toBe(path.join(root, "frames", "parchment"));
    const index = readFileSync(path.join(dir, "index.ts"), "utf8");
    expect(index).toContain("export const parchmentFrame = {");
    expect(index).toContain('name: "Parchment",');
    expect(index).toContain("saga: withCollector(sagaLayout),");
    expect(index).not.toContain("flip");
    expect(existsSync(path.join(dir, "saga/badge.png"))).toBe(true);
    expect(existsSync(path.join(dir, "turned"))).toBe(false);
    const meta = JSON.parse(
      readFileSync(path.join(dir, "frame.meta.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(meta).toMatchObject({
      id: "io.github.ada.parchment",
      export: "parchmentFrame",
      author: { name: "Ada" },
    });
    expect(meta).not.toHaveProperty("private");
  });

  it("refuses a layout or variant the example doesn't have", async () => {
    expect(await checkNewFrame(repo(), { ...request, layouts: ["meld"] })).toBe(
      "Frame Studio has no meld to start from.",
    );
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

describe("frameKitProblem", () => {
  const withKit = (version: string) => {
    const root = repo();
    const kit = path.join(root, "node_modules/@cardanvil/frame-kit");
    mkdirSync(kit, { recursive: true });
    writeFileSync(path.join(kit, "package.json"), JSON.stringify({ version }));
    return root;
  };

  it("asks a repository on an older frame-kit than the example's to update it", async () => {
    expect(exampleFrameKit()).toMatch(/^\d+\.\d+\.\d+$/);
    expect(await frameKitProblem(withKit("0.11.2"))).toMatch(
      /^This repository has frame-kit 0\.11\.2, and a new frame needs /,
    );
    expect(await frameKitProblem(withKit(exampleFrameKit()))).toBeNull();
    // With nothing installed it can't tell, and doesn't stand in the way.
    expect(await frameKitProblem(repo())).toBeNull();
  });
});

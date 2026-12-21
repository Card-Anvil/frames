import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type Codemod,
  compareVersions,
  migrateFrames,
  pendingCodemods,
} from "./migrate.js";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-kit-migrate-"));
  await mkdir(path.join(root, "frames", "m15"), { recursive: true });
  await writeFile(
    path.join(root, "frames", "m15", "frame.meta.json"),
    JSON.stringify({
      id: "com.example.m15",
      author: { name: "Jane" },
      license: "MIT",
    }),
  );
  await writeFile(
    path.join(root, "frames", "m15", "index.ts"),
    "export default { oldName: 1 };\n",
  );
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

/** A codemod that renames a field, as a breaking release's would. */
const rename: Codemod = {
  version: "2.0.0",
  summary: "oldName is now newName",
  run: async ({ frames, edit }) => {
    for (const frame of frames) {
      await edit(frame.entryFile, (text) =>
        text.replaceAll("oldName", "newName"),
      );
    }
  },
};
const later: Codemod = {
  version: "3.1.0",
  summary: "later",
  run: () => Promise.resolve(),
};

describe("compareVersions", () => {
  it("orders versions by number, not text", () => {
    expect(compareVersions("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareVersions("v2.0.0", "2.0.0")).toBe(0);
    expect(compareVersions("2.0.0-beta.1", "2.0.0")).toBe(0);
    expect(compareVersions("0.9", "1.0.0")).toBeLessThan(0);
  });
});

describe("pendingCodemods", () => {
  it("picks those after the old version, up to the new one, oldest first", () => {
    expect(pendingCodemods("1.4.0", "3.1.0", [later, rename])).toEqual([
      rename,
      later,
    ]);
    expect(pendingCodemods("2.0.0", "3.0.0", [later, rename])).toEqual([]);
    expect(pendingCodemods("1.0.0", "2.5.0", [later, rename])).toEqual([
      rename,
    ]);
  });
});

describe("migrateFrames", () => {
  it("rewrites the frames and says which files changed", async () => {
    const result = await migrateFrames({
      root,
      from: "1.0.0",
      to: "2.0.0",
      codemods: [rename],
    });
    expect(result).toEqual({
      ran: [{ version: "2.0.0", summary: "oldName is now newName" }],
      changed: ["frames/m15/index.ts"],
    });
    expect(
      await readFile(path.join(root, "frames", "m15", "index.ts"), "utf8"),
    ).toContain("newName");
  });

  it("writes nothing in a dry run", async () => {
    const result = await migrateFrames({
      root,
      from: "1.0.0",
      to: "2.0.0",
      dryRun: true,
      codemods: [rename],
    });
    expect(result.changed).toEqual(["frames/m15/index.ts"]);
    expect(
      await readFile(path.join(root, "frames", "m15", "index.ts"), "utf8"),
    ).toContain("oldName");
  });

  it("refuses a change outside the repository", async () => {
    const escape: Codemod = {
      version: "2.0.0",
      summary: "escape",
      run: async ({ edit }) => {
        await edit("../elsewhere.ts", (text) => `${text}!`);
      },
    };
    await expect(
      migrateFrames({ root, from: "1.0.0", to: "2.0.0", codemods: [escape] }),
    ).rejects.toThrow(/outside the repository/);
  });
});

import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  SUPPORTED_FRAME_KIT,
  compareVersions,
  forgetLatest,
  latestFrameKit,
  nextBreaking,
  outdatedPins,
  pinsIn,
  support,
  templatePins,
  updatePins,
} from "./updates.ts";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-studio-updates-"));
  await mkdir(path.join(root, ".github/workflows"), { recursive: true });
  forgetLatest();
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const OLD = `jobs:
  validate:
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v6 # already current
      - uses: someone/else@v1
`;

describe("pins", () => {
  it("reads the actions a workflow pins", () => {
    expect([...pinsIn(OLD)]).toEqual([
      ["actions/checkout", "v4"],
      ["pnpm/action-setup", "v6"],
      ["someone/else", "v1"],
    ]);
  });

  it("knows the template's, which are what a repository is updated to", () => {
    expect(templatePins().get("actions/checkout")).toMatch(/^v\d+$/);
  });

  it("lists and moves pins older than the template's, leaving others alone", async () => {
    const file = path.join(root, ".github/workflows/validate.yml");
    await writeFile(file, OLD);
    const checkout = templatePins().get("actions/checkout") ?? "";
    expect(await outdatedPins(root)).toEqual([
      {
        file: ".github/workflows/validate.yml",
        action: "actions/checkout",
        from: "v4",
        to: checkout,
      },
    ]);
    expect(await updatePins(root)).toEqual([".github/workflows/validate.yml"]);
    const text = await readFile(file, "utf8");
    expect(text).toContain(`actions/checkout@${checkout}`);
    expect(text).toContain("pnpm/action-setup@v6 # already current");
    expect(text).toContain("someone/else@v1");
    expect(await outdatedPins(root)).toEqual([]);
  });
});

describe("frame-kit versions", () => {
  it("compares by number", () => {
    expect(compareVersions("0.10.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareVersions("^0.11.0", "0.11.0")).toBe(0);
  });

  it("knows the next release that may break frames", () => {
    expect(nextBreaking("0.11.4")).toBe("0.12.0");
    expect(nextBreaking("2.3.1")).toBe("3.0.0");
  });

  it("says which side is behind", () => {
    expect(support(SUPPORTED_FRAME_KIT.from)).toBe("ok");
    expect(support("0.1.0")).toBe("repo-behind");
    expect(support(SUPPORTED_FRAME_KIT.below)).toBe("app-behind");
  });

  it("asks npm for the newest, once, and gives up quietly offline", async () => {
    let asked = 0;
    const answer = (() => {
      asked++;
      return Promise.resolve(Response.json({ version: "0.11.4" }));
    }) as typeof fetch;
    expect(await latestFrameKit(answer)).toBe("0.11.4");
    expect(await latestFrameKit(answer)).toBe("0.11.4");
    expect(asked).toBe(1);
    forgetLatest();
    const offline = (() =>
      Promise.reject(new Error("offline"))) as typeof fetch;
    expect(await latestFrameKit(offline)).toBeNull();
  });
});

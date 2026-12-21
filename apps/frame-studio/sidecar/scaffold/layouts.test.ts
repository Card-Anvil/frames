import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, expect, it } from "vitest";

import { LAYOUTS, supportedLayouts } from "./layouts.ts";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("offers only the layouts the repository's frame-kit names", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "frame-studio-kit-"));
  made.push(root);
  const schema = path.join(
    root,
    "node_modules/@cardanvil/frame-kit/dist/schema",
  );
  mkdirSync(schema, { recursive: true });
  // frame-kit 0.11.0's list, from before station.
  writeFileSync(
    path.join(schema, "layout.js"),
    'export const SCRYFALL_LAYOUTS = ["normal", "saga", "token"];\nexport const specialLayouts = ["planeswalker", "case"];\n',
  );
  expect([...(await supportedLayouts(root))]).toEqual([
    "normal",
    "token",
    "saga",
    "normal_planeswalker",
  ]);
});

it("offers every layout when it can't tell", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "frame-studio-kit-"));
  made.push(root);
  expect((await supportedLayouts(root)).size).toBe(LAYOUTS.length);
});

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { corepackScript, hasDependencies, installEnv } from "./dependencies.ts";

const made: string[] = [];
function folder(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "frame-studio-deps-"));
  made.push(dir);
  return dir;
}
function touch(file: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, "");
}

afterEach(() => {
  for (const dir of made.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("hasDependencies", () => {
  it("is true once frame-kit is installed", async () => {
    const root = folder();
    expect(await hasDependencies(root)).toBe(false);
    touch(path.join(root, "node_modules/@cardanvil/frame-kit/package.json"));
    expect(await hasDependencies(root)).toBe(true);
  });
});

describe("corepackScript", () => {
  it("finds corepack where the app stages it", () => {
    const dir = folder();
    touch(path.join(dir, "corepack/dist/corepack.js"));
    expect(corepackScript(path.join(dir, "node.exe"))).toBe(
      path.join(dir, "corepack/dist/corepack.js"),
    );
  });

  it("finds corepack where Node's installers put it", () => {
    const windows = folder();
    touch(path.join(windows, "node_modules/corepack/dist/corepack.js"));
    expect(corepackScript(path.join(windows, "node.exe"))).toBe(
      path.join(windows, "node_modules/corepack/dist/corepack.js"),
    );
    const unix = folder();
    touch(path.join(unix, "lib/node_modules/corepack/dist/corepack.js"));
    expect(corepackScript(path.join(unix, "bin/node"))).toBe(
      path.join(unix, "bin/../lib/node_modules/corepack/dist/corepack.js"),
    );
  });

  it("says so when there is none", () => {
    expect(() => corepackScript(path.join(folder(), "node"))).toThrow(
      /no corepack/,
    );
  });
});

describe("installEnv", () => {
  const node = path.join(path.sep, "app", "sidecar", "node");
  const dir = path.dirname(node);

  it("puts the app's Node first on the path, keeping Windows' spelling", () => {
    const env = installEnv({ Path: "C:\\Windows", HOME: "h" }, node);
    expect(env.Path).toBe([dir, "C:\\Windows"].join(path.delimiter));
    expect(env.PATH).toBeUndefined();
    expect(env.HOME).toBe("h");
  });

  it("makes a path when there is none, and asks corepack not to prompt", () => {
    const env = installEnv({}, node);
    expect(env.PATH).toBe(dir);
    expect(env.COREPACK_ENABLE_DOWNLOAD_PROMPT).toBe("0");
  });
});

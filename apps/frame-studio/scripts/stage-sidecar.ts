// Stages what an installed Frame Studio runs its sidecar with, in src-tauri/resources/sidecar:
//
//   main.js                  the sidecar, bundled (`pnpm sidecar:build`)
//   node(.exe)               Node, the version running this script, for the target platform
//   corepack/                Node's corepack, which runs a repository's own package manager
//   node_modules/            Vite and TypeScript, which frame-kit loads, for the target platform
//
// The release config (tauri.release.conf.json) bundles that folder as the app's `sidecar`
// resource; users never install Node. The target is Tauri's (`TAURI_ENV_TARGET_TRIPLE`, set for
// `beforeBuildCommand`), or `--target <triple>`, or this machine.
//
//   pnpm --filter frame-studio sidecar:stage [--target aarch64-apple-darwin]

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const app = path.resolve(import.meta.dirname, "..");
const out = path.join(app, "src-tauri/resources/sidecar");
const cache = path.join(app, "node_modules/.cache/frame-studio-node");

interface Target {
  /** Node's name for the platform, as its downloads and npm's `--os` spell it. */
  readonly os: "win" | "darwin" | "linux";
  readonly arch: "x64" | "arm64";
}

/** A Rust target triple as Node names its platform. */
function targetFromTriple(triple: string): Target {
  const arch = triple.startsWith("aarch64")
    ? "arm64"
    : triple.startsWith("x86_64")
      ? "x64"
      : undefined;
  const os = triple.includes("windows")
    ? "win"
    : triple.includes("apple-darwin")
      ? "darwin"
      : triple.includes("linux")
        ? "linux"
        : undefined;
  if (arch === undefined || os === undefined) {
    throw new Error(`Frame Studio isn't built for ${triple}`);
  }
  return { os, arch };
}

function hostTarget(): Target {
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  const os =
    process.platform === "win32"
      ? "win"
      : process.platform === "darwin"
        ? "darwin"
        : "linux";
  return { os, arch };
}

const isWindows = process.platform === "win32";

/** Runs a package manager, through the shell on Windows, where it is a .cmd. */
function run(command: string, args: string[], cwd = app): void {
  const result = isWindows
    ? spawnSync([command, ...args.map((arg) => `"${arg}"`)].join(" "), {
        cwd,
        stdio: "inherit",
        shell: true,
      })
    : spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
}

async function download(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${String(response.status)}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Node's archive for `target`, downloaded once, and checked against its published SHA-256. */
async function nodeArchive(version: string, target: Target): Promise<string> {
  const name = `node-v${version}-${target.os}-${target.arch}`;
  const file = `${name}.${target.os === "win" ? "zip" : "tar.gz"}`;
  const archive = path.join(cache, file);
  const base = `https://nodejs.org/dist/v${version}`;
  const sums = (await download(`${base}/SHASUMS256.txt`)).toString("utf8");
  const expected = sums
    .split("\n")
    .find((line) => line.endsWith(`  ${file}`))
    ?.split(" ")[0];
  if (expected === undefined) {
    throw new Error(`Node ${version} has no ${file}`);
  }
  const sha = (bytes: Buffer) =>
    createHash("sha256").update(bytes).digest("hex");
  if (!existsSync(archive) || sha(readFileSync(archive)) !== expected) {
    console.log(`Downloading ${file}`);
    const bytes = await download(`${base}/${file}`);
    if (sha(bytes) !== expected) {
      throw new Error(`${file} doesn't match its published SHA-256`);
    }
    mkdirSync(cache, { recursive: true });
    writeFileSync(archive, bytes);
  }
  return archive;
}

/** The version of a package installed in this app's workspace, so the bundle uses the same. */
function installedVersion(name: string): string {
  const manifest = JSON.parse(
    readFileSync(path.join(app, "node_modules", name, "package.json"), "utf8"),
  ) as { version: string };
  return manifest.version;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { target: { type: "string" } },
    strict: true,
  });
  const triple = values.target ?? process.env.TAURI_ENV_TARGET_TRIPLE;
  const target = triple ? targetFromTriple(triple) : hostTarget();
  const version = process.versions.node;
  console.log(
    `Staging the sidecar with Node ${version} for ${target.os}-${target.arch}`,
  );

  run("pnpm", ["sidecar:build"]);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(path.join(app, "sidecar/dist/main.js"), path.join(out, "main.js"));
  // main.js is an ES module.
  writeFileSync(
    path.join(out, "package.json"),
    `${JSON.stringify({ private: true, type: "module" }, null, 2)}\n`,
  );

  const archive = await nodeArchive(version, target);
  const unpacked = mkdtempSync(path.join(tmpdir(), "frame-studio-node-"));
  try {
    // Windows' own bsdtar, which reads the zip too; a GNU tar earlier on PATH (Git's) would
    // take "C:" for a remote host.
    const tar = isWindows
      ? path.join(
          process.env.SystemRoot ?? "C:\\Windows",
          "System32",
          "tar.exe",
        )
      : "tar";
    execFileSync(tar, ["-xf", archive, "-C", unpacked]);
    const root = path.join(
      unpacked,
      `node-v${version}-${target.os}-${target.arch}`,
    );
    if (target.os === "win") {
      cpSync(path.join(root, "node.exe"), path.join(out, "node.exe"));
      cpSync(
        path.join(root, "node_modules/corepack"),
        path.join(out, "corepack"),
        { recursive: true },
      );
    } else {
      cpSync(path.join(root, "bin/node"), path.join(out, "node"));
      cpSync(
        path.join(root, "lib/node_modules/corepack"),
        path.join(out, "corepack"),
        { recursive: true },
      );
    }
  } finally {
    rmSync(unpacked, { recursive: true, force: true });
  }

  // npm, rather than pnpm, because it can install another platform's native packages: Vite's
  // Rolldown binding is one, and a macOS build for Intel is made on an Apple silicon runner.
  run(
    "npm",
    [
      "install",
      `vite@${installedVersion("vite")}`,
      `typescript@${installedVersion("typescript")}`,
      "--os",
      target.os === "win" ? "win32" : target.os,
      "--cpu",
      target.arch,
      "--omit=dev",
      "--no-save",
      "--no-package-lock",
      "--no-audit",
      "--no-fund",
    ],
    out,
  );
  console.log(`Staged ${out}`);
}

await main();

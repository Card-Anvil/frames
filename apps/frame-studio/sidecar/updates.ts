/**
 * What a frames repository could update, and updating it: its frame-kit (from npm, with the
 * codemods `frame-kit migrate` runs), its setup (scaffold migrations, in `scaffold/migrations.ts`),
 * and the GitHub Actions its workflows pin, to the versions the app's own template uses.
 */
import { spawn } from "node:child_process";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type {
  ActionPin,
  FrameKitStatus,
  MigrateRun,
  ValidateRun,
} from "../src/sidecarProtocol.ts";
import frameKitManifest from "../../../packages/frame-kit/package.json" with { type: "json" };
import { corepackScript, installEnv } from "./dependencies.ts";
import {
  type StudioApi,
  apiSupport,
  parseApi,
  readInstalledKit,
} from "./kit.ts";
import { frameKitCli } from "./frameKitCli.ts";
import { TEMPLATE_FILES } from "./scaffold/template.ts";

/** The first version after `version` that may break frames: a minor in 0.x, else a major. */
export function nextBreaking(version: string): string {
  const [major, minor] = parts(version);
  return major === 0 ? `0.${String(minor + 1)}.0` : `${String(major + 1)}.0.0`;
}

/**
 * The frame-kits from before `frameStudio.api` that this app edits with its own frame-kit: from
 * the oldest whose frames it still loads, up to the next breaking release after the frame-kit it
 * is built with. A frame-kit that declares its studio API is judged by that instead (`kit.ts`).
 */
export const SUPPORTED_FRAME_KIT = {
  from: "0.11.0",
  below: nextBreaking(frameKitManifest.version),
} as const;

const NPM_LATEST = "https://registry.npmjs.org/@cardanvil/frame-kit/latest";

/** Release notes for a frame-kit version: its `frame-kit-v*` release in the frames repository. */
export const notesUrl = (version: string) =>
  `https://github.com/Card-Anvil/frames/releases/tag/frame-kit-v${version}`;

function parts(version: string): [number, number, number] {
  const [release = ""] = version.replace(/^[v^~]/, "").split("-");
  const [major = 0, minor = 0, patch = 0] = release
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  return [major, minor, patch];
}

/** Negative when `a` is older than `b`, positive when newer. */
export function compareVersions(a: string, b: string): number {
  const [a1, a2, a3] = parts(a);
  const [b1, b2, b3] = parts(b);
  return a1 - b1 || a2 - b2 || a3 - b3;
}

/**
 * Whether this app edits a repository with frame-kit `version`, or which side is behind: by its
 * studio API when it declares one, else by the versions the app's own frame-kit edits.
 */
export function support(
  version: string,
  api: StudioApi | null = null,
): FrameKitStatus["support"] {
  if (api !== null) {
    return apiSupport(api);
  }
  if (compareVersions(version, SUPPORTED_FRAME_KIT.from) < 0) {
    return "repo-behind";
  }
  if (compareVersions(version, SUPPORTED_FRAME_KIT.below) >= 0) {
    return "app-behind";
  }
  return "ok";
}

/** The frame-kit installed in `root`, or null when none is. */
export async function installedFrameKit(root: string): Promise<string | null> {
  return (await readInstalledKit(root))?.version ?? null;
}

/** The newest frame-kit on npm, with the studio API it declares. */
export interface LatestKit {
  readonly version: string;
  readonly api: StudioApi | null;
}

let latest: { kit: LatestKit | null; at: number } | undefined;
const LATEST_FOR_MS = 30 * 60 * 1000;

/**
 * The newest frame-kit on npm, asked at most every half hour; null offline. npm's answer is the
 * version's package.json, `frameStudio.api` included.
 */
export async function latestFrameKit(
  fetchLatest: typeof fetch = fetch,
): Promise<LatestKit | null> {
  if (latest && Date.now() - latest.at < LATEST_FOR_MS) {
    return latest.kit;
  }
  try {
    const response = await fetchLatest(NPM_LATEST, {
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json()) as {
      version?: unknown;
      frameStudio?: { api?: unknown };
    };
    const kit =
      response.ok && typeof body.version === "string"
        ? { version: body.version, api: parseApi(body.frameStudio?.api) }
        : null;
    latest = { kit, at: Date.now() };
    return kit;
  } catch {
    return null;
  }
}

/** Forgets the npm answer, for tests. */
export function forgetLatest(): void {
  latest = undefined;
}

export async function frameKitStatus(root: string): Promise<FrameKitStatus> {
  const [installed, newest] = await Promise.all([
    readInstalledKit(root),
    latestFrameKit(),
  ]);
  return {
    installed: installed?.version ?? null,
    latest: newest?.version ?? null,
    notesUrl: newest === null ? null : notesUrl(newest.version),
    support:
      installed === null ? "ok" : support(installed.version, installed.api),
    latestSupported:
      newest === null || support(newest.version, newest.api) !== "app-behind",
  };
}

const USES = /^(\s*-?\s*uses:\s*)([\w.-]+\/[\w./-]+)@([\w.-]+)(.*)$/;

/** Every `uses: owner/action@ref` in a workflow's text, by action. */
export function pinsIn(text: string): Map<string, string> {
  const pins = new Map<string, string>();
  for (const line of text.split("\n")) {
    const match = USES.exec(line);
    if (match?.[2] !== undefined && match[3] !== undefined) {
      pins.set(match[2], match[3]);
    }
  }
  return pins;
}

/** The pins the app's template uses: the versions a repository is updated to. */
export function templatePins(): Map<string, string> {
  const pins = new Map<string, string>();
  for (const [file, text] of Object.entries(TEMPLATE_FILES)) {
    if (file.startsWith(".github/workflows/")) {
      for (const [action, ref] of pinsIn(text)) {
        pins.set(action, ref);
      }
    }
  }
  return pins;
}

async function workflows(root: string): Promise<string[]> {
  const dir = path.join(root, ".github/workflows");
  try {
    return (await readdir(dir))
      .filter((name) => /\.ya?ml$/.test(name))
      .sort()
      .map((name) => path.join(dir, name));
  } catch {
    return [];
  }
}

/** Each pin in the repository's workflows older than the template's. */
export async function outdatedPins(root: string): Promise<ActionPin[]> {
  const wanted = templatePins();
  const found: ActionPin[] = [];
  for (const file of await workflows(root)) {
    const relative = path.relative(root, file).split(path.sep).join("/");
    for (const [action, ref] of pinsIn(await readFile(file, "utf8"))) {
      const to = wanted.get(action);
      if (to !== undefined && to !== ref && compareVersions(to, ref) > 0) {
        found.push({ file: relative, action, from: ref, to });
      }
    }
  }
  return found;
}

/** Moves every outdated pin to the template's version; resolves to the files it changed. */
export async function updatePins(root: string): Promise<string[]> {
  const wanted = templatePins();
  const changed: string[] = [];
  for (const file of await workflows(root)) {
    const text = await readFile(file, "utf8");
    const next = text
      .split("\n")
      .map((line) => {
        const match = USES.exec(line);
        if (!match) {
          return line;
        }
        const [, lead, action = "", ref = "", rest] = match;
        const to = wanted.get(action);
        return to !== undefined && compareVersions(to, ref) > 0
          ? `${lead ?? ""}${action}@${to}${rest ?? ""}`
          : line;
      })
      .join("\n");
    if (next !== text) {
      await writeFile(file, next);
      changed.push(path.relative(root, file).split(path.sep).join("/"));
    }
  }
  return changed;
}

/** Runs a program in `root`, and gives back whether it worked and what it printed. */
function run(
  root: string,
  args: readonly string[],
): Promise<{ ok: boolean; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      env: { ...installEnv(process.env), FORCE_COLOR: "0" },
      windowsHide: true,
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

/**
 * Raises the repository's frame-kit to `version` with its own package manager, then runs the
 * codemods between the old version and the new one.
 */
export async function updateFrameKit(
  root: string,
  version: string,
): Promise<MigrateRun> {
  const from = await installedFrameKit(root);
  const added = await run(root, [
    corepackScript(),
    "pnpm",
    "add",
    "--save-dev",
    `@cardanvil/frame-kit@^${version}`,
  ]);
  if (!added.ok) {
    throw new Error(
      `Couldn't install frame-kit ${version}:\n${added.output.trim()}`,
    );
  }
  if (from === null) {
    return { from, to: version, ran: [], changed: [] };
  }
  const migrated = await run(root, [
    frameKitCli(root),
    "migrate",
    "--from",
    from,
    "--json",
  ]);
  if (!migrated.ok) {
    throw new Error(
      `frame-kit ${version} couldn't rewrite the frames:\n${migrated.output.trim()}`,
    );
  }
  const result = JSON.parse(migrated.output) as Pick<
    MigrateRun,
    "ran" | "changed"
  >;
  return { from, to: version, ran: result.ran, changed: result.changed };
}

/** `frame-kit validate`, with the repository's own frame-kit, as its CI runs it. */
export async function validate(root: string): Promise<ValidateRun> {
  const result = await run(root, [frameKitCli(root), "validate"]);
  return { ok: result.ok, output: result.output };
}

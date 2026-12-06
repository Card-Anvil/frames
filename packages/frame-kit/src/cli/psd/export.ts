/**
 * The first half of `frame-kit psd`: drive Photoshop to render each layer
 * combination a recipe lists as a full-canvas PNG.
 *
 * Photoshop does the compositing because nothing else gets adjustment layers,
 * blend modes, clipping and group masks exactly right. It is driven over COM
 * through PowerShell, so this half is Windows-only. The ExtendScript it runs
 * lives in `extendscript/psd-export.jsx`; this module prepends the expanded
 * recipe to it as `var PSD_IMPORT = {...}`.
 *
 * Writes `<work>/raw/<name>.png` per render, `<work>/layers.json` with
 * `dump`, and `<work>/export.log`, whose last line is `DONE` on success.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { PackagingError } from "../errors.js";
import { type ExpandedRender, type PsdRecipe, expandRecipe } from "./recipe.js";

/**
 * `extendscript/` sits at the package root. This module is three levels down
 * from it both as source (src/cli/psd) and as built (dist/cli/psd).
 */
export const EXTENDSCRIPT = path.join(
  import.meta.dirname,
  "../../../extendscript/psd-export.jsx",
);

export interface PsdExportOptions {
  /** The .psd to open. */
  psd: string;
  /** The work folder: raw/, layers.json and export.log go here. */
  work: string;
  /** Write layers.json, the layer tree with bounds and type. */
  dump?: boolean;
  /** Write layers.json and render nothing. */
  dumpOnly?: boolean;
  /** Only the renders whose names start with one of these. */
  only?: readonly string[];
}

/** What the ExtendScript reads as `PSD_IMPORT`. */
export interface ExportConfig {
  psd: string;
  out: string;
  dump: boolean;
  baseline: NonNullable<PsdRecipe["baseline"]>;
  renders: ExpandedRender[];
}

const slashes = (p: string) => p.replaceAll("\\", "/");

export function exportConfig(
  recipe: PsdRecipe,
  options: PsdExportOptions,
): ExportConfig {
  let renders = options.dumpOnly ? [] : expandRecipe(recipe);
  const only = options.only ?? [];
  if (only.length > 0) {
    renders = renders.filter((r) => only.some((p) => r.name.startsWith(p)));
  }
  return {
    psd: slashes(path.resolve(options.psd)),
    out: slashes(path.resolve(options.work)),
    dump: options.dump === true || options.dumpOnly === true,
    baseline: recipe.baseline ?? {},
    renders,
  };
}

/** The script Photoshop runs: the config, then the exporter. */
export function exportScript(
  config: ExportConfig,
  extendscript: string,
): string {
  return `var PSD_IMPORT = ${JSON.stringify(config)};\n${extendscript}`;
}

/**
 * The PowerShell that has Photoshop run `script` and waits for it. Photoshop
 * starts if it is not already running.
 */
export function powershellCommand(script: string): string {
  return [
    "$ErrorActionPreference = 'Stop'",
    "$app = New-Object -ComObject Photoshop.Application",
    `$app.DoJavaScriptFile('${script.replaceAll("'", "''")}') | Out-Null`,
  ].join("\n");
}

function runPowerShell(command: string): Promise<number | null> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", command],
      { stdio: "inherit" },
    );
    child.on("error", reject);
    child.on("exit", resolve);
  });
}

export interface PsdExportResult {
  ok: boolean;
  renders: number;
  /** The last line of export.log: `DONE`, or `DONE with N error(s)`. */
  lastLine: string;
  log: string;
}

export async function exportPsd(
  recipe: PsdRecipe,
  options: PsdExportOptions,
  say: (line: string) => void = (line) => {
    console.log(line);
  },
): Promise<PsdExportResult> {
  if (process.platform !== "win32") {
    throw new PackagingError(
      "`frame-kit psd export` drives Photoshop over COM, so it runs only on " +
        "Windows. `frame-kit psd assets` runs anywhere: copy the work " +
        "folder's raw/ (and layers.json) across and build from there.",
    );
  }
  const config = exportConfig(recipe, options);
  const work = path.resolve(options.work);
  await mkdir(path.join(work, "raw"), { recursive: true });

  const script = path.join(work, "_run.jsx");
  await writeFile(
    script,
    exportScript(config, await readFile(EXTENDSCRIPT, "utf8")),
  );
  // A log left by an earlier run must not pass for this one's.
  const log = path.join(work, "export.log");
  await rm(log, { force: true });

  say(`Exporting ${String(config.renders.length)} render(s) to ${work}`);
  say(`Progress: ${log}`);
  const code = await runPowerShell(powershellCommand(script));

  let text: string;
  try {
    text = await readFile(log, "utf8");
  } catch {
    throw new PackagingError(
      `Photoshop wrote no ${log}${code === 0 ? "" : ` (PowerShell exited ${String(code)})`}. ` +
        "Check that Photoshop is installed and can open the PSD.",
    );
  }
  const lastLine = text.trim().split(/\r?\n/).at(-1) ?? "";
  return {
    ok: code === 0 && lastLine === "DONE",
    renders: config.renders.length,
    lastLine,
    log,
  };
}

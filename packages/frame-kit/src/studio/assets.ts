import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { FramePath } from "../manifest/walk.js";
import { getAtPath } from "../manifest/walk.js";
import type { StructuralEdit } from "./edit/structural.js";

/** Images a frame can draw, by extension. */
export const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".avif"];

/** Fonts a frame can ship, by extension. */
export const FONT_EXTENSIONS = [".ttf", ".otf", ".woff", ".woff2"];

/**
 * Where a dropped image goes, and what else changes for it:
 *
 * - `replace`: the field already draws a file, which the new image overwrites.
 *   Nothing in the source changes.
 * - `barrel`: the field's siblings are a barrel's exports (`export { default as
 *   w } from "./w.png"`), so the image joins them under the field's name and
 *   the barrel gains a line.
 * - `import`: the image goes beside the frame and the field imports it.
 */
export type AssetPlan =
  | { readonly kind: "replace"; readonly file: string }
  | {
      readonly kind: "barrel";
      readonly file: string;
      readonly barrel: string;
      readonly line: string;
    }
  | {
      readonly kind: "import";
      readonly file: string;
      readonly edit: StructuralEdit;
    };

export interface AssetPlanOptions {
  /** The frame as loaded, its asset fields still dev URLs. */
  readonly frame: unknown;
  readonly path: FramePath;
  /** The image dropped, absolute. */
  readonly from: string;
  /** The frame's folder, for an image that has nowhere else to go. */
  readonly frameDir: string;
  /** A dev URL's file. */
  readonly fileOf: (url: string) => string;
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** `file`, or the first `name-2.ext`, `name-3.ext`… not already there. */
export function freeFile(
  file: string,
  exists: (file: string) => boolean = existsSync,
): string {
  const ext = path.extname(file);
  const stem = file.slice(0, -ext.length || undefined);
  let candidate = file;
  for (let n = 2; exists(candidate); n++) {
    candidate = `${stem}-${String(n)}${ext}`;
  }
  return candidate;
}

/** A file name from a field's key: `pt`, `crown`, `0`. */
const nameFor = (key: string) =>
  key.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "image";

/**
 * The barrel exporting exactly `files` by these names, if there is one: an
 * `index.ts` in their folder with an `export { default as name } from "./file"`
 * line for each.
 */
function barrelFor(
  entries: readonly (readonly [string, string])[],
  read: (file: string) => string | undefined,
): string | undefined {
  const dirs = new Set(entries.map(([, file]) => path.dirname(file)));
  const [dir] = dirs;
  if (dirs.size !== 1 || dir === undefined) {
    return undefined;
  }
  const barrel = path.join(dir, "index.ts");
  const text = read(barrel);
  if (text === undefined) {
    return undefined;
  }
  const every = entries.every(([key, file]) =>
    text.includes(
      `export { default as ${key} } from "./${path.basename(file)}";`,
    ),
  );
  return every ? barrel : undefined;
}

const readText = (file: string): string | undefined => {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
};

/** Where a dropped image goes for the field at `path`. Throws a sentence when it can't. */
export function planAsset(
  options: AssetPlanOptions,
  read: (file: string) => string | undefined = readText,
  exists: (file: string) => boolean = existsSync,
): AssetPlan {
  const { frame, path: framePath, from, frameDir, fileOf } = options;
  const ext = path.extname(from).toLowerCase();
  if (!IMAGE_EXTENSIONS.includes(ext)) {
    throw new Error(
      `${path.basename(from)} isn't an image a frame can draw: use ${IMAGE_EXTENSIONS.join(", ")}.`,
    );
  }
  const key = String(framePath.at(-1) ?? "");
  const current = getAtPath(frame, framePath);

  if (typeof current === "string") {
    const file = fileOf(current);
    if (path.extname(file).toLowerCase() === ext) {
      return { kind: "replace", file };
    }
    // Another kind of image: it can't take the old one's place, so it goes
    // beside it and the field imports it.
    const next = freeFile(
      path.join(path.dirname(file), `${nameFor(key)}${ext}`),
      exists,
    );
    return {
      kind: "import",
      file: next,
      edit: { op: "asset", path: framePath, file: next },
    };
  }

  const siblings = getAtPath(frame, framePath.slice(0, -1));
  if (siblings && typeof siblings === "object" && !Array.isArray(siblings)) {
    const entries = Object.entries(siblings as Record<string, unknown>).flatMap(
      ([name, value]): (readonly [string, string])[] =>
        typeof value === "string" ? [[name, fileOf(value)]] : [],
    );
    const barrel =
      entries.length > 0 && IDENTIFIER.test(key)
        ? barrelFor(entries, read)
        : undefined;
    if (barrel !== undefined) {
      const file = freeFile(
        path.join(path.dirname(barrel), `${nameFor(key)}${ext}`),
        exists,
      );
      return {
        kind: "barrel",
        file,
        barrel,
        line: `export { default as ${key} } from "./${path.basename(file)}";`,
      };
    }
  }

  const file = freeFile(
    path.join(frameDir, "art", `${nameFor(key)}${ext}`),
    exists,
  );
  return { kind: "import", file, edit: { op: "asset", path: framePath, file } };
}

/** A font dropped on a frame: where it goes, and the entry `fonts` gains. */
export function planFont(
  frame: unknown,
  frameDir: string,
  from: string,
  font: {
    readonly family: string;
    readonly weight?: "normal" | "bold";
    readonly style?: "normal" | "italic";
    readonly postScriptName?: string;
  },
  exists: (file: string) => boolean = existsSync,
): { readonly file: string; readonly edit: StructuralEdit } {
  const ext = path.extname(from).toLowerCase();
  if (!FONT_EXTENSIONS.includes(ext)) {
    throw new Error(
      `${path.basename(from)} isn't a font a frame can ship: use ${FONT_EXTENSIONS.join(", ")}.`,
    );
  }
  if (font.family.trim() === "") {
    throw new Error("Name the font's family: it's what text boxes pick it by.");
  }
  const file = freeFile(
    path.join(frameDir, "fonts", path.basename(from)),
    exists,
  );
  const entry = {
    family: font.family.trim(),
    src: { $asset: file },
    ...(font.weight && font.weight !== "normal" ? { weight: font.weight } : {}),
    ...(font.style && font.style !== "normal" ? { style: font.style } : {}),
    ...(font.postScriptName ? { postScriptName: font.postScriptName } : {}),
  };
  const fonts = (frame as { fonts?: unknown }).fonts;
  return {
    file,
    edit: Array.isArray(fonts)
      ? { op: "append", path: ["fonts"], value: entry }
      : { op: "insert", path: ["fonts"], value: [entry] },
  };
}

/** `text` with `line` added after its last export line, or at its end. */
export function withBarrelLine(text: string, line: string): string {
  const lines = text.split("\n");
  let last = -1;
  lines.forEach((candidate, index) => {
    if (candidate.startsWith("export ")) {
      last = index;
    }
  });
  if (last === -1) {
    return `${text.replace(/\n*$/, "\n")}${line}\n`;
  }
  lines.splice(last + 1, 0, line);
  return lines.join("\n");
}

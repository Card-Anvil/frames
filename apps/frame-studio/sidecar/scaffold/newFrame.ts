/**
 * Writes a new frame into a repository: its folder, `frame.meta.json`, an `index.ts` that puts
 * its layouts together, and for each layout its boxes and placeholder art. What
 * `scripts/new-frame.js` did by copying `frames/example`, made from the layouts chosen instead.
 *
 * The source is written as oxfmt writes it, the way Prettier does: expanded objects, trailing
 * commas. So a repository's format check passes without running a formatter.
 */
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { FrameMetaSchema } from "@cardanvil/frame-kit";
import { Reporter, discoverFrames } from "@cardanvil/frame-kit/packaging";

import type { NewFrameRequest } from "../../src/sidecarProtocol.ts";
import {
  FRAME_COLORS,
  baseArt,
  loyaltyIcon,
  previewArt,
  sagaBadge,
  sagaDivider,
  stationBadge,
} from "./art.ts";
import { type LayoutTemplate, layoutTemplate } from "./layouts.ts";

/** Lower-case kebab, which a slug and a filename both need. */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

/** `my-frame` is `myFrame`: the name the frame's module exports it by. */
export function exportNameFor(slug: string): string {
  const camel = slug.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
  const safe = /^[0-9]/.test(camel) ? `frame${camel}` : camel;
  return /frame$/i.test(safe) ? safe : `${safe}Frame`;
}

/** A value as TypeScript source, the way oxfmt lays it out: objects expanded, trailing commas. */
export function tsLiteral(value: unknown, indent = ""): string {
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => tsLiteral(item, indent)).join(", ")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const inner = `${indent}  `;
    const lines = Object.entries(value).map(([key, item]) => {
      const name = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
      return `${inner}${name}: ${tsLiteral(item, inner)},`;
    });
    return lines.length === 0 ? "{}" : `{\n${lines.join("\n")}\n${indent}}`;
  }
  throw new Error(`Can't write ${String(value)} as source`);
}

/** A file to write, relative to the frame's folder. */
interface FrameFile {
  readonly path: string;
  readonly content: string | Buffer;
}

function layoutFiles(layout: LayoutTemplate): FrameFile[] {
  const dir = layout.folder;
  const files: FrameFile[] = FRAME_COLORS.map((color) => ({
    path: `${dir}/base/${color}.png`,
    content: baseArt(layout, color),
  }));
  files.push({
    path: `${dir}/base/index.ts`,
    content: [
      "// Each export is a frame colour's art: white, blue, black, red, green, gold, artifact,",
      "// colourless, land and vehicle. Replace the images; keep the names.",
      ...FRAME_COLORS.map(
        (color) => `export { default as ${color} } from "./${color}.png";`,
      ),
      "",
    ].join("\n"),
  });
  files.push({
    path: `${dir}/boxes.ts`,
    content: [
      'import type { CardBoxes } from "@cardanvil/frame-kit";',
      "",
      "/**",
      ` * Where everything sits on a ${layout.label.toLowerCase()} card, in pixels on the 3264 × 4440 sheet,`,
      " * bleed included. `fontSize` is in points. Frame Studio edits these for you.",
      " */",
      `export const boxes: CardBoxes = ${tsLiteral(layout.boxes)};`,
      "",
    ].join("\n"),
  });

  const imports = [
    'import type { LayoutConfig } from "@cardanvil/frame-kit";',
    "",
    'import * as base from "./base";',
    'import { boxes } from "./boxes";',
  ];
  let assets = "    base,";
  if (layout.extras === "saga") {
    files.push(
      { path: `${dir}/saga/badge.png`, content: sagaBadge() },
      { path: `${dir}/saga/divider.png`, content: sagaDivider() },
    );
    imports.push(
      'import badge from "./saga/badge.png";',
      'import divider from "./saga/divider.png";',
    );
    assets += "\n    saga: { badge, divider },";
  } else if (layout.extras === "planeswalker") {
    // In path order, as the repository's import sorting wants them.
    const icons = ["minus", "plus", "startingLoyalty", "zero"] as const;
    for (const icon of icons) {
      files.push({
        path: `${dir}/planeswalker/${icon}.png`,
        content: loyaltyIcon(icon),
      });
      imports.push(`import ${icon} from "./planeswalker/${icon}.png";`);
    }
    assets += "\n    planeswalker: { plus, minus, zero, startingLoyalty },";
  } else if (layout.extras === "station") {
    for (const color of FRAME_COLORS) {
      files.push({
        path: `${dir}/station/${color}.png`,
        content: stationBadge(color),
      });
    }
    files.push({
      path: `${dir}/station/index.ts`,
      content: [
        "// The badge beside each charge threshold, in each frame colour.",
        ...FRAME_COLORS.map(
          (color) => `export { default as ${color} } from "./${color}.png";`,
        ),
        "",
      ].join("\n"),
    });
    imports.push('import * as badge from "./station";');
    assets += "\n    station: { badge },";
  }
  files.push({
    path: `${dir}/layout.ts`,
    content: [
      ...imports,
      "",
      `/** ${layout.description} */`,
      `export const ${layout.exportName} = {`,
      "  boxes,",
      "  frameAssets: {",
      assets,
      "  },",
      "} as const satisfies LayoutConfig;",
      "",
    ].join("\n"),
  });
  return files;
}

/** Every file of a new frame, relative to its folder. */
export function frameFiles(request: NewFrameRequest): FrameFile[] {
  const layouts = request.layouts.map(layoutTemplate);
  const first = layouts[0];
  if (first === undefined) {
    throw new Error("Pick at least one layout");
  }
  const exportName = exportNameFor(request.slug);
  const meta = {
    $schema:
      "../../node_modules/@cardanvil/frame-kit/schema/frame-meta.schema.json",
    id: request.id,
    ...(request.private === true ? { private: true } : {}),
    entry: "./index.ts",
    export: exportName,
    author: { name: request.author },
    license: request.license,
  };
  const files: FrameFile[] = [
    { path: "frame.meta.json", content: `${JSON.stringify(meta, null, 2)}\n` },
    { path: "preview.png", content: previewArt(first) },
    ...layouts.flatMap(layoutFiles),
  ];
  const entries = layouts.map((layout) =>
    layout.key === layout.exportName
      ? `      ${layout.key},`
      : `      ${layout.key}: ${layout.exportName},`,
  );
  files.push({
    path: "index.ts",
    content: [
      'import type { Frame } from "@cardanvil/frame-kit";',
      "",
      ...[
        ...layouts.map(
          (layout) =>
            [
              `./${layout.folder}/layout`,
              `import { ${layout.exportName} } from "./${layout.folder}/layout";`,
            ] as const,
        ),
        ["./preview.png", 'import preview from "./preview.png";'] as const,
      ]
        // In path order, as the repository's import sorting wants them.
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([, line]) => line),
      "",
      `export const ${exportName} = {`,
      `  name: ${JSON.stringify(request.name)},`,
      `  description: ${JSON.stringify(request.description)},`,
      "  previewImage: preview,",
      '  tags: ["Custom"],',
      "  config: {",
      "    layouts: {",
      ...entries,
      "    },",
      "  },",
      "} as const satisfies Frame;",
      "",
    ].join("\n"),
  });
  return files;
}

/** Why `request` can't be written as it stands, in a sentence for its form; null if it can. */
export async function checkNewFrame(
  root: string,
  request: NewFrameRequest,
): Promise<string | null> {
  if (request.name.trim() === "") {
    return "Give the frame a name.";
  }
  if (request.layouts.length === 0) {
    return "Pick at least one layout.";
  }
  const meta = FrameMetaSchema.safeParse({
    id: request.id,
    slug: request.slug,
    entry: "./index.ts",
    export: exportNameFor(request.slug),
    author: { name: request.author },
    license: request.license,
  });
  if (!meta.success) {
    const issue = meta.error.issues[0];
    return `The ${String(issue?.path[0] ?? "frame")} ${issue?.message ?? "isn't valid"}.`;
  }
  const frames = await discoverFrames(root, new Reporter());
  if (frames.some((frame) => frame.slug === request.slug)) {
    return `A frame called ${request.slug} is already here. Pick another name.`;
  }
  if (frames.some((frame) => frame.meta.id === request.id)) {
    return `Another frame already has the id ${request.id}.`;
  }
  const dir = frameDir(root, request.slug);
  if (await stat(dir).catch(() => undefined)) {
    return `There's already a folder at ${dir}.`;
  }
  return null;
}

/** Where a new frame goes: `frames/<slug>`, the template's layout. */
export function frameDir(root: string, slug: string): string {
  return path.join(root, "frames", slug);
}

/** Writes the frame `request` describes. Check it with `checkNewFrame` first. */
export async function writeNewFrame(
  root: string,
  request: NewFrameRequest,
): Promise<string> {
  const dir = frameDir(root, request.slug);
  for (const file of frameFiles(request)) {
    const target = path.join(dir, file.path);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.content, { flag: "wx" });
  }
  return dir;
}

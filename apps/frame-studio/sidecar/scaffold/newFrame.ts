/**
 * Adds a frame to a repository: Frame Studio's example (`example/`), cut to the layouts and
 * variants chosen, named for the new frame, its art drawn for it. What `scripts/new-frame.js`
 * did by copying `frames/example`, made from the layouts chosen instead.
 */
import { stat } from "node:fs/promises";
import path from "node:path";

import { FrameMetaSchema } from "@cardanvil/frame-kit";
import { Reporter, discoverFrames } from "@cardanvil/frame-kit/packaging";

import type { NewFrameRequest } from "../../src/sidecarProtocol.ts";
import { readInstalledKit } from "../kit.ts";
import { compareVersions } from "../updates.ts";
import {
  type Paint,
  exampleChoices,
  writeExampleFrame,
} from "./example/writeExample.ts";
import { TEMPLATE_FILES } from "./template.ts";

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

/** The oldest frame-kit the example is written for: the one a new repository starts on. */
export function exampleFrameKit(): string {
  const manifest = JSON.parse(TEMPLATE_FILES["package.json"] ?? "{}") as {
    dependencies?: Record<string, string>;
  };
  return (manifest.dependencies?.["@cardanvil/frame-kit"] ?? "0.0.0").replace(
    /^[\^~]/,
    "",
  );
}

/**
 * Why the repository at `root` can't take a frame made from the example: its frame-kit is older
 * than the example is written for. Null when it can, or when no frame-kit is installed to tell.
 */
export async function frameKitProblem(root: string): Promise<string | null> {
  const installed = await readInstalledKit(root);
  const needed = exampleFrameKit();
  return installed !== null && compareVersions(installed.version, needed) < 0
    ? `This repository has frame-kit ${installed.version}, and a new frame needs ${needed} or newer. Update frame-kit first, from the Updates drawer.`
    : null;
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
  const choices = await exampleChoices();
  const unknown = [
    ...request.layouts.filter(
      (key) => !choices.layouts.some((layout) => layout.key === key),
    ),
    ...request.variants.filter(
      (key) => !choices.variants.some((variant) => variant.key === key),
    ),
  ];
  if (unknown.length > 0) {
    return `Frame Studio has no ${unknown.join(" or ")} to start from.`;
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

/**
 * Writes the frame `request` describes. Check it with `checkNewFrame` first. `paint` draws its
 * art; a test stands in its own.
 */
export async function writeNewFrame(
  root: string,
  request: NewFrameRequest,
  paint?: Paint,
): Promise<string> {
  const dir = frameDir(root, request.slug);
  await writeExampleFrame(
    dir,
    {
      name: request.name,
      description: request.description,
      id: request.id,
      author: request.author,
      license: request.license,
      exportName: exportNameFor(request.slug),
      keep: {
        layouts: new Set(request.layouts),
        variants: new Set(request.variants),
      },
    },
    paint,
  );
  return dir;
}

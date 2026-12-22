/**
 * Writes a frame made from the example: its source, cut to the layouts and variants asked for
 * (`prune.ts`) and named for it, then the art and fonts that source still names, drawn here.
 * A new repository's example is the whole of it; a new frame is as much as its author picked.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type ts from "typescript";

import type {
  LayoutChoice,
  VariantChoice,
} from "../../../src/sidecarProtocol.ts";
import { type ArtImage, exampleArt } from "./art.ts";
import type { Canvas } from "./canvas.ts";
import { LAYOUT_CHOICES, VARIANT_CHOICES } from "./catalog.ts";
import { encodePng } from "./encodePng.ts";
import { MONTSERRAT_MEDIUM, MONTSERRAT_SEMIBOLD } from "./fonts.ts";
import {
  type FrameSource,
  type Keep,
  frameObject,
  layoutKeys,
  pruneExample,
} from "./prune.ts";
import { EXAMPLE_SOURCE } from "./source.ts";
import { symbolFont } from "./symbolFont.ts";

type Ts = typeof ts;

/** The name the example's frame is exported by. */
const EXAMPLE_EXPORT = "exampleFrame";

const BARREL_HEADER =
  "// Placeholder art Frame Studio drew. Replace each image with your own,\n" +
  "// keeping its name: the frame imports it by that name.\n";

/** The TypeScript compiler, which the sidecar carries beside its bundle rather than in it. */
export async function loadTypeScript(): Promise<Ts> {
  const mod = (await import("typescript")) as Ts & { default?: Ts };
  return mod.default ?? mod;
}

/** The example's fonts, by their path in the frame's folder. */
const FONTS: Readonly<Record<string, () => Buffer>> = {
  "fonts/Montserrat-Medium.ttf": () => MONTSERRAT_MEDIUM,
  "fonts/Montserrat-SemiBold.ttf": () => MONTSERRAT_SEMIBOLD,
  "fonts/ExampleSymbols.otf": symbolFont,
};

/** The example's whole source: its own files, the barrels its art is exported from, its assets. */
function exampleSource(art: readonly ArtImage[]): FrameSource {
  const files: Record<string, string> = { ...EXAMPLE_SOURCE };
  const barrels = new Map<string, string[]>();
  for (const image of art) {
    if (image.barrel !== null) {
      const lines = barrels.get(image.barrel) ?? [];
      lines.push(
        `export { default as ${image.key} } from "./${image.key}.png";`,
      );
      barrels.set(image.barrel, lines);
    }
  }
  for (const [folder, lines] of barrels) {
    files[`${folder}/index.ts`] = `${BARREL_HEADER}\n${lines.join("\n")}\n`;
  }
  return {
    files,
    assets: new Set([...art.map((image) => image.file), ...Object.keys(FONTS)]),
  };
}

/** The example's layout keys, in the order its frame lists them, and each variant's. */
async function exampleKeys(): Promise<ReturnType<typeof layoutKeys>> {
  const index = EXAMPLE_SOURCE["index.ts"];
  if (index === undefined) {
    throw new Error("The example has no index.ts");
  }
  return layoutKeys(await loadTypeScript(), index, EXAMPLE_EXPORT);
}

/** The example's layout keys, in the order its frame lists them. */
export async function exampleLayouts(): Promise<string[]> {
  return (await exampleKeys()).layouts;
}

/** What the new-frame form offers: the example's layouts, and its variants with what they change. */
export async function exampleChoices(): Promise<{
  readonly layouts: readonly LayoutChoice[];
  readonly variants: readonly VariantChoice[];
}> {
  const { alternates } = await exampleKeys();
  return {
    layouts: LAYOUT_CHOICES,
    variants: VARIANT_CHOICES.map((variant) => ({
      ...variant,
      layouts: alternates[variant.key] ?? [],
    })),
  };
}

/** A property's new value, laid out as oxfmt would: on its own line when it doesn't fit. */
function propertyValue(indent: string, name: string, value: string): string {
  const literal = JSON.stringify(value);
  return `${indent}${name}: ${literal},`.length <= 80
    ? ` ${literal}`
    : `\n${indent}  ${literal}`;
}

/** `index.ts` exporting the frame as `exportName`, with its own name and description. */
function renameFrame(
  api: Ts,
  index: string,
  {
    exportName,
    name,
    description,
  }: Pick<ExampleFrame, "exportName" | "name" | "description">,
): string {
  const file = api.createSourceFile(
    "index.ts",
    index,
    api.ScriptTarget.Latest,
    true,
  );
  const frame = frameObject(api, file, EXAMPLE_EXPORT);
  const edits: { start: number; end: number; text: string }[] = [];
  for (const statement of file.statements) {
    if (api.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          api.isIdentifier(declaration.name) &&
          declaration.name.text === EXAMPLE_EXPORT
        ) {
          edits.push({
            start: declaration.name.getStart(),
            end: declaration.name.getEnd(),
            text: exportName,
          });
        }
      }
    }
  }
  for (const [key, value] of [
    ["name", name],
    ["description", description],
  ] as const) {
    const property = frame.properties.find(
      (p): p is ts.PropertyAssignment =>
        api.isPropertyAssignment(p) &&
        api.isIdentifier(p.name) &&
        p.name.text === key,
    );
    if (property !== undefined) {
      const lineStart = index.lastIndexOf("\n", property.getStart()) + 1;
      const indent = index.slice(lineStart, property.getStart());
      edits.push({
        start: property.name.getEnd() + 1,
        end: property.initializer.getEnd(),
        text: propertyValue(indent, key, value),
      });
    }
  }
  let out = index;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

/** A frame to make from the example. */
export interface ExampleFrame {
  readonly name: string;
  readonly description: string;
  /** Reverse-DNS, and never changed once released. */
  readonly id: string;
  readonly author: string;
  readonly license: string;
  /** The name `index.ts` exports the frame by. */
  readonly exportName: string;
  /** Checked on every run but never released. */
  readonly private?: boolean;
  /** What of the example to keep; all of it when left out. */
  readonly keep?: Keep;
}

/** Waits for the event loop to come round, so the sidecar answers other requests meanwhile. */
const breathe = () =>
  new Promise<void>((resolve) => {
    setImmediate(resolve);
  });

/** How many images may be compressing while the next is drawn. */
const IN_FLIGHT = 4;

/** Draws an image and encodes it. A test stands in a tiny one, to check source without art. */
export type Paint = (image: ArtImage) => Promise<Buffer>;

const paintImage: Paint = (image) =>
  encodePng(image.draw(), { exact: image.exact });

/**
 * Writes the frame `frame` describes into `dir`, which must not hold any of its files yet: its
 * source, then each image and font it names. Returns how many images it drew.
 */
export async function writeExampleFrame(
  dir: string,
  frame: ExampleFrame,
  paint: Paint = paintImage,
): Promise<number> {
  const api = await loadTypeScript();
  const art = exampleArt();
  const whole = exampleSource(art);
  const keep: Keep = frame.keep ?? {
    layouts: new Set(await exampleLayouts()),
    variants: new Set(["textless", "showcase"]),
  };
  const source = pruneExample(api, whole, EXAMPLE_EXPORT, keep);
  const files: Record<string, string> = { ...source.files };
  const index = files["index.ts"];
  if (index !== undefined) {
    files["index.ts"] = renameFrame(api, index, frame);
  }
  const meta = {
    $schema:
      "../../node_modules/@cardanvil/frame-kit/schema/frame-meta.schema.json",
    id: frame.id,
    ...(frame.private === true ? { private: true } : {}),
    entry: "./index.ts",
    export: frame.exportName,
    author: { name: frame.author },
    license: frame.license,
  };
  files["frame.meta.json"] = `${JSON.stringify(meta, null, 2)}\n`;

  const put = async (file: string, content: string | Buffer) => {
    const target = path.join(dir, ...file.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, { flag: "wx" });
  };
  for (const [file, text] of Object.entries(files)) {
    await put(file, text);
  }
  for (const [file, bytes] of Object.entries(FONTS)) {
    if (source.assets.has(file)) {
      await put(file, bytes());
    }
  }

  // Each picture drawn once, however many files show it, and a few compressing at a time.
  const encoded = new Map<() => Canvas, Promise<Buffer>>();
  const pending: Promise<void>[] = [];
  let drawn = 0;
  for (const image of art) {
    if (!source.assets.has(image.file)) {
      continue;
    }
    let png = encoded.get(image.draw);
    if (png === undefined) {
      await breathe();
      png = paint(image);
      encoded.set(image.draw, png);
      drawn++;
    }
    pending.push(png.then((bytes) => put(image.file, bytes)));
    if (pending.length >= IN_FLIGHT) {
      await Promise.all(pending.splice(0, pending.length - IN_FLIGHT + 1));
    }
  }
  await Promise.all(pending);
  return drawn;
}

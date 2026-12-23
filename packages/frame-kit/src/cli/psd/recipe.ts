/**
 * PSD import recipes: the JSON that maps a layered Photoshop template's layers
 * to a frame's assets. One recipe drives both halves of `frame-kit psd` — the
 * Photoshop export and the asset build.
 *
 * Every `{key}` in a render's name, show, hide, fill, enableMask and
 * layerMask (and in the fields of a
 * `post` entry that say so) is filled from a row of the table its `each`
 * names, so one entry can stand for every colour.
 */
import { readFile } from "node:fs/promises";
import { z } from "zod";

import { PackagingError } from "../errors.js";

const LayerPaths = z
  .array(z.string())
  .describe(
    '"/"-separated layer paths, such as "Background/W". A name that itself ' +
      'contains "/" still works: the longest run of segments naming a layer wins.',
  );

const Rect = z
  .tuple([z.number(), z.number(), z.number(), z.number()])
  .describe("[x, y, width, height] in canvas pixels");

const Each = z
  .string()
  .describe("Repeat this entry once per row of the named table")
  .optional();

const FillSchema = z.strictObject({
  layer: z
    .string()
    .describe(
      "The layer or group to colour. The fill sits directly above it, clipped " +
        "to it, so it covers exactly the pixels it draws.",
    ),
  color: z
    .string()
    .describe('"#rrggbb", or a {key} that a table row fills with one'),
});

const RenderSchema = z.strictObject({
  name: z
    .string()
    .describe("Output name: raw/<name>.png. May contain / for subfolders."),
  each: Each,
  show: LayerPaths.optional().describe(
    "Layers to show, along with every group they sit in",
  ),
  hide: LayerPaths.optional(),
  fill: z
    .array(FillSchema)
    .optional()
    .describe(
      "Solid colour fills to add, after show and hide, for templates that " +
        "colour a shape in code rather than with a layer of their own",
    ),
  enableMask: LayerPaths.optional().describe(
    "Layers whose disabled layer mask to turn on for this render",
  ),
  layerMask: z
    .string()
    .optional()
    .describe(
      "Render this layer's layer mask on its own, as white whose alpha is the " +
        "mask, for a layer that carries only a mask. Takes no show, hide, fill " +
        "or enableMask.",
    ),
});

const SheetSchema = z.strictObject({
  from: z.string().describe("A render name"),
  to: z.string().describe("Path under frameDir"),
  each: Each,
  artWindow: z
    .literal(false)
    .optional()
    .describe("false to skip the check that the art window is clear"),
});

const CropSchema = z.strictObject({
  from: z.string(),
  to: z.string(),
  each: Each,
  group: z
    .string()
    .describe(
      "Every crop and crown in a group is cut to one shared box, so they " +
        "share one placement",
    ),
});

const CrownSchema = z.strictObject({
  with: z.string().describe("The render with the decoration"),
  without: z.string().describe("The same render without it"),
  to: z.string(),
  each: Each,
  group: z
    .string()
    .describe(
      "Every crown in a group is cut to one shared shape: a pixel any of them " +
        "adds is kept in all. The group also shares one box and placement",
    ),
});

const MaskSchema = z.strictObject({
  union: z
    .array(z.string())
    .describe("Renders (their alpha) or earlier masks, combined by max"),
  minus: z
    .array(z.string())
    .optional()
    .describe("Renders or masks to take away: multiplies by (1 - alpha)"),
  rect: Rect.optional().describe("Keep only this area"),
  invert: z
    .boolean()
    .optional()
    .describe("Last of all, swap covered and clear: alpha becomes 1 - alpha"),
});

const RightHalfSchema = z.strictObject({
  each: z.string().describe("The table of colour pairs"),
  pair: z.string().describe("The two-colour render"),
  a: z.string().describe("The left colour's render"),
  b: z.string().describe("The right colour's render"),
  within: z
    .array(z.string())
    .describe("Masks or renders where the blend is measured"),
  to: z
    .string()
    .optional()
    .describe(
      "Where to write the solved mask. Usually left out: it is a plain fade, " +
        "as Card Anvil's shared rightHalf is, and apps older than contract " +
        "1.29 split crowns and nickname banners with the shared one. Writing " +
        "one warns.",
    ),
  maxRms: z.number().optional().describe("Largest acceptable RMS (default 3)"),
  minSamples: z
    .number()
    .int()
    .optional()
    .describe("Pixels a column needs to count (default 50)"),
  smooth: z
    .number()
    .int()
    .optional()
    .describe("Box-smoothing radius of the profile, in columns (default 9)"),
  gold: z
    .string()
    .optional()
    .describe(
      "The gold render. Pixels every pair draws as gold are cut from `carve`",
    ),
  carve: z.array(z.string()).optional(),
  goldGrow: z
    .number()
    .int()
    .optional()
    .describe("Pixels to grow the gold-owned area by (default 2)"),
});

const BoxSchema = z.strictObject({
  layer: z.string().describe("The layer whose bounds the box starts from"),
});

const PostSchema = z.strictObject({
  frameDir: z.string().describe("Where assets are written, relative to --root"),
  canvas: z
    .tuple([z.number().int().positive(), z.number().int().positive()])
    .optional()
    .describe("[width, height] of every render (default [3264, 4440])"),
  artWindow: Rect.optional().describe("Must be clear in every sheet"),
  sheets: z.array(SheetSchema).optional(),
  crops: z.array(CropSchema).optional(),
  crowns: z.array(CrownSchema).optional(),
  masks: z.record(z.string(), MaskSchema).optional(),
  compareMasks: z
    .record(z.string(), z.tuple([z.string(), z.string()]))
    .optional()
    .describe("Warn when two shapes that should match do not"),
  rightHalf: RightHalfSchema.optional(),
  writeMasks: z
    .record(z.string(), z.string())
    .optional()
    .describe("Mask name to path under frameDir"),
  boxes: z
    .record(z.string(), BoxSchema)
    .optional()
    .describe("Boxes to draft into boxes.draft.ts from layers.json"),
});

export const PsdRecipeSchema = z.strictObject({
  $schema: z.string().optional(),
  frame: z
    .string()
    .min(1)
    .describe("Names the work folder, .psd-export/<frame>"),
  tables: z
    .record(z.string(), z.array(z.record(z.string(), z.string())))
    .optional()
    .describe("Named lists of rows that fill {key} placeholders"),
  baseline: z
    .strictObject({
      clear: LayerPaths.optional().describe(
        "Groups to show with every child hidden",
      ),
      hide: LayerPaths.optional(),
      show: LayerPaths.optional(),
    })
    .optional()
    .describe("Applied before every render"),
  renders: z.array(RenderSchema).optional(),
  post: PostSchema.optional().describe("What `frame-kit psd assets` builds"),
});

export type PsdRecipe = z.infer<typeof PsdRecipeSchema>;
export type PsdPost = z.infer<typeof PostSchema>;
export type RightHalfSpec = z.infer<typeof RightHalfSchema>;

export type Row = Record<string, string>;

/** A solid colour fill with its placeholders filled. */
export interface ExpandedFill {
  layer: string;
  /** Six lower-case hex digits, without "#". */
  color: string;
}

/**
 * A render with its placeholders filled. The optional fields are present only
 * when the render uses them.
 */
export interface ExpandedRender {
  name: string;
  show: string[];
  hide: string[];
  fill?: ExpandedFill[];
  enableMask?: string[];
  layerMask?: string;
}

/** Parse and check a recipe, with errors that name the recipe's file. */
export function parseRecipe(value: unknown, source: string): PsdRecipe {
  const result = PsdRecipeSchema.safeParse(value);
  if (!result.success) {
    throw new PackagingError(
      `${source} is not a valid recipe:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export async function readRecipe(file: string): Promise<PsdRecipe> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    throw new PackagingError(`Cannot read the recipe ${file}.`);
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (cause) {
    throw new PackagingError(
      `${file} is not JSON: ${cause instanceof Error ? cause.message : String(cause)}`,
    );
  }
  return parseRecipe(value, file);
}

/** `text` with every `{key}` replaced by `row[key]`. */
export function fill(text: string, row: Row): string {
  return text.replace(/\{(\w+)\}/g, (_whole, key: string) => {
    const value = row[key];
    if (value === undefined) {
      throw new PackagingError(
        `No value for {${key}} in ${JSON.stringify(row)}`,
      );
    }
    return value;
  });
}

/** The rows an entry repeats over: one empty row when it has no `each`. */
export function rows(recipe: PsdRecipe, each: string | undefined): Row[] {
  if (each === undefined) {
    return [{}];
  }
  const table = recipe.tables?.[each];
  if (table === undefined) {
    throw new PackagingError(`No table "${each}"`);
  }
  return table;
}

/**
 * One copy of `entry` per row of its table, with `fields` filled. Other
 * fields are left out: callers read them from the entry itself.
 */
export function expand<
  E extends { each?: string | undefined },
  F extends keyof E,
>(recipe: PsdRecipe, entry: E, fields: readonly F[]): Record<F, string>[] {
  return rows(recipe, entry.each).map((row) => {
    const out = {} as Record<F, string>;
    for (const field of fields) {
      const value = entry[field];
      if (typeof value === "string") {
        out[field] = fill(value, row);
      }
    }
    return out;
  });
}

/** Every render the recipe lists, one per row, with placeholders filled. */
export function expandRecipe(recipe: PsdRecipe): ExpandedRender[] {
  const out: ExpandedRender[] = [];
  const seen = new Set<string>();
  for (const entry of recipe.renders ?? []) {
    for (const row of rows(recipe, entry.each)) {
      const name = fill(entry.name, row);
      if (seen.has(name)) {
        throw new PackagingError(`Render "${name}" twice`);
      }
      seen.add(name);
      const render: ExpandedRender = {
        name,
        show: (entry.show ?? []).map((p) => fill(p, row)),
        hide: (entry.hide ?? []).map((p) => fill(p, row)),
      };
      if (entry.fill) {
        render.fill = entry.fill.map((f) => ({
          layer: fill(f.layer, row),
          color: hexColor(fill(f.color, row), name),
        }));
      }
      if (entry.enableMask) {
        render.enableMask = entry.enableMask.map((p) => fill(p, row));
      }
      if (entry.layerMask !== undefined) {
        if (
          render.show.length > 0 ||
          render.hide.length > 0 ||
          render.fill ||
          render.enableMask
        ) {
          throw new PackagingError(
            `Render "${name}": layerMask renders the mask on its own, so it ` +
              "takes no show, hide, fill or enableMask",
          );
        }
        render.layerMask = fill(entry.layerMask, row);
      }
      out.push(render);
    }
  }
  return out;
}

/** `value` as six lower-case hex digits, or an error naming the render. */
function hexColor(value: string, render: string): string {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(value);
  if (!match?.[1]) {
    throw new PackagingError(
      `Render "${render}": fill colour "${value}" is not "#rrggbb"`,
    );
  }
  return match[1].toLowerCase();
}

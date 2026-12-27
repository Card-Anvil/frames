import { z } from "zod";

import { AssetUrlSchema } from "./assetUrl.js";
import { RenderConditionSchema } from "./condition.js";
import { FrameColorEnum } from "./frameAssets.js";

/** A color written `#rrggbb`. */
export const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "expected a color written #rrggbb");

/**
 * A color taken from the card: its pinline colors, each looked up in
 * `palette`.
 *
 * A card with one pinline color paints that color. A two-color card paints
 * its two colors in their printed order (`WU`, `GW`…), and a three-color card
 * its three (`GWU`, `URW`…) — but only up to `maxParts`; a card with more
 * colors than that paints the palette's gold (`m`). Artifact, colorless, land
 * and vehicle pinlines paint `a`, `c`, `l` and `v`. A color the palette leaves
 * out paints nothing.
 */
export const CardColorsSchema = z.object({
  palette: z.partialRecord(FrameColorEnum, HexColorSchema),
  /**
   * The most colors painted side by side, 1–3. Defaults to 1, where any
   * multicolor card is gold.
   */
  maxParts: z.number().int().min(1).max(3).optional(),
});

export type CardColors = z.infer<typeof CardColorsSchema>;

/**
 * What an image's own color is replaced with: one color, or one of the card's
 * (see `CardColorsSchema`). `part` 0 is the first, and a card with fewer
 * colors paints its last.
 */
export const TintSchema = z.union([
  HexColorSchema,
  CardColorsSchema.extend({ part: z.number().int().min(0).optional() }),
]);

export type Tint = z.infer<typeof TintSchema>;

/** One opacity along a gradient: `opacity` (0–1) at `at` (0 start, 1 end). */
export const OpacityStopSchema = z.object({
  at: z.number().min(0).max(1),
  opacity: z.number().min(0).max(1),
});

export type OpacityStop = z.infer<typeof OpacityStopSchema>;

/**
 * The boxes a `rulesSlide` can move, and a gradient can be anchored to: the
 * header above the rules text.
 */
export const SlidingBoxEnum = z.enum(["mana", "title", "type", "setSymbol"]);

export type SlidingBox = z.infer<typeof SlidingBoxEnum>;

/**
 * A rectangle painted on the sheet over the art and under the text, its
 * opacity changing along `direction` by `opacity`, which needs at least two
 * stops. Drawn in the order listed, above the frame art.
 *
 * `color` is one color, or the card's: for those, the rectangle is split
 * along `direction` into one equal part per color, blended over `blend` px
 * where two meet.
 */
export const GradientSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  /** Which way `opacity` runs: down the sheet, or across it. Defaults to vertical. */
  direction: z.enum(["vertical", "horizontal"]).optional(),
  color: z.union([
    HexColorSchema,
    CardColorsSchema.extend({
      /** Px over which two of the card's colors blend into each other. */
      blend: z.number().nonnegative().optional(),
    }),
  ]),
  opacity: z.array(OpacityStopSchema).min(2).readonly(),
  /**
   * The box the gradient moves with. Its `y` is then measured from that box's
   * top in the boxes the card is drawn with — whichever set the layout picks
   * for it (a planeswalker's by how many abilities it has) and wherever a
   * `rulesSlide` has moved them. Takes the place of `slides`, which it
   * ignores.
   */
  anchor: SlidingBoxEnum.optional(),
  /** Moves with the boxes when the layout's `rulesSlide` moves them. */
  slides: z.boolean().optional(),
  /** Drawn only on a render where this holds, e.g. a template setting's value. */
  when: RenderConditionSchema.optional(),
});

export type Gradient = z.infer<typeof GradientSchema>;

/**
 * An image whose own color is replaced, keeping its alpha — a shape the frame
 * ships once and paints per card. Drawn at its own size unless given one.
 */
export const TintedImageSchema = z.object({
  src: AssetUrlSchema,
  x: z.number(),
  y: z.number(),
  width: z.number().optional(),
  height: z.number().optional(),
  color: TintSchema,
  /**
   * Draws the image in its own colors, whatever `color` says: art the frame
   * swaps in by a setting, such as a jewel in each of its colors. `color` is
   * then what an app older than contract 1.37 paints it.
   */
  keepColors: z.boolean().optional(),
  /**
   * Painted the color of the card's border where it has one of its own, picked
   * or the layout's `borderColor`: a shape that carries the border on over the
   * frame art. `color` is what it is painted otherwise.
   */
  matchBorder: z.boolean().optional(),
  /** Drawn only on a card with power and toughness, as the P/T is. */
  showWith: z.literal("powerToughness").optional(),
  /**
   * Placed beside a number of the layout's `powerToughnessRow`: the image's
   * right edge goes the row's `gap` left of that number, so it moves with
   * the number as it widens, and `x` only nudges it from there (usually 0).
   * Without a row, `x` places it as usual.
   */
  ptSlot: z.enum(["power", "toughness"]).optional(),
  /**
   * Placed beside the card's mana cost, where the layout's `mana` box aligns
   * it right (the default): the image's right edge goes to the cost's left
   * edge, so it moves left as the cost widens, and `x` only nudges it from
   * there (usually 0 or less). Drawn only on a card with a mana cost aligned
   * right, and the title stops short of it as it does of the cost. With the
   * cost aligned any other way it is not drawn, as `x`, a nudge from the
   * cost's edge, would place it near the sheet's.
   */
  manaSlot: z.boolean().optional(),
  /** Moves with the boxes when the layout's `rulesSlide` moves them. */
  slides: z.boolean().optional(),
  /**
   * Drawn only on a render where this holds — a frame offering two sets of
   * symbols lists both, each under the value of the setting that picks it.
   */
  when: RenderConditionSchema.optional(),
});

export type TintedImage = z.infer<typeof TintedImageSchema>;

/** A picture drawn as it is. At its own size unless given one. */
export const PlacedImageSchema = TintedImageSchema.pick({
  src: true,
  x: true,
  y: true,
  width: true,
  height: true,
});

export type PlacedImage = z.infer<typeof PlacedImageSchema>;

/**
 * One image of a `TypeLineDash`, painted as a tinted image is. `x` is from
 * where the dash would start, a space past the types; `y` is from the top of
 * the type box the line is drawn in, so one set fits every type box of a
 * layout, a second face's included.
 */
export const TypeLineDashImageSchema = TintedImageSchema.pick({
  src: true,
  x: true,
  y: true,
  width: true,
  height: true,
  color: true,
});

export type TypeLineDashImage = z.infer<typeof TypeLineDashImageSchema>;

/**
 * Images drawn in place of the em dash between a type line's types and its
 * subtypes, such as a divider the height of the type bar. The subtypes
 * resume a space past the right edge of the image reaching furthest right,
 * and the line shrinks to fit beside the set symbol with them in it.
 *
 * Only for a left-aligned type box, and only on a line with words either
 * side of its dash. A line written as rich text keeps its dash, as does a
 * loader older than contract 1.16, so a frame can rely on the dash as its
 * fallback.
 */
export const TypeLineDashSchema = z.object({
  /** Drawn in order, the first underneath. */
  images: z.array(TypeLineDashImageSchema).min(1).readonly(),
});

export type TypeLineDash = z.infer<typeof TypeLineDashSchema>;

/** The five colors a color indicator can show. */
export const IndicatorColorEnum = z.enum(["W", "U", "B", "R", "G"]);

export type IndicatorColor = z.infer<typeof IndicatorColorEnum>;

/**
 * The color indicator: a dot at the start of the type line, in the colors of
 * a face whose mana cost cannot say them, such as the back of a transforming
 * card. It is split into one equal wedge per color, in their printed order:
 * two colors on a diagonal, the first to the upper left; three clockwise from
 * the lower left. Drawn only on a face with a color indicator and no mana
 * cost, as printed cards do, and the type line starts `gap` past it.
 *
 * Every field is optional, and a layout without one still draws the dot as
 * printed 2015-frame and borderless cards do: 1.02 of the type box's
 * `fontSize` across, starting a little left of the box, a little below the
 * middle of the type line's capitals, in a black ring sunk into the frame
 * by a bevel lit from below. A type box with an outline (`outlineColor` and
 * `outlineWidth`) outlines the dot the same way, sizes and sets it like one
 * of the line's letters (0.93 of `fontSize` across, at the box's left edge,
 * centered on the box, with 0.2 of its width clear between its outline and
 * the type line's), and draws no ring and no bevel unless `ringWidth` or
 * `bevel` asks for them. An app older than contract 1.18 draws no dot.
 */
export const ColorIndicatorSchema = z.object({
  /**
   * The dot's diameter, its ring included. Defaults to 1.02 of the type box's
   * `fontSize`: 108 px in M15's type bar, set at 106, as printed. Give it
   * when a frame's `fontSize` sets its capitals larger or smaller than M15's.
   * In an outlined type box, 0.93 of `fontSize`.
   */
  size: z.number().positive().optional(),
  /**
   * Where the dot starts, right of the type box's left edge. Defaults to
   * -0.136 of `size`, which leaves it 23 px left of where M15's type line
   * would start without it. In an outlined type box, 0.
   */
  x: z.number().optional(),
  /**
   * Moves the dot down from the type box's middle. Defaults to -0.028 of
   * `size`, which sets its center 8 px below the middle of the capitals of a
   * line centered in its box, as printed.
   * In an outlined type box, 0.
   */
  y: z.number().optional(),
  /**
   * The space between the dot and the type line. Defaults to 0.45 of
   * `size`. In an outlined type box it is the space left clear between the
   * dot's outline and the letters', and defaults to 0.2 of `size`.
   */
  gap: z.number().nonnegative().optional(),
  /** The ring around the dot and the lines between its wedges. Defaults to black. */
  ringColor: HexColorSchema.optional(),
  /**
   * How wide the ring is. The lines between wedges are 0.48 as wide.
   * Defaults to a twelfth of `size`, or 0 in an outlined type box.
   */
  ringWidth: z.number().nonnegative().optional(),
  /**
   * The bevel the dot sits sunk in: a band around the ring, shaded black
   * away from the light and white toward it, as printed cards are. `false`
   * draws none. Defaults to a band a quarter of `size` wide lit from below,
   * or none in an outlined type box.
   */
  bevel: z
    .union([
      z.literal(false),
      z.object({
        /** How wide the band is. Defaults to a quarter of `size`. */
        width: z.number().positive().optional(),
        /**
         * Where the light comes from, in degrees clockwise from the dot's
         * right: 90, the default, is straight below.
         */
        light: z.number().optional(),
      }),
    ])
    .optional(),
  /** A wedge's color per mana color, in place of the app's. */
  colors: z.partialRecord(IndicatorColorEnum, HexColorSchema).optional(),
});

export type ColorIndicator = z.infer<typeof ColorIndicatorSchema>;

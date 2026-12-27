import { z } from "zod";

import { FrameColorEnum } from "./frameAssets.js";

/**
 * The frame's outer border as the renderer is about to draw it — what a
 * `RenderCondition` matches on through `border`:
 *
 * - `"default"`: the frame's own border art, untouched by any border setting.
 * - `"light"` / `"dark"`: a user border color recolors the ring, because the
 *   layout ships a `border` mask (or `borderFull`, under `useFullBorder`).
 *   `"light"` when black text reads better on the chosen color (WCAG
 *   contrast), `"dark"` when white does.
 * - `"none"`: "No Border" is on and the layout ships a `noBorder` mask, so the
 *   ring is cut away and whatever sat on it now sits over the art.
 *
 * Only a layout with those masks ever leaves `"default"`, so a condition on
 * any other state never fires for a frame whose border cannot be recolored or
 * removed.
 */
export const BorderStateSchema = z.enum(["default", "light", "dark", "none"]);

export type BorderState = z.infer<typeof BorderStateSchema>;

/**
 * A card's pinline colors as one string, left to right: a two-color pair
 * (`"br"`), or a single color (`"b"`, `"m"`, `"a"`, `"c"`, `"l"`). See
 * `pinlines` on `RenderConditionSchema`.
 */
export const PinlinesValueSchema = z
  .string()
  .regex(
    /^(?:[wubrg]{2}|[wubrgmacl])$/,
    'a two-color pair such as "br", or one of w u b r g m a c l',
  );

/** The colors a pinline position may be: one, or any of several. */
const PinlineColorsSchema = z.union([
  FrameColorEnum,
  z.array(FrameColorEnum).readonly(),
]);

/** `pinlines` on `RenderConditionSchema`: a whole value, or by position. */
export const PinlinesConditionSchema = z.union([
  PinlinesValueSchema,
  z.array(PinlinesValueSchema).readonly(),
  z.partialRecord(z.enum(["0", "1"]), PinlineColorsSchema),
]);

export type PinlinesCondition = z.infer<typeof PinlinesConditionSchema>;

/**
 * What must hold for one render for something conditional to apply: a text
 * box's `overrides`, a gradient or a tinted image. Every condition named must
 * hold; a condition left out matches anything.
 */
export const RenderConditionSchema = z.object({
  /** The border state to match; an array matches any of its states. */
  border: z
    .union([BorderStateSchema, z.array(BorderStateSchema).readonly()])
    .optional(),
  /**
   * Template settings that must hold, each compared with `===` against the
   * value in effect for the layout — frame- and layout-level settings
   * merged, defaults included. E.g. `{ useFullBorder: true }`.
   */
  settings: z
    .record(z.string(), z.union([z.boolean(), z.string(), z.number()]))
    .optional(),
  /**
   * The card's frame color — its background, the color its base frame is
   * picked by: `w`/`u`/`b`/`r`/`g` for one color, `m` for gold and
   * two-color hybrids, `a`, `c`, `l` or `v` for artifacts, colorless cards,
   * lands and vehicles. An array matches any of its colors.
   */
  frameColor: z
    .union([FrameColorEnum, z.array(FrameColorEnum).readonly()])
    .optional(),
  /**
   * The colors of the card's pinlines, left to right. A two-color pair is
   * its two colors in the order cards print them (`["b", "r"]`); anything
   * else is one color: `w`/`u`/`b`/`r`/`g`, `m` for three or more, `a`, `c`
   * or `l` for a colorless artifact, colorless card or colorless land. An
   * artifact, vehicle or land with colors has those colors, unlike
   * `frameColor`.
   *
   * Written two ways:
   *
   * - The whole value, the colors run together in order: `"br"`, or `"b"`.
   *   An array matches any of them: `["br", "bg"]`.
   * - By position, an object from index to color: `{ 0: "b" }` holds when
   *   the left (or only) color is black, `{ 1: ["u", "b"] }` when a pair's
   *   right color is blue or black. Every position named must hold, and a
   *   position the card does not have never does.
   */
  pinlines: PinlinesConditionSchema.optional(),
  /**
   * Whether the card is a hybrid, its mana symbols each paid with either of two
   * colors. A two-color hybrid is drawn as two halves unless a rule decides its
   * `base`.
   */
  hybrid: z.boolean().optional(),
  /**
   * Whether the face is drawn in its snow frames (see `frameAssets.snow`): a
   * snow card's, with the `useSnowFrame` setting on, in a layout that has
   * them. A back face whose own bars are dark and whose snow frames are light
   * uses it to put its text back in black.
   */
  snow: z.boolean().optional(),
  /**
   * Whether the face is drawn as the back of a double-faced card, with the
   * layout's `backFrameAssets`.
   */
  back: z.boolean().optional(),
});

export type RenderCondition = z.infer<typeof RenderConditionSchema>;

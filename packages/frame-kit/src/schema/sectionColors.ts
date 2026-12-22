import { z } from "zod";

import { RenderConditionSchema } from "./condition.js";
import { FrameColorEnum } from "./frameAssets.js";

/**
 * A part of the card a `sectionColors` rule can colour.
 *
 * - `base`: the base frame, which every other section is drawn over.
 * - `pinlines`, `rules`, `titleAndType`: the overlays drawn through the
 *   layout's masks of those names: the pinlines, the text box, the title and
 *   type bars.
 * - `crown`, `nickname`, `pt`: the legendary crown, the nickname banner and
 *   the P/T plate.
 */
export const FrameSectionEnum = z.enum([
  "base",
  "pinlines",
  "rules",
  "titleAndType",
  "crown",
  "nickname",
  "pt",
]);
export type FrameSection = z.infer<typeof FrameSectionEnum>;

/**
 * Where a section can take its colour from, when it follows the card rather
 * than one fixed color:
 *
 * - `background`: what the base frame is picked by: the card's color, or `a`
 *   for an artifact, `v` a vehicle, `m` a gold card, `l` a land, `c` a
 *   colorless card.
 * - `pinlines`: the pinline colors; a two-color pair splits across the
 *   section, as the pinlines do.
 * - `twins`: what the title and type bars are colored by.
 * - `identity`: the card's colors, as its crown and nickname banner take them
 *   by default; a two-color pair splits.
 */
export const SectionColorSourceEnum = z.enum([
  "background",
  "pinlines",
  "twins",
  "identity",
]);
export type SectionColorSource = z.infer<typeof SectionColorSourceEnum>;

/**
 * One rule of a layout's `sectionColors`: the sections it colours, the color
 * they take, and when.
 */
export const SectionColorRuleSchema = z.object({
  sections: z.array(FrameSectionEnum).min(1).readonly(),
  /** A fixed frame color (`"a"`), or `{ from }` one of the card's colors. */
  color: z.union([FrameColorEnum, z.object({ from: SectionColorSourceEnum })]),
  /** Applies only on a render where this holds; leave it out for always. */
  when: RenderConditionSchema.optional(),
  /**
   * For `base` only: when the color is a two-color pair, halve the base frame
   * between its two colors, as a two-color hybrid's is, rather than making it
   * gold. Needs `color: { from: "pinlines" }` or `{ from: "identity" }`, as no
   * other color is ever a pair.
   */
  halves: z.boolean().optional(),
  /**
   * Applies to two-color hybrids as well. Without it a hybrid's base,
   * pinlines, text box and bars skip the rule, and the card is drawn as two
   * halves under a colorless wash. With it, a rule deciding `base` draws the
   * hybrid as any two-color card, its bars gold unless a rule colors them. A
   * rule deciding only the pinlines, text box or bars recolors those over the
   * halves, the bars in place of the wash. The crown, nickname banner and P/T
   * plate follow a rule either way.
   */
  hybrids: z.boolean().optional(),
});
export type SectionColorRule = z.infer<typeof SectionColorRuleSchema>;

/**
 * Which color each section of the card is drawn in, where a layout differs
 * from the renderer's own choice.
 *
 * Rules are read in order: the first rule that names a section and whose
 * `when` holds decides it. A section no rule decides keeps its usual color,
 * so an empty list changes nothing.
 *
 * E.g. the etched frame's body, crown and nickname banner stay the artifact
 * color on a colored artifact or vehicle, and its P/T plate on an artifact (a
 * vehicle keeps the vehicle plate), while its text box and bars keep the
 * card's colors:
 *
 * ```ts
 * sectionColors: [
 *   {
 *     sections: ["pinlines", "crown", "nickname"],
 *     color: "a",
 *     when: { frameColor: ["a", "v"] },
 *   },
 *   { sections: ["pt"], color: "a", when: { frameColor: "a" } },
 * ]
 * ```
 *
 * Or a template setting that puts every two-color card, hybrids too, on gold,
 * or halves the base of every one:
 *
 * ```ts
 * const pair = { 1: ["w", "u", "b", "r", "g"] };
 * sectionColors: [
 *   {
 *     sections: ["base"],
 *     color: "m",
 *     hybrids: true,
 *     when: { settings: { multicolor: "Gold" }, pinlines: pair },
 *   },
 *   {
 *     sections: ["base"],
 *     color: { from: "pinlines" },
 *     halves: true,
 *     when: { settings: { multicolor: "Split" }, pinlines: pair },
 *   },
 * ]
 * ```
 */
export const SectionColorsSchema = z.array(SectionColorRuleSchema).readonly();
export type SectionColors = z.infer<typeof SectionColorsSchema>;

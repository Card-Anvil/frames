import type { FrameColor } from "../schema/frameAssets.js";
import type {
  FrameSection,
  SectionColorSource,
  SectionColors,
} from "../schema/sectionColors.js";
import { type OverrideState, overrideMatches } from "./boxOverrides.js";
import {
  type BannerColors,
  type DecorationFacts,
  identityColors,
} from "./decorations.js";
import { type FrameDetails, colorToken, splitTwoColor } from "./frameLayers.js";

/** One color, or a two-color pair split across the section. */
export type SectionColor = BannerColors;

/**
 * The colors a layout's `sectionColors` decided for one card. Only the
 * sections a rule decided are present; every other section keeps the
 * renderer's usual color. `base` is a pair only when its rule halves it.
 */
export type ResolvedSectionColors = Partial<Record<FrameSection, SectionColor>>;

/** The sections a two-color hybrid draws as halves, unless a rule reaches it. */
const HYBRID_HALVED: ReadonlySet<FrameSection> = new Set<FrameSection>([
  "base",
  "pinlines",
  "rules",
  "titleAndType",
]);

/** A pinline-style value as a section color: a pair splits, anything else is one token. */
function pinlineValue(value: string): SectionColor {
  return splitTwoColor(value) ?? colorToken(value);
}

function colorFrom(
  source: SectionColorSource,
  details: FrameDetails,
  facts: DecorationFacts,
): SectionColor {
  switch (source) {
    case "background":
      return colorToken(details.background);
    case "pinlines":
      return pinlineValue(details.pinlines);
    case "twins":
      return colorToken(details.twins);
    case "identity":
      return identityColors(details, facts);
  }
}

/**
 * The section colors a layout's rules decide for one card.
 *
 * Rules are read in order, and the first whose `when` holds decides each
 * section it names; later rules cannot change it. A section no rule decides
 * is left out, so the caller keeps its usual color. A two-color hybrid's
 * halves are decided only by a rule for `hybrids`.
 *
 * @param details - The card's frame details.
 * @param rules - The layout's `sectionColors`.
 * @param state - The render the rules' `when` is matched against, as for text
 *   box `overrides`.
 * @param facts - The card's type-line facts, for `{ from: "identity" }`.
 */
export function sectionColorsFor(
  details: FrameDetails,
  rules: SectionColors | undefined,
  state: OverrideState,
  facts: DecorationFacts = {},
): ResolvedSectionColors {
  const resolved: ResolvedSectionColors = {};
  const isHalvedHybrid =
    details.isHybrid && splitTwoColor(details.pinlines) !== null;
  for (const rule of rules ?? []) {
    if (rule.when !== undefined && !overrideMatches(rule.when, state)) {
      continue;
    }
    const color =
      typeof rule.color === "string"
        ? rule.color
        : colorFrom(rule.color.from, details, facts);
    for (const section of rule.sections) {
      if (
        isHalvedHybrid &&
        rule.hybrids !== true &&
        HYBRID_HALVED.has(section)
      ) {
        continue;
      }
      // One base frame cannot be two colors, so a pair is gold unless halved.
      resolved[section] ??=
        section === "base" && rule.halves !== true
          ? singleSectionColor(color)
          : color;
    }
  }
  return resolved;
}

/**
 * A section color for a section drawn in one color only, such as the base
 * frame or the P/T plate: a two-color pair is gold, as a gold card's plate is.
 */
export function singleSectionColor(color: SectionColor): FrameColor {
  return typeof color === "string" ? color : "m";
}

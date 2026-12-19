import type { ColorIndicator, IndicatorColor } from "../schema/paint.js";
import { COLOR_ORDER, printedColorOrder } from "./frameLayers.js";

/**
 * The wedge colors an app draws without a frame's own, sampled from printed
 * cards: Restore Balance, Ancestral Vision, Living End, Glimpse of Tomorrow
 * and Dryad Arbor.
 */
export const DEFAULT_INDICATOR_COLORS: Readonly<
  Record<IndicatorColor, string>
> = {
  W: "#f6f4ee",
  U: "#0075b1",
  B: "#3f4038",
  R: "#d2453d",
  G: "#097445",
};

/** The ring around the dot and the lines between its wedges. */
export const DEFAULT_INDICATOR_RING_COLOR = "#000000";

/*
 * The defaults are printed cards', measured on the sheet from Scryfall's
 * scans of 2015-frame and borderless cards, which print the same dot: 108 px
 * across beside capitals 96 px tall, with a ring 9 to 12 px wide and lines
 * about 4.5 px wide between its wedges. The ring is drawn at the thin end of
 * that: a pure black ring as wide as a scan's blurred one reads heavier. Its center is 111 px left of the type
 * line's first letter and 8 px below the middle of the capitals; it starts
 * 23 px left of where that letter would without it, and moves the type line
 * 142 px right. It is sunk in a bevel lit from below that fades out about
 * 27 px from the ring. These were taken from the dot's center, fitted to
 * the inside of its ring: the shadow over its top half blurs into the ring
 * in a scan, so its outer edge reads too far out. M15's type box is set to
 * match: a frame whose `fontSize` sets its capitals larger or smaller than
 * 106 does should give `size`.
 */

/** Where the dot sits and how much room it takes, against the type line. */
interface IndicatorFit {
  /** The dot's width against the type box's `fontSize`. */
  size: number;
  /** Where the dot starts against the type box's left edge, by its width. */
  x: number;
  /** Where the dot sits against the type box's middle, by its width. */
  y: number;
  /**
   * The space before the type line against the dot's width. In an outlined
   * box, the space left clear between the dot's outline and the letters'.
   */
  gap: number;
}

/**
 * As printed. The dot sits a little below the middle of the capitals, which
 * a line centered with its descenders puts above the box's middle: so a
 * little above the box's middle.
 */
const PRINTED_FIT: IndicatorFit = {
  size: 1.02,
  x: -0.136,
  y: -0.028,
  gap: 0.45,
};

/**
 * In an outlined type box, which no printed frame has: the dot sized and set
 * like one of the line's letters, since the outline already makes it larger.
 * Without a gap between the two outlines they merge into one black shape.
 */
const OUTLINED_FIT: IndicatorFit = { size: 0.93, x: 0, y: 0, gap: 0.2 };
/** The ring's width against the dot's. */
const DEFAULT_RING_RATIO = 1 / 12;
/** The lines between wedges against the ring's width. */
const DIVIDER_RATIO = 0.48;
/** The bevel's width against the dot's. */
const DEFAULT_BEVEL_RATIO = 0.25;
/** Where the bevel's light comes from: below. */
const DEFAULT_BEVEL_LIGHT = 90;

const isIndicatorColor = (letter: string): letter is IndicatorColor =>
  (COLOR_ORDER as readonly string[]).includes(letter);

/**
 * A color indicator's colors in the order a card prints them: two and three
 * as their pair, shard or wedge reads (`UW` → `WU`, `BRU` → `UBR`), four
 * from the color after the one left out (`BGRW`, without blue, → `BRGW`),
 * five as WUBRG. Anything but the five letters is dropped, in either case,
 * and a repeat counts once.
 */
export function indicatorColorOrder(
  colors: readonly string[],
): IndicatorColor[] {
  const present = new Set(
    colors.map((color) => color.toUpperCase()).filter(isIndicatorColor),
  );
  const wubrg = COLOR_ORDER.filter((color) => present.has(color));
  if (wubrg.length === 4) {
    // Each four-color card reads from the color after the one it lacks:
    // non-green WUBR, non-white UBRG, non-blue BRGW…
    const after = COLOR_ORDER.findIndex((color) => !present.has(color)) + 1;
    return [...COLOR_ORDER.slice(after), ...COLOR_ORDER.slice(0, after - 1)];
  }
  if (wubrg.length === 2 || wubrg.length === 3) {
    return Array.from(printedColorOrder(wubrg.join(""))).filter(
      isIndicatorColor,
    );
  }
  return wubrg;
}

/**
 * Where the first wedge starts, in degrees clockwise from the dot's right
 * (as a canvas turns). Two colors split on the diagonal, the first to the
 * upper left, as Ajani, Nacatl Avenger prints them; three run clockwise
 * from the lower left with the second on top, as Optimus Prime, Autobot
 * Leader and Kefka, Ruler of Ruin do. No card prints four or five: four take
 * a quarter each from the upper left, five a fifth each with the first on
 * top, as the color pie sets them.
 */
const FIRST_WEDGE_START: Readonly<Record<number, number>> = {
  1: 0,
  2: 135,
  3: 90,
  4: 180,
  5: 234,
};

/** One wedge of the dot: its color, and the angles it spans (degrees, clockwise). */
export interface IndicatorWedge {
  color: string;
  /** Where it starts, clockwise from the dot's right. */
  start: number;
  /** How far it sweeps, clockwise. */
  sweep: number;
}

/** The type box the dot is set in. */
export interface ColorIndicatorBox {
  x: number;
  y: number;
  height: number;
  /** The box's own size, not one the line shrank to. */
  fontSize: number;
  /** The outline the box's text is drawn with, which the dot takes too. */
  outlineColor?: string;
  outlineWidth?: number;
}

/** The bevel around a dot: how wide, and where its light comes from. */
export interface IndicatorBevel {
  width: number;
  /** Degrees clockwise from the dot's right. */
  light: number;
}

/** Where a color indicator goes, and what it is drawn with. */
export interface ColorIndicatorPlacement {
  /** The dot's center. */
  x: number;
  y: number;
  /** The dot's radius, its ring included. */
  radius: number;
  ringWidth: number;
  ringColor: string;
  /** How wide the lines between wedges are, in `ringColor`. */
  dividerWidth: number;
  /** The band outside the dot that sinks it into the frame, if any. */
  bevel?: IndicatorBevel;
  /**
   * The outline around the dot, if its type box outlines text. Like a glyph's,
   * it is centered on the dot's edge, so half of `width` lies outside it.
   */
  outline?: { color: string; width: number };
  /** In printed order. One wedge is the whole dot. */
  wedges: IndicatorWedge[];
  /**
   * How far right of the type box's left edge the type line starts: past the
   * dot, and `gap` further. In an outlined box, also past both outlines:
   * each is centered on its edge, so the dot's and the first letter's each
   * reach half their width into the space between them.
   */
  textOffset: number;
}

/**
 * Lays out the color indicator of a face showing `colors` in a type box,
 * from the layout's `colorIndicator` and its defaults. Undefined for a face
 * with none of the five colors to show.
 */
export function layOutColorIndicator(
  colors: readonly string[],
  box: ColorIndicatorBox,
  config: ColorIndicator = {},
): ColorIndicatorPlacement | undefined {
  const ordered = indicatorColorOrder(colors);
  if (ordered.length === 0) {
    return undefined;
  }
  const outline =
    box.outlineColor && box.outlineWidth
      ? { color: box.outlineColor, width: box.outlineWidth }
      : undefined;
  const fit = outline ? OUTLINED_FIT : PRINTED_FIT;
  const size = config.size ?? Math.round(box.fontSize * fit.size);
  const x = config.x ?? size * fit.x;
  const left = box.x + x;
  const sweep = 360 / ordered.length;
  const firstStart = FIRST_WEDGE_START[ordered.length] ?? 0;
  const ringWidth = Math.min(
    config.ringWidth ?? (outline ? 0 : size * DEFAULT_RING_RATIO),
    size / 2,
  );
  const bevel =
    config.bevel === false || (outline && config.bevel === undefined)
      ? undefined
      : {
          width: config.bevel?.width ?? size * DEFAULT_BEVEL_RATIO,
          light: config.bevel?.light ?? DEFAULT_BEVEL_LIGHT,
        };
  return {
    x: left + size / 2,
    y: box.y + box.height / 2 + (config.y ?? size * fit.y),
    radius: size / 2,
    ringWidth,
    ringColor: config.ringColor ?? DEFAULT_INDICATOR_RING_COLOR,
    dividerWidth: ringWidth * DIVIDER_RATIO,
    ...(bevel && { bevel }),
    ...(outline && { outline }),
    wedges: ordered.map((color, i) => ({
      color: config.colors?.[color] ?? DEFAULT_INDICATOR_COLORS[color],
      start: (firstStart + i * sweep) % 360,
      sweep,
    })),
    textOffset:
      x + size + (outline?.width ?? 0) + (config.gap ?? size * fit.gap),
  };
}

/*
 * The bevel as printed cards shade it, fitted to Scryfall's scans of six
 * 2015-frame and borderless cards: the white or black opacity that turns the
 * type bar into what surrounds the ring, after taking out the scans' own blur.
 * Two parts, each an opacity across the band times a share by the angle from
 * the light:
 *
 * - a highlight toward the light, as the cosine of that angle to the power
 *   1.4. Across the band it is brightest just off the ring, then holds about
 *   half that until two thirds of the way out, and fades to its edge;
 * - a shadow over the side away from it, none until 82° from the light and
 *   all of it from 125° on. It is darkest by the ring and gone just short of
 *   the band's edge.
 */

/** Opacity across the band: `[across, opacity]`, straight between each two. */
type BevelProfile = readonly (readonly [number, number])[];

const HIGHLIGHT: BevelProfile = [
  [0, 0.3],
  [0.15, 0.81],
  [0.3, 0.62],
  [0.37, 0.53],
  [0.59, 0.42],
  [0.74, 0.23],
  [1, 0],
];
/** The power of the cosine that shares the highlight out by angle. */
const HIGHLIGHT_FALLOFF = 1.4;

const SHADOW: BevelProfile = [
  [0, 0.8],
  [0.15, 0.88],
  [0.3, 0.8],
  [0.48, 0.48],
  [0.59, 0.28],
  [0.74, 0.07],
  [0.93, 0],
];
/** Where the shadow starts and where it is whole, in degrees from the light. */
const SHADOW_FROM = 82;
const SHADOW_FULL = 125;

/** A profile's opacity at `across`, and 0 past its last point. */
function profileAt(profile: BevelProfile, across: number): number {
  let previous: readonly [number, number] | undefined;
  for (const point of profile) {
    const [to, toOpacity] = point;
    if (across <= to) {
      if (!previous) {
        return toOpacity;
      }
      const [from, fromOpacity] = previous;
      return (
        fromOpacity +
        ((toOpacity - fromOpacity) * (across - from)) / (to - from)
      );
    }
    previous = point;
  }
  return 0;
}

const cosine = (degrees: number): number => Math.cos((degrees * Math.PI) / 180);

/**
 * How a bevel shades one point of its band: positive is white at that
 * opacity, negative black. `angle` and `light` are degrees clockwise from the
 * dot's right; `across` runs from 0 at the ring's outer edge to 1 at the
 * band's.
 */
export function indicatorBevelShade(
  angle: number,
  light: number,
  across: number,
): number {
  if (across < 0 || across > 1) {
    return 0;
  }
  // How far round from the light, 0 to 180 either way.
  const away = Math.abs(((((angle - light) % 360) + 540) % 360) - 180);
  const toward = cosine(away);
  const highlight =
    toward > 0 ? toward ** HIGHLIGHT_FALLOFF * profileAt(HIGHLIGHT, across) : 0;
  const shadowShare = Math.min(
    1,
    Math.max(
      0,
      (cosine(SHADOW_FROM) - toward) /
        (cosine(SHADOW_FROM) - cosine(SHADOW_FULL)),
    ),
  );
  return highlight - shadowShare * profileAt(SHADOW, across);
}

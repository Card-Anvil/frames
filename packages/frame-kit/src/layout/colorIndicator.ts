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
 * The defaults are Proxyshop's M15 template's (Universes Beyond's copy of
 * it): a dot 99 px across in a type bar set at 106, with a ring 4.7 px wide,
 * lines 5.6 px wide between wedges, the type line moved 129 px right, and a
 * bevel 16 px wide lit from the lower left. Its vector templates (Etched,
 * Borderless) draw the same shape, 98 px across with a 6 px ring and lines
 * 7 px wide, and a 12.5 px bevel lit from below.
 */

/** The dot's width against the type box's `fontSize`. */
const DEFAULT_SIZE_RATIO = 0.93;
/** The ring's width against the dot's. */
const DEFAULT_RING_RATIO = 1 / 20;
/** How much wider a line between wedges is than the ring. */
const DIVIDER_RATIO = 7 / 6;
/** The space before the type line against the dot's width. */
const DEFAULT_GAP_RATIO = 0.3;
/** The bevel's width against the dot's. */
const DEFAULT_BEVEL_RATIO = 0.16;
/** Where the bevel's light comes from: the lower left. */
const DEFAULT_BEVEL_LIGHT = 135;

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
   * dot, and `gap` further.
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
  const size = config.size ?? Math.round(box.fontSize * DEFAULT_SIZE_RATIO);
  const left = box.x + (config.x ?? 0);
  const sweep = 360 / ordered.length;
  const firstStart = FIRST_WEDGE_START[ordered.length] ?? 0;
  const outline =
    box.outlineColor && box.outlineWidth
      ? { color: box.outlineColor, width: box.outlineWidth }
      : undefined;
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
    y: box.y + box.height / 2 + (config.y ?? 0),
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
      (config.x ?? 0) + size + (config.gap ?? size * DEFAULT_GAP_RATIO),
  };
}

/*
 * The bevel's shade around the dot, fitted to Photoshop's own renders of
 * Proxyshop's outer bevel (precise, depth 150, size 12, soften 6, highlight
 * and shadow at 75%): a cosine series in the angle from the light, which the
 * M15 art and the vector templates share to within 0.05 once each is turned
 * to its own light.
 */
const BEVEL_SHADE = [-0.051, 0.6283, 0.121, 0.0442] as const;
/** The bevel fades out over the outer part of its band, as soften blurs it. */
const BEVEL_FADE_FROM = 0.72;
const BEVEL_FADE_TO = 1.02;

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
  const fromLight = ((angle - light) * Math.PI) / 180;
  const shade = BEVEL_SHADE.reduce(
    (sum, k, i) => sum + k * Math.cos(i * fromLight),
    0,
  );
  const fade = Math.min(
    1,
    Math.max(0, (BEVEL_FADE_TO - across) / (BEVEL_FADE_TO - BEVEL_FADE_FROM)),
  );
  return shade * fade;
}

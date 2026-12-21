import type {
  CollectorInfoElement,
  CollectorInfoElementType,
  CollectorInfoLine,
} from "@cardanvil/frame-kit";

/**
 * Where collector info's runs go, worked out the way Card Anvil's
 * `buildCollectorInfoNode` (`src/konva/nodes/collectorNode.ts`) works it out:
 * line by line, element by element, from the box's left edge or centred in
 * it, each line `fontSize × 1.5` below the last, every run vertically centred
 * on its line. Kept free of Konva and of the fonts, so it can be tested under
 * Node: what a run measures is the caller's.
 *
 * Diverging from the renderer here would put the studio's collector line
 * somewhere Card Anvil doesn't, so this follows it step for step, quirks
 * included — `minXFromElement` reads positions laid from the left edge even
 * on a centred line, as the renderer's does.
 */

/** The text each element prints, by type. A type left out, or empty, is skipped. */
export type CollectorValues = Readonly<
  Partial<Record<CollectorInfoElementType, string>>
>;

/** What a run is set in: the box's own family for the line, or the element type's. */
export type CollectorFace =
  | { readonly kind: "gotham" }
  | { readonly kind: "artist" }
  | { readonly kind: "creator" }
  | { readonly kind: "mana" }
  | { readonly kind: "line"; readonly family: string };

/** One piece of text to draw. */
export interface CollectorRun {
  readonly text: string;
  /** Left edge, in sheet pixels. */
  readonly x: number;
  /** Vertical centre, in sheet pixels. */
  readonly midY: number;
  readonly fontSizePt: number;
  readonly face: CollectorFace;
  /** Letter spacing in px; 0 for none. */
  readonly letterSpacing: number;
}

/** Measures `text`'s drawn width in px, set as given. */
export type MeasureRun = (
  text: string,
  fontSizePt: number,
  face: CollectorFace,
  letterSpacing: number,
) => number;

export interface CollectorLayoutBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly fontSize: number;
  readonly letterSpacing?: number;
}

/** The dot separator: the renderer's default, and the studio has no setting to change it. */
const SEPARATOR = "•";

/** Default space between elements, as the renderer's. */
const DEFAULT_SPACING = 10;

/**
 * An element's letter spacing: its own, absolute, or the box's scaled to the
 * run's size so tracking reads the same across runs of different sizes.
 */
function letterSpacingFor(
  box: CollectorLayoutBox,
  element: CollectorInfoElement,
  fontSizePt: number,
): number {
  if (element.letterSpacing !== undefined) {
    return element.letterSpacing;
  }
  const base = box.letterSpacing ?? 0;
  return base === 0 || box.fontSize === 0
    ? 0
    : (base * fontSizePt) / box.fontSize;
}

interface Placed {
  readonly text: string;
  readonly fontSizePt: number;
  readonly face: CollectorFace;
  readonly letterSpacing: number;
  readonly yOffset: number;
  readonly width: number;
  readonly gap: number;
}

/** One element as drawn, or undefined when it prints nothing. */
function place(
  element: CollectorInfoElement,
  line: CollectorInfoLine,
  box: CollectorLayoutBox,
  values: CollectorValues,
  measure: MeasureRun,
): Placed | undefined {
  const lineMultiplier = line.fontSizeMultiplier ?? 1;
  const gap = element.spacingAfter ?? line.spacing ?? DEFAULT_SPACING;

  if (element.useManaFont) {
    const symbol =
      element.type === "separator" ? SEPARATOR : element.manaSymbol;
    if (!symbol) {
      return undefined;
    }
    const multiplier =
      element.type === "separator" &&
      element.fontSizeMultiplierDot !== undefined
        ? element.fontSizeMultiplierDot
        : (element.fontSizeMultiplier ?? 1);
    const yOffset =
      element.type === "separator" && element.yOffsetDot !== undefined
        ? element.yOffsetDot
        : (element.yOffset ?? 0);
    const fontSizePt = box.fontSize * multiplier * lineMultiplier;
    const face: CollectorFace = { kind: "mana" };
    const letterSpacing = letterSpacingFor(box, element, fontSizePt);
    return {
      text: symbol,
      fontSizePt,
      face,
      letterSpacing,
      // A symbol's offset is the renderer's; a text run has none.
      yOffset,
      width: measure(symbol, fontSizePt, face, letterSpacing),
      gap,
    };
  }

  const value = values[element.type];
  if (!value) {
    return undefined;
  }
  const text = (element.prefix ?? "") + value;
  const fontSizePt =
    box.fontSize * (element.fontSizeMultiplier ?? 1) * lineMultiplier;
  const face: CollectorFace =
    line.fontFamily !== undefined
      ? { kind: "line", family: line.fontFamily }
      : element.type === "artist"
        ? { kind: "artist" }
        : element.type === "creatorName"
          ? { kind: "creator" }
          : { kind: "gotham" };
  const letterSpacing = letterSpacingFor(box, element, fontSizePt);
  return {
    text,
    fontSizePt,
    face,
    letterSpacing,
    yOffset: 0,
    width: measure(text, fontSizePt, face, letterSpacing),
    gap,
  };
}

/** Lays out every line's runs. */
export function layoutCollectorInfo(
  lines: readonly CollectorInfoLine[],
  box: CollectorLayoutBox,
  values: CollectorValues,
  measure: MeasureRun,
): CollectorRun[] {
  const placedLines = lines.map((line) =>
    line.elements.map((element) => ({
      element,
      placed: place(element, line, box, values, measure),
    })),
  );

  // Every element's x as laid from the box's left edge, for `minXFromElement`.
  const leftX = new Map<CollectorInfoElementType, number>();
  for (const line of placedLines) {
    let x = box.x;
    for (const { element, placed } of line) {
      if (placed) {
        leftX.set(element.type, x);
        x += placed.width + placed.gap;
      }
    }
  }

  const lineHeight = box.fontSize * 1.5;
  const runs: CollectorRun[] = [];
  placedLines.forEach((line, index) => {
    const midY = box.y + lineHeight / 2 + lineHeight * index;
    const visible = line.flatMap(({ placed }) => (placed ? [placed] : []));
    const contentWidth =
      visible.reduce((sum, placed) => sum + placed.width + placed.gap, 0) -
      (visible.at(-1)?.gap ?? 0);
    let x =
      lines[index]?.align === "center"
        ? box.x + (box.width - Math.max(0, contentWidth)) / 2
        : box.x;

    for (const { element, placed } of line) {
      if (!placed) {
        continue;
      }
      if (element.minXFromElement) {
        const reference = leftX.get(element.minXFromElement);
        if (reference !== undefined && x < reference) {
          x = reference;
        }
      }
      runs.push({
        text: placed.text,
        x,
        midY: midY + placed.yOffset,
        fontSizePt: placed.fontSizePt,
        face: placed.face,
        letterSpacing: placed.letterSpacing,
      });
      x += placed.width + placed.gap;
    }
  });
  return runs;
}

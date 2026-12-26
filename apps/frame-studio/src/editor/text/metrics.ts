/**
 * Pure text-layout facts, kept free of Konva and of the font files so they can
 * be tested under Node.
 */

/**
 * Canvas reads a `pt` font size as CSS points (1pt = 1/72in, 96px/in), and
 * Konva only takes px. Card Anvil's renderer converts the same way — see its
 * `konva/measure.ts`. Diverging here would put every box at the wrong size.
 */
export const PT_TO_PX = 96 / 72;

export const ptToPx = (pt: number): number => pt * PT_TO_PX;
export const pxToPt = (px: number): number => px / PT_TO_PX;

/**
 * Boxes the studio previews text in.
 *
 * Exactly the ones the renderer draws with `buildOutlinedText`: they need no
 * wrapping, no symbol layout and no auto-shrink, so what is drawn is what the
 * box says. Rules, abilities, `keyword` and `fuse` wrap, so they are
 * deliberately absent — reproducing those means reproducing the renderer, and
 * Card Anvil stays the authority on them.
 */
export const PREVIEWABLE = [
  "title",
  "type",
  "nicknameTitle",
  "pt",
  "defense",
  "handModifier",
  "lifeModifier",
] as const;

export type PreviewableBox = (typeof PREVIEWABLE)[number];

export const isPreviewable = (key: string): key is PreviewableBox =>
  (PREVIEWABLE as readonly string[]).includes(key);

/**
 * The font, weight and horizontal default the renderer draws a single-line
 * box with, taken from `drawCardToStage`'s calls for each box rather than
 * guessed. Every one of them is vertically centred.
 */
interface BoxTextSpec {
  readonly family: string;
  readonly fontStyle: "bold" | "italic" | "italic bold" | "normal";
  readonly align: "left" | "center" | "right";
}

const SPECS: Record<PreviewableBox, BoxTextSpec> = {
  title: { family: "Beleren", fontStyle: "bold", align: "left" },
  type: { family: "Beleren", fontStyle: "bold", align: "left" },
  nicknameTitle: {
    family: "Plantin MT Pro",
    fontStyle: "italic",
    align: "center",
  },
  pt: { family: "Beleren Small Caps", fontStyle: "bold", align: "center" },
  // A battle's defense and a vanguard's two numbers are drawn the way power and
  // toughness are.
  defense: {
    family: "Beleren Small Caps",
    fontStyle: "bold",
    align: "center",
  },
  handModifier: {
    family: "Beleren Small Caps",
    fontStyle: "bold",
    align: "center",
  },
  lifeModifier: {
    family: "Beleren Small Caps",
    fontStyle: "bold",
    align: "center",
  },
};

/** The parts of a box that say how its text is set. */
export interface BoxFontFields {
  readonly fontFamily?: string;
  readonly textAlign?: "left" | "center" | "right";
  readonly letterSpacing?: number;
  readonly fontWeight?: "normal" | "bold";
}

/** `fontStyle` in the weight a box asks for (`fontWeight`), if it does. */
function inWeight(
  fontStyle: BoxTextSpec["fontStyle"],
  weight: BoxFontFields["fontWeight"],
): BoxTextSpec["fontStyle"] {
  if (weight === undefined) {
    return fontStyle;
  }
  if (fontStyle.startsWith("italic")) {
    return weight === "bold" ? "italic bold" : "italic";
  }
  return weight;
}

/** A line as its box draws it: in capitals when the box asks for them. */
export const asDrawnIn = (
  box: { readonly uppercase?: boolean },
  text: string,
): string => (box.uppercase === true ? text.toUpperCase() : text);

/**
 * How much wider than its font a line `naturalWidth` wide is drawn: a name or
 * type line gets its box's `stretch`, or what of it there is room for.
 */
export function stretchOf(
  key: PreviewableBox,
  box: { readonly stretch?: number; readonly width: number },
  naturalWidth: number,
): number {
  const { stretch = 1, width } = box;
  return (key === "title" || key === "type") && naturalWidth > 0
    ? Math.max(1, Math.min(stretch, width / naturalWidth))
    : 1;
}

/**
 * How the renderer sets a box's line: the box's own `fontFamily`, else the
 * renderer's for that box, as `drawCardToStage` does for every one of them;
 * its style, in the box's own `fontWeight` if it has one; its own `textAlign`, else the box's default; and its own
 * `letterSpacing` in px, which at the authored size, the size drawn here, the
 * renderer applies as it is.
 */
export function boxFont(
  key: PreviewableBox,
  box: BoxFontFields,
): {
  family: string;
  fontStyle: BoxTextSpec["fontStyle"];
  align: BoxTextSpec["align"];
  letterSpacing: number;
} {
  const spec = SPECS[key];
  return {
    family: box.fontFamily ?? spec.family,
    fontStyle: inWeight(spec.fontStyle, box.fontWeight),
    align: box.textAlign ?? spec.align,
    letterSpacing: box.letterSpacing ?? 0,
  };
}

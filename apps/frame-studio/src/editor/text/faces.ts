/** A font a frame ships, as its payload lists it: `src` is the studio's URL for the file. */
export interface FrameFace {
  readonly family: string;
  readonly src: string;
  readonly weight?: "normal" | "bold";
  readonly style?: "normal" | "italic";
  /** `"upright"` when the family, with no italic face, is drawn upright rather than slanted. */
  readonly italicFallback?: "upright" | "slant";
}

/**
 * `fonts` with the stand-ins Card Anvil registers a frame's fonts with
 * (`loadFrameFonts` in its `konva/renderFonts.ts`), so a box drawn bold only
 * because of its field draws the font as it is, not a face the browser makes
 * up by thickening it, and one drawn italic does too if its font asks:
 *
 * - a family with no italic face at all that asks to stay upright
 *   (`italicFallback: "upright"`) has each upright face again as italic, as
 *   a true name is italic; any other is left to the browser's slant;
 * - then a family and style with no bold face has its regular face again as
 *   bold, as a title, type line and P/T are bold.
 *
 * The studio draws only those fields, never a word marked bold or italic,
 * so the stand-ins go under the family itself, where Card Anvil keeps its
 * bold ones apart, as a field-weight family, for text that means it.
 */
export function faceStandIns(fonts: readonly FrameFace[]): FrameFace[] {
  const styleOf = (font: FrameFace) => font.style ?? "normal";
  const upright = new Set(
    fonts
      .filter((font) => font.italicFallback === "upright")
      .map((font) => font.family),
  );
  const italics = fonts
    .filter(
      (font) =>
        upright.has(font.family) &&
        !fonts.some(
          (other) =>
            other.family === font.family && styleOf(other) === "italic",
        ),
    )
    .map((font): FrameFace => ({ ...font, style: "italic" }));
  const withItalics = [...fonts, ...italics];
  const bolds = withItalics
    .filter(
      (font) =>
        font.weight !== "bold" &&
        !withItalics.some(
          (other) =>
            other.family === font.family &&
            styleOf(other) === styleOf(font) &&
            other.weight === "bold",
        ),
    )
    .map((font): FrameFace => ({ ...font, weight: "bold" }));
  return [...withItalics, ...bolds];
}

import type { TextBox } from "../schema/frame.js";

/** The color plain-text drop shadows are drawn in. */
export const TEXT_SHADOW_COLOR = "#17191b";

export interface TextOutline {
  color: string;
  width: number;
}

export interface TextShadow {
  color: string;
  /** In canvas pixels. */
  offsetX: number;
  offsetY: number;
  /** In canvas pixels; 0 is a hard edge. */
  blur: number;
  /** `block` also draws the shadow at the offset's two sides, joining it to
   * the text (see `shadowStyle`); `drop` is the one copy at the offset. */
  style: "drop" | "block";
}

type StyledBox = Pick<
  TextBox,
  | "fontSize"
  | "outlineColor"
  | "outlineWidth"
  | "shadow"
  | "shadowOffsetX"
  | "shadowOffsetY"
  | "shadowBlur"
  | "shadowColor"
  | "shadowStyle"
  | "textShadow"
>;

/** A box's outline, when it sets both an `outlineColor` and an `outlineWidth`. */
export function textOutlineFor(box: StyledBox): TextOutline | undefined {
  return box.outlineColor && box.outlineWidth
    ? { color: box.outlineColor, width: box.outlineWidth }
    : undefined;
}

/**
 * The drop shadow a plain-text box — title, type, P/T, nickname title,
 * collector info — is drawn with: only when it asks for one with `shadow`,
 * and never alongside an outline, which always wins. The offsets default to
 * fractions of the box's `fontSize`, unless the box sets its own.
 *
 * Symbols read `shadow` differently (on unless turned off), so this is for
 * plain text only.
 */
export function textShadowFor(box: StyledBox): TextShadow | undefined {
  return box.shadow || box.textShadow ? shadowOf(box) : undefined;
}

/**
 * The drop shadow the words of a rich-text box — rules, keyword, saga and
 * planeswalker text — are drawn with: only when it asks for one with
 * `textShadow`, since `shadow` on these boxes is the symbols', and never
 * alongside an outline. The offsets are at the box's `fontSize`; scale them
 * with the size a run is set at.
 */
export function richTextShadowFor(box: StyledBox): TextShadow | undefined {
  return box.textShadow ? shadowOf(box) : undefined;
}

function shadowOf(box: StyledBox): TextShadow | undefined {
  if (textOutlineFor(box)) {
    return undefined;
  }
  const blur = box.shadowBlur ?? 0;
  return {
    color: box.shadowColor ?? TEXT_SHADOW_COLOR,
    offsetX: box.shadowOffsetX ?? -(box.fontSize * 0.029),
    offsetY: box.shadowOffsetY ?? box.fontSize * 0.075,
    blur,
    // A blurred shadow is only ever dropped.
    style: blur > 0 ? "drop" : (box.shadowStyle ?? "drop"),
  };
}

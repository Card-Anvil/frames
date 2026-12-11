import type { NicknameFit } from "../schema/frame.js";

/** Where a nickname banner fitted to the true name goes. */
export interface NicknameSpan {
  /** The banner's left edge. */
  x: number;
  /** The banner's whole width, both ends included. */
  width: number;
  /** The width the art between the ends is stretched to. */
  middle: number;
}

/**
 * Where text `width` wide starts in `box`, aligned as `align` says.
 */
export function alignedTextLeft(
  box: { x: number; width: number },
  width: number,
  align: "left" | "center" | "right",
): number {
  switch (align) {
    case "left":
      return box.x;
    case "center":
      return box.x + (box.width - width) / 2;
    case "right":
      return box.x + box.width - width;
  }
}

/**
 * A nickname banner fitted to the true name (`fitToName`): its ends either
 * side of the name, `padding` from it, and the middle stretched between them.
 * Its edges are on whole px, so hard-edged art stays sharp, and it is never
 * narrower than its two ends.
 */
export function nicknameBannerSpan(
  fit: NicknameFit,
  nameLeft: number,
  nameWidth: number,
): NicknameSpan {
  const padding = fit.padding ?? 0;
  const x = Math.round(nameLeft - padding - fit.left);
  const right = Math.round(nameLeft + nameWidth + padding + fit.right);
  const width = Math.max(fit.left + fit.right, right - x);
  return { x, width, middle: width - fit.left - fit.right };
}

/** A tinted image marked `manaSlot`, with the width it is drawn at. */
export interface ManaSlotImage {
  /** The image's own `x`: a nudge from the mana cost's left edge. */
  x: number;
  width: number;
}

/**
 * Where a tinted image marked `manaSlot` goes: its left edge, in sheet x. Its
 * right edge meets the mana cost's left edge, `costLeft`, and its own `x`
 * nudges it from there. Rounded to a whole px, as the cost's edge rarely is,
 * so a hard-edged image stays sharp.
 */
export function manaSlotX(image: ManaSlotImage, costLeft: number): number {
  return Math.round(costLeft + image.x - image.width);
}

/**
 * How far left the mana cost and the images beside it reach together, in
 * sheet x: the leftmost of the cost's left edge and each image's left edge.
 * The title stops short of it.
 */
export function manaSlotLeft(
  images: readonly ManaSlotImage[],
  costLeft: number,
): number {
  return Math.min(
    costLeft,
    ...images.map((image) => manaSlotX(image, costLeft)),
  );
}

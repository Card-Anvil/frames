import { CardBoxes, FRAME_COLORS } from "@cardanvil/frame-kit";

// What the cards drawn in one frame of their own, whatever their colors, and at
// two sizes share: this frame has them on an ordinary card, and Oversized on the
// size they are printed.

/** One frame for every color. */
export const inEveryColor = (image: string) =>
  Object.fromEntries(FRAME_COLORS.map((color) => [color, image]));

/** A set of boxes moved `y` px down the sheet. */
export const movedBy = (y: number, set: CardBoxes): CardBoxes =>
  Object.fromEntries(
    Object.entries(set).map(([name, box]) => [
      name,
      typeof box === "object" ? { ...box, y: box.y + y } : box,
    ]),
  ) as CardBoxes;

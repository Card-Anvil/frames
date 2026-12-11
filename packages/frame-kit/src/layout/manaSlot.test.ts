import { describe, expect, it } from "vitest";

import { manaSlotLeft, manaSlotX } from "./manaSlot.js";

describe("manaSlotX", () => {
  it("puts the image's right edge at the cost's left edge", () => {
    expect(manaSlotX({ x: 0, width: 11 }, 1819)).toBe(1808);
  });

  it("nudges the image by its own x", () => {
    expect(manaSlotX({ x: -11, width: 11 }, 1819)).toBe(1797);
  });

  it("lands on a whole px", () => {
    expect(manaSlotX({ x: -15, width: 11 }, 1801.37)).toBe(1775);
  });

  it("moves left as the cost widens", () => {
    const bar = { x: -15, width: 11 };
    expect(manaSlotX(bar, 1600)).toBe(manaSlotX(bar, 1819) - 219);
  });
});

describe("manaSlotLeft", () => {
  it("reaches the leftmost image", () => {
    expect(
      manaSlotLeft(
        [
          { x: -15, width: 11 },
          { x: -26, width: 11 },
        ],
        1819,
      ),
    ).toBe(1782);
  });

  it("is the cost's left edge with no images", () => {
    expect(manaSlotLeft([], 1819)).toBe(1819);
  });

  it("is the cost's left edge when every image is nudged right of it", () => {
    expect(manaSlotLeft([{ x: 40, width: 11 }], 1819)).toBe(1819);
  });
});

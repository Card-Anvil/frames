import { describe, expect, it } from "vitest";

import { alignedTextLeft, nicknameBannerSpan } from "./nicknameFit.js";

describe("alignedTextLeft", () => {
  const box = { x: 100, width: 400 };

  it("starts left-aligned text at the box's left edge", () => {
    expect(alignedTextLeft(box, 150, "left")).toBe(100);
  });

  it("centers centered text in the box", () => {
    expect(alignedTextLeft(box, 150, "center")).toBe(225);
  });

  it("ends right-aligned text at the box's right edge", () => {
    expect(alignedTextLeft(box, 150, "right")).toBe(350);
  });
});

describe("nicknameBannerSpan", () => {
  it("sets the ends either side of the name", () => {
    expect(nicknameBannerSpan({ left: 44, right: 44 }, 319, 200)).toEqual({
      x: 275,
      width: 288,
      middle: 200,
    });
  });

  it("keeps `padding` between the name and each end", () => {
    expect(
      nicknameBannerSpan({ left: 44, right: 44, padding: 10 }, 319, 200),
    ).toEqual({ x: 265, width: 308, middle: 220 });
  });

  it("puts both edges on whole px", () => {
    const { x, width, middle } = nicknameBannerSpan(
      { left: 44, right: 44 },
      319.4,
      200.3,
    );
    expect(x).toBe(275);
    expect(x + width).toBe(564);
    expect(middle).toBe(201);
  });

  it("is never narrower than its two ends", () => {
    expect(nicknameBannerSpan({ left: 44, right: 44 }, 319, 0)).toEqual({
      x: 275,
      width: 88,
      middle: 0,
    });
  });
});

import { describe, expect, it } from "vitest";

import {
  DEFAULT_INDICATOR_COLORS,
  DEFAULT_INDICATOR_RING_COLOR,
  indicatorBevelShade,
  indicatorColorOrder,
  layOutColorIndicator,
} from "./colorIndicator.js";

const box = { x: 370, y: 2245, height: 144, fontSize: 110 };

describe("indicatorColorOrder", () => {
  it("puts Scryfall's alphabetical colors in printed order", () => {
    expect(indicatorColorOrder(["B", "G"])).toEqual(["B", "G"]);
    expect(indicatorColorOrder(["U", "W"])).toEqual(["W", "U"]);
    expect(indicatorColorOrder(["G", "R"])).toEqual(["R", "G"]);
    expect(indicatorColorOrder(["B", "R", "U"])).toEqual(["U", "B", "R"]);
    expect(indicatorColorOrder(["R", "U", "W"])).toEqual(["U", "R", "W"]);
    expect(indicatorColorOrder(["G", "R", "W"])).toEqual(["R", "G", "W"]);
  });

  it("reads four colors from the one after the color left out", () => {
    expect(indicatorColorOrder(["B", "G", "R", "W"])).toEqual([
      "B",
      "R",
      "G",
      "W",
    ]);
    expect(indicatorColorOrder(["W", "U", "B", "R"])).toEqual([
      "W",
      "U",
      "B",
      "R",
    ]);
    expect(indicatorColorOrder(["U", "B", "R", "G"])).toEqual([
      "U",
      "B",
      "R",
      "G",
    ]);
  });

  it("reads five as WUBRG", () => {
    expect(indicatorColorOrder(["G", "R", "B", "U", "W"])).toEqual([
      "W",
      "U",
      "B",
      "R",
      "G",
    ]);
  });

  it("drops anything but the five colors, and repeats", () => {
    expect(indicatorColorOrder(["g", "C", "G", "x", ""])).toEqual(["G"]);
    expect(indicatorColorOrder([])).toEqual([]);
  });
});

describe("layOutColorIndicator", () => {
  it("draws nothing without a color", () => {
    expect(layOutColorIndicator([], box)).toBeUndefined();
    expect(layOutColorIndicator(["C"], box)).toBeUndefined();
  });

  it("defaults to M15's dot, ring, gap and bevel", () => {
    const placed = layOutColorIndicator(["G"], { ...box, fontSize: 100 });
    expect(placed).toEqual({
      x: 370 + 46.5,
      y: 2245 + 72,
      radius: 46.5,
      ringWidth: 93 / 20,
      ringColor: DEFAULT_INDICATOR_RING_COLOR,
      dividerWidth: (93 / 20) * (7 / 6),
      bevel: { width: 93 * 0.16, light: 135 },
      wedges: [{ color: DEFAULT_INDICATOR_COLORS.G, start: 0, sweep: 360 }],
      textOffset: 93 + 93 * 0.3,
    });
  });

  it("matches M15's 99 px dot and 129 px shift in its type bar", () => {
    const placed = layOutColorIndicator(["G"], { ...box, fontSize: 106 });
    expect(placed?.radius).toBe(49.5);
    expect(placed?.textOffset).toBeCloseTo(128.7);
  });

  it("splits two colors on the diagonal, the first to the upper left", () => {
    const placed = layOutColorIndicator(["W", "R"], box);
    expect(placed?.wedges).toEqual([
      { color: DEFAULT_INDICATOR_COLORS.R, start: 135, sweep: 180 },
      { color: DEFAULT_INDICATOR_COLORS.W, start: 315, sweep: 180 },
    ]);
  });

  it("runs three colors clockwise from the lower left", () => {
    const placed = layOutColorIndicator(["B", "R", "U"], box);
    // Kefka, Ruler of Ruin: blue lower left, black on top, red lower right.
    expect(placed?.wedges.map(({ start }) => start)).toEqual([90, 210, 330]);
    expect(placed?.wedges.map(({ color }) => color)).toEqual([
      DEFAULT_INDICATOR_COLORS.U,
      DEFAULT_INDICATOR_COLORS.B,
      DEFAULT_INDICATOR_COLORS.R,
    ]);
  });

  it("gives five colors a fifth each, white on top", () => {
    const placed = layOutColorIndicator(["W", "U", "B", "R", "G"], box);
    const white = placed?.wedges[0];
    expect(white && white.start + white.sweep / 2).toBe(270);
    expect(placed?.wedges.every(({ sweep }) => sweep === 72)).toBe(true);
  });

  it("takes the layout's size, place, gap, ring and colors", () => {
    const placed = layOutColorIndicator(["U"], box, {
      size: 100,
      x: 10,
      y: -6,
      gap: 30,
      ringColor: "#222222",
      ringWidth: 6,
      bevel: { width: 12.5, light: 90 },
      colors: { U: "#123456" },
    });
    expect(placed).toEqual({
      x: 370 + 10 + 50,
      y: 2245 + 72 - 6,
      radius: 50,
      ringWidth: 6,
      ringColor: "#222222",
      dividerWidth: 7,
      bevel: { width: 12.5, light: 90 },
      wedges: [{ color: "#123456", start: 0, sweep: 360 }],
      textOffset: 10 + 100 + 30,
    });
  });

  it("fills in a bevel's width and light, and draws none for false", () => {
    expect(
      layOutColorIndicator(["U"], box, { size: 100, bevel: { light: 90 } })
        ?.bevel,
    ).toEqual({ width: 16, light: 90 });
    expect(
      layOutColorIndicator(["U"], box, { bevel: false }),
    ).not.toHaveProperty("bevel");
  });

  it("outlines the dot like an outlined type box's text, without ring or bevel", () => {
    const outlined = { ...box, outlineColor: "black", outlineWidth: 44 };
    const placed = layOutColorIndicator(["U"], outlined);
    expect(placed?.outline).toEqual({ color: "black", width: 44 });
    expect(placed?.ringWidth).toBe(0);
    expect(placed?.dividerWidth).toBe(0);
    expect(placed).not.toHaveProperty("bevel");

    const asked = layOutColorIndicator(["U"], outlined, {
      ringWidth: 5,
      bevel: {},
    });
    expect(asked?.ringWidth).toBe(5);
    expect(asked?.bevel).toBeDefined();
  });

  it("keeps the ring within the dot", () => {
    expect(
      layOutColorIndicator(["U"], box, { size: 20, ringWidth: 50 })?.ringWidth,
    ).toBe(10);
  });
});

describe("indicatorBevelShade", () => {
  it("lights the side toward the light and shades the side away", () => {
    // M15's art: white 0.74 at the lower left, black 0.63 at the upper right.
    expect(indicatorBevelShade(135, 135, 0.3)).toBeCloseTo(0.74, 1);
    expect(indicatorBevelShade(315, 135, 0.3)).toBeCloseTo(-0.6, 1);
    // Halfway round, a little past the quarter, it turns from light to dark.
    expect(indicatorBevelShade(135 + 70, 135, 0.3)).toBeGreaterThan(0);
    expect(indicatorBevelShade(135 + 80, 135, 0.3)).toBeLessThan(0);
  });

  it("is even across the band and fades out at its outer edge", () => {
    const inner = indicatorBevelShade(90, 90, 0);
    expect(indicatorBevelShade(90, 90, 0.7)).toBe(inner);
    expect(indicatorBevelShade(90, 90, 0.9)).toBeLessThan(inner);
    expect(indicatorBevelShade(90, 90, 0.9)).toBeGreaterThan(0);
    expect(indicatorBevelShade(90, 90, 1.01)).toBe(0);
    expect(indicatorBevelShade(90, 90, -0.01)).toBe(0);
  });
});

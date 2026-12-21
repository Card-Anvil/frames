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

  it("defaults to a printed card's dot, ring, place, gap and bevel", () => {
    const placed = layOutColorIndicator(["G"], { ...box, fontSize: 100 });
    expect(placed).toMatchObject({
      radius: 51,
      ringColor: DEFAULT_INDICATOR_RING_COLOR,
      bevel: { width: 102 * 0.25, light: 90 },
      wedges: [{ color: DEFAULT_INDICATOR_COLORS.G, start: 0, sweep: 360 }],
    });
    expect(placed?.x).toBeCloseTo(370 - 102 * 0.136 + 51);
    expect(placed?.y).toBeCloseTo(2245 + 72 - 102 * 0.028);
    expect(placed?.ringWidth).toBeCloseTo(102 / 12);
    expect(placed?.dividerWidth).toBeCloseTo((102 / 12) * 0.48);
    expect(placed?.textOffset).toBeCloseTo(-102 * 0.136 + 102 + 102 * 0.45);
  });

  it("matches a printed 2015-frame card in M15's type bar", () => {
    // Scryfall's scans of Kefka, Ruler of Ruin and Cecil, Redeemed Paladin,
    // on the sheet: a dot 108 px across, with a ring 9 to 12 px wide, whose center
    // is 31 px right of the "L" the front's type line starts with, and the
    // type line 142 px on. M15 sets that "L" 8 px into its type box.
    const placed = layOutColorIndicator(["G"], { ...box, fontSize: 106 });
    expect(placed?.radius).toBe(54);
    expect(placed?.ringWidth).toBeCloseTo(9);
    expect(placed && placed.x - box.x).toBeCloseTo(8 + 31, 0);
    expect(placed?.textOffset).toBeCloseTo(142, 0);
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
    const middles = placed?.wedges.map(({ start, sweep }) => start + sweep / 2);
    expect(middles?.[0]).toBe(270);
    expect(placed?.wedges.every(({ sweep }) => sweep === 72)).toBe(true);
  });

  it("takes the layout's size, place, gap, ring and colors", () => {
    const placed = layOutColorIndicator(["U"], box, {
      size: 100,
      x: 10,
      y: -6,
      gap: 30,
      ringColor: "#222222",
      ringWidth: 5,
      bevel: { width: 12.5, light: 90 },
      colors: { U: "#123456" },
    });
    expect(placed).toEqual({
      x: 370 + 10 + 50,
      y: 2245 + 72 - 6,
      radius: 50,
      ringWidth: 5,
      ringColor: "#222222",
      dividerWidth: 2.4,
      bevel: { width: 12.5, light: 90 },
      wedges: [{ color: "#123456", start: 0, sweep: 360 }],
      textOffset: 10 + 100 + 30,
    });
  });

  it("fills in a bevel's width and light, and draws none for false", () => {
    expect(
      layOutColorIndicator(["U"], box, { size: 100, bevel: { light: 90 } })
        ?.bevel,
    ).toEqual({ width: 25, light: 90 });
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
    // Sized and set like one of the line's letters, the outline around it.
    expect(placed?.radius).toBe(51);
    expect(placed?.x).toBe(370 + 51);
    expect(placed?.y).toBe(2245 + 72);
    // Past the dot and both outlines' halves, then a gap clear of them.
    expect(placed?.textOffset).toBeCloseTo(102 + 44 + 102 * 0.2);
    expect(
      layOutColorIndicator(["U"], outlined, { size: 100, gap: 10 })?.textOffset,
    ).toBe(100 + 44 + 10);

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
  it("lights the side toward the light and shades the whole side away", () => {
    // Fitted to printed cards: white 0.81 just off the ring below, and black
    // 0.88 over all the top, from 125° round from the light.
    expect(indicatorBevelShade(90, 90, 0.15)).toBeCloseTo(0.81, 2);
    expect(indicatorBevelShade(270, 90, 0.15)).toBeCloseTo(-0.88, 2);
    expect(indicatorBevelShade(90 + 125, 90, 0.15)).toBeCloseTo(-0.88, 2);
    expect(indicatorBevelShade(90 - 125, 90, 0.15)).toBeCloseTo(-0.88, 2);
    expect(indicatorBevelShade(90 + 60, 90, 0.15)).toBeCloseTo(
      0.81 * 0.5 ** 1.4,
      2,
    );
  });

  it("shades the sides only a little", () => {
    const side = indicatorBevelShade(0, 90, 0.15);
    expect(side).toBeLessThan(0);
    expect(side).toBeGreaterThan(-0.3);
    expect(indicatorBevelShade(90 + 80, 90, 0.15)).toBeGreaterThan(0);
  });

  it("brightens the highlight just off the ring, then fades it out", () => {
    expect(indicatorBevelShade(90, 90, 0)).toBeCloseTo(0.3, 5);
    expect(indicatorBevelShade(90, 90, 0.5)).toBeLessThan(0.81);
    expect(indicatorBevelShade(90, 90, 0.5)).toBeGreaterThan(0.4);
    expect(indicatorBevelShade(90, 90, 1)).toBeCloseTo(0, 5);
    expect(indicatorBevelShade(90, 90, 1.01)).toBe(0);
    expect(indicatorBevelShade(90, 90, -0.01)).toBe(0);
  });

  it("darkens the shadow most by the ring, and none at the band's edge", () => {
    expect(indicatorBevelShade(270, 90, 0)).toBeCloseTo(-0.8, 5);
    expect(indicatorBevelShade(270, 90, 0.48)).toBeCloseTo(-0.48, 5);
    expect(indicatorBevelShade(270, 90, 0.93)).toBeCloseTo(0, 5);
    expect(indicatorBevelShade(270, 90, 0.97)).toBeCloseTo(0, 5);
  });
});

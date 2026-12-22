import { describe, expect, it } from "vitest";

import { type Polygon, fillPolygons } from "./raster.ts";

/** Each pixel's coverage on a `width × height` raster. */
function cover(polygons: Polygon[], width: number, height: number) {
  const out = new Float64Array(width * height);
  fillPolygons(polygons, width, height, (y, x0, x1, coverage) => {
    for (let x = x0; x < x1; x++) {
      out[y * width + x] = (out[y * width + x] ?? 0) + coverage;
    }
  });
  return { at: (x: number, y: number) => out[y * width + x] ?? 0, out };
}

const square = (
  x: number,
  y: number,
  size: number,
  clockwise = true,
): Polygon =>
  clockwise
    ? [x, y, x + size, y, x + size, y + size, x, y + size]
    : [x, y, x, y + size, x + size, y + size, x + size, y];

describe("fillPolygons", () => {
  it("covers a pixel-aligned square exactly", () => {
    const { at } = cover([square(1, 1, 2)], 4, 4);
    expect(at(1, 1)).toBeCloseTo(1);
    expect(at(2, 2)).toBeCloseTo(1);
    expect(at(0, 0)).toBe(0);
    expect(at(3, 1)).toBe(0);
  });

  it("shades an edge by how much of a pixel it covers", () => {
    const { at } = cover([[0.5, 0, 2, 0, 2, 2, 0.5, 2]], 3, 2);
    expect(at(0, 0)).toBeCloseTo(0.5);
    expect(at(1, 1)).toBeCloseTo(1);
  });

  it("covers as much in all as a slanted shape's area", () => {
    const triangle: Polygon = [1.3, 0.7, 17.9, 4.2, 6.1, 15.6];
    const area =
      Math.abs((17.9 - 1.3) * (15.6 - 0.7) - (6.1 - 1.3) * (4.2 - 0.7)) / 2;
    const { out } = cover([triangle], 20, 20);
    expect(out.reduce((sum, value) => sum + value, 0)).toBeCloseTo(area, 1);
  });

  it("fills by the nonzero rule", () => {
    // Two squares wound the same way overlap once; wound against, one cuts a hole.
    const same = cover([square(0, 0, 4), square(2, 2, 4)], 6, 6);
    expect(same.at(3, 3)).toBeCloseTo(1);
    const hole = cover([square(0, 0, 6), square(2, 2, 2, false)], 6, 6);
    expect(hole.at(3, 3)).toBe(0);
    expect(hole.at(1, 1)).toBeCloseTo(1);
  });

  it("clips what falls off the raster", () => {
    const { at } = cover([square(-5, -5, 7)], 4, 4);
    expect(at(0, 0)).toBeCloseTo(1);
    expect(at(1, 1)).toBeCloseTo(1);
    expect(at(2, 2)).toBe(0);
  });
});

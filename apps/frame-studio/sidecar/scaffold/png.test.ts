import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { Raster, encodePng } from "./png.ts";

/** The header and pixels of a PNG `encodePng` made: one IDAT, unfiltered rows. */
function decode(png: Buffer) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const idat = png.indexOf("IDAT");
  const length = png.readUInt32BE(idat - 4);
  const raw = inflateSync(png.subarray(idat + 4, idat + 4 + length));
  const pixel = (x: number, y: number) => [
    ...raw.subarray(y * (width * 4 + 1) + 1 + x * 4).subarray(0, 4),
  ];
  return { width, height, colorType: png[25], pixel };
}

describe("Raster", () => {
  it("fills, punches and encodes RGBA", () => {
    const raster = new Raster(8, 6)
      .fill({ x: 0, y: 0, width: 8, height: 6 }, [255, 0, 0, 255])
      .fill({ x: 2, y: 2, width: 3, height: 2 }, [0, 0, 0, 0]);
    const image = decode(raster.png());
    expect(image).toMatchObject({ width: 8, height: 6, colorType: 6 });
    expect(image.pixel(0, 0)).toEqual([255, 0, 0, 255]);
    expect(image.pixel(3, 3)).toEqual([0, 0, 0, 0]);
    expect(image.pixel(5, 3)).toEqual([255, 0, 0, 255]);
  });

  it("clips what falls off its edges", () => {
    const raster = new Raster(4, 4).fill(
      { x: -10, y: 2, width: 100, height: 100 },
      [1, 2, 3, 4],
    );
    const image = decode(raster.png());
    expect(image.pixel(0, 1)).toEqual([0, 0, 0, 0]);
    expect(image.pixel(3, 3)).toEqual([1, 2, 3, 4]);
  });

  it("fills an ellipse inside its box", () => {
    const image = decode(
      new Raster(10, 10)
        .fillEllipse({ x: 0, y: 0, width: 10, height: 10 }, [9, 9, 9, 255])
        .png(),
    );
    expect(image.pixel(5, 5)).toEqual([9, 9, 9, 255]);
    expect(image.pixel(0, 0)).toEqual([0, 0, 0, 0]);
  });
});

it("refuses pixels that don't match the size", () => {
  expect(() => encodePng(2, 2, new Uint8Array(3))).toThrow(/not a 2×2/);
});

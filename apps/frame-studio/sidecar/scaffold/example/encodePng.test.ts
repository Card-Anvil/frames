import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { Canvas } from "./canvas.ts";
import { encodePng } from "./encodePng.ts";

/** A PNG's pixels as straight RGBA: palette, grey and alpha, or RGBA, any filter. */
function decode(png: Buffer) {
  expect(png.subarray(0, 8)).toEqual(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  let offset = 8;
  const chunks = new Map<string, Buffer[]>();
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("latin1", offset + 4, offset + 8);
    chunks.set(type, [
      ...(chunks.get(type) ?? []),
      png.subarray(offset + 8, offset + 8 + length),
    ]);
    offset += length + 12;
  }
  const header = chunks.get("IHDR")?.[0] ?? Buffer.alloc(13);
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const depth = header[8] ?? 8;
  const colorType = header[9] ?? 6;
  const channels = { 3: 1, 4: 2, 6: 4 }[colorType] ?? 4;
  const bitsPerPixel = channels * depth;
  const stride = Math.ceil((width * bitsPerPixel) / 8);
  const bpp = Math.max(1, bitsPerPixel / 8);
  const raw = inflateSync(Buffer.concat(chunks.get("IDAT") ?? []));
  const rows: Uint8Array[] = [];
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] ?? 0;
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const up = rows[y - 1] ?? new Uint8Array(stride);
    const row = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? (row[i - bpp] ?? 0) : 0;
      const b = up[i] ?? 0;
      const c = i >= bpp ? (up[i - bpp] ?? 0) : 0;
      const p = a + b - c;
      const paeth =
        Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
          ? a
          : Math.abs(p - b) <= Math.abs(p - c)
            ? b
            : c;
      const predictor = [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
      row[i] = ((line[i] ?? 0) + predictor) & 255;
    }
    rows.push(row);
  }
  const palette = chunks.get("PLTE")?.[0];
  const alpha = chunks.get("tRNS")?.[0];
  const pixel = (x: number, y: number): number[] => {
    const row = rows[y] ?? new Uint8Array();
    if (colorType === 3) {
      const bit = x * depth;
      const index =
        ((row[bit >> 3] ?? 0) >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
      return [
        palette?.[index * 3] ?? 0,
        palette?.[index * 3 + 1] ?? 0,
        palette?.[index * 3 + 2] ?? 0,
        alpha?.[index] ?? 255,
      ];
    }
    if (colorType === 4) {
      const grey = row[x * 2] ?? 0;
      return [grey, grey, grey, row[x * 2 + 1] ?? 0];
    }
    return [...row.subarray(x * 4, x * 4 + 4)];
  };
  return { width, height, depth, colorType, pixel };
}

describe("encodePng", () => {
  it("packs a few flat colours as a palette, the fewest bits that hold them", async () => {
    const canvas = new Canvas(10, 4);
    const ctx = canvas.getContext();
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 5, 4);
    ctx.fillStyle = "rgba(0, 0, 255, 0.5)";
    ctx.fillRect(5, 0, 3, 4);
    const image = decode(await encodePng(canvas));
    expect(image).toMatchObject({
      width: 10,
      height: 4,
      colorType: 3,
      depth: 2,
    });
    expect(image.pixel(0, 3)).toEqual([255, 0, 0, 255]);
    expect(image.pixel(6, 1)).toEqual([0, 0, 255, 128]);
    expect(image.pixel(9, 0)).toEqual([0, 0, 0, 0]);
  });

  it("keeps every colour of an exact image", async () => {
    const canvas = new Canvas(32, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 32; x++) {
        const v = y * 32 + x;
        canvas.words[y * 32 + x] =
          ((255 << 24) | ((v & 255) << 16) | ((v >> 1) << 8) | (v >> 2)) >>> 0;
      }
    }
    const image = decode(await encodePng(canvas, { exact: true }));
    expect(image.colorType).toBe(6);
    const straight = canvas.rgba();
    for (const [x, y] of [
      [0, 0],
      [31, 15],
      [17, 9],
    ] as const) {
      const i = (y * 32 + x) * 4;
      expect(image.pixel(x, y)).toEqual([...straight.subarray(i, i + 4)]);
    }
  });

  it("writes grey and alpha for a grey image of many shades, such as a fading mask", async () => {
    // White fading out, then black to white: more shades than a palette holds.
    const canvas = new Canvas(256, 2);
    for (let v = 0; v < 256; v++) {
      canvas.words[v] = ((v << 24) | (v << 16) | (v << 8) | v) >>> 0;
      canvas.words[256 + v] = ((255 << 24) | (v << 16) | (v << 8) | v) >>> 0;
    }
    const image = decode(await encodePng(canvas, { exact: true }));
    expect(image.colorType).toBe(4);
    expect(image.pixel(255, 0)).toEqual([255, 255, 255, 255]);
    expect(image.pixel(128, 0)).toEqual([255, 255, 255, 128]);
    expect(image.pixel(0, 0)).toEqual([0, 0, 0, 0]);
    expect(image.pixel(40, 1)).toEqual([40, 40, 40, 255]);
  });
});

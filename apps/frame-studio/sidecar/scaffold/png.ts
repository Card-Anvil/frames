/**
 * Just enough raster drawing to make placeholder frame art: rectangles and ellipses on an RGBA
 * buffer, encoded as PNG with Node's own zlib. The art it makes is flat colour, so it compresses
 * to a few kilobytes however large the sheet.
 */
import { crc32, deflateSync } from "node:zlib";

/** Red, green, blue and alpha, each 0–255. */
export type Rgba = readonly [number, number, number, number];

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const TRANSPARENT: Rgba = [0, 0, 0, 0];

export class Raster {
  readonly data: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8Array(width * height * 4);
  }

  /** `rect`, cut to the raster, in whole pixels; null when nothing of it is on the raster. */
  private clip(rect: Rect): Rect | null {
    const x0 = Math.max(0, Math.round(rect.x));
    const y0 = Math.max(0, Math.round(rect.y));
    const x1 = Math.min(this.width, Math.round(rect.x + rect.width));
    const y1 = Math.min(this.height, Math.round(rect.y + rect.height));
    return x1 > x0 && y1 > y0
      ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
      : null;
  }

  /** Sets every pixel of `rect` to `color`, alpha included: a transparent colour punches a hole. */
  fill(rect: Rect, color: Rgba): this {
    const area = this.clip(rect);
    if (area === null) {
      return this;
    }
    const row = new Uint8Array(area.width * 4);
    for (let i = 0; i < row.length; i += 4) {
      row.set(color, i);
    }
    for (let y = area.y; y < area.y + area.height; y++) {
      this.data.set(row, (y * this.width + area.x) * 4);
    }
    return this;
  }

  /** The ellipse inside `rect`. */
  fillEllipse(rect: Rect, color: Rgba): this {
    const area = this.clip(rect);
    if (area === null) {
      return this;
    }
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const rx = rect.width / 2;
    const ry = rect.height / 2;
    for (let y = area.y; y < area.y + area.height; y++) {
      const dy = (y + 0.5 - cy) / ry;
      const half = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
      const x0 = Math.max(area.x, Math.round(cx - half));
      const x1 = Math.min(area.x + area.width, Math.round(cx + half));
      for (let x = x0; x < x1; x++) {
        this.data.set(color, (y * this.width + x) * 4);
      }
    }
    return this;
  }

  png(): Buffer {
    return encodePng(this.width, this.height, this.data);
  }
}

function chunk(type: string, body: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, crc]);
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** An 8-bit RGBA PNG of `rgba`, `width × height` pixels, row by row. */
export function encodePng(
  width: number,
  height: number,
  rgba: Uint8Array,
): Buffer {
  if (rgba.length !== width * height * 4) {
    throw new Error(
      `${String(rgba.length)} bytes is not a ${String(width)}×${String(height)} RGBA image`,
    );
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per channel
  header[9] = 6; // RGBA
  // Compression, filter and interlace methods: the only ones there are, and none.
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    // Each row starts with its filter: 0, none.
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array()),
  ]);
}

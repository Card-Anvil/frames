/**
 * PNG encoding for the example's art, small enough that a few hundred full sheets don't weigh on
 * a repository: a palette when an image has few enough colours, grey and alpha for a mask that
 * fades, and each row filtered whichever way compresses it best. The art is flat shapes, so it
 * mostly takes a palette of a handful of colours and rows that repeat the one above.
 *
 * Deflating runs on Node's thread pool, so several images compress while the next is drawn.
 */
import { promisify } from "node:util";
import { crc32, deflate } from "node:zlib";

const deflateAsync = promisify(deflate);

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** Each row filtered by whichever of PNG's five filters leaves the smallest sum. */
function filterRows(
  raw: Uint8Array,
  rowBytes: number,
  height: number,
  bpp: number,
): Buffer {
  const out = Buffer.alloc((rowBytes + 1) * height);
  const zero = new Uint8Array(rowBytes);
  const candidate = new Uint8Array(rowBytes);
  const best = new Uint8Array(rowBytes);
  for (let y = 0; y < height; y++) {
    const row = raw.subarray(y * rowBytes, (y + 1) * rowBytes);
    const prev = y > 0 ? raw.subarray((y - 1) * rowBytes, y * rowBytes) : zero;
    const at = y * (rowBytes + 1);
    // A row like the one above filters to nothing by "up", which no filter beats.
    if (y > 0 && Buffer.compare(row, prev) === 0) {
      out[at] = 2;
      continue;
    }
    let bestFilter = 0;
    let bestScore = Infinity;
    for (let f = 0; f < 5; f++) {
      let score = 0;
      for (let i = 0; i < rowBytes; i++) {
        const a = i >= bpp ? (row[i - bpp] ?? 0) : 0;
        const b = prev[i] ?? 0;
        const c = i >= bpp ? (prev[i - bpp] ?? 0) : 0;
        let pred = 0;
        if (f === 1) {
          pred = a;
        } else if (f === 2) {
          pred = b;
        } else if (f === 3) {
          pred = (a + b) >> 1;
        } else if (f === 4) {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        }
        const v = ((row[i] ?? 0) - pred) & 255;
        candidate[i] = v;
        score += v < 128 ? v : 256 - v;
        if (score >= bestScore) {
          break;
        }
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = f;
        best.set(candidate);
      }
    }
    out[at] = bestFilter;
    out.set(best, at + 1);
  }
  return out;
}

/**
 * A pixel's colour as one number: its premultiplied word as the canvas holds it, read as red,
 * green, blue and alpha from the low byte up, every fully clear pixel the same, 0.
 */
const keyOf = (word: number) => (word >>> 24 === 0 ? 0 : word >>> 0);

/** A key's straight (not premultiplied) red, green, blue and alpha. */
function channels(key: number): readonly [number, number, number, number] {
  const a = key >>> 24;
  if (a === 0) {
    return [0, 0, 0, 0];
  }
  const straight = (c: number) =>
    a === 255 ? c : Math.min(255, Math.round((c * 255) / a));
  return [
    straight(key & 255),
    straight((key >>> 8) & 255),
    straight((key >>> 16) & 255),
    a,
  ];
}

/**
 * The colours to keep: the fewest of 2, 4, 16 or 256 that hold all but a thousandth of the
 * pixels exactly. The rest, the in-between shades along anti-aliased edges, take the nearest
 * colour kept, which at 1200 DPI does not show.
 */
function choosePalette(
  counts: ReadonlyMap<number, number>,
  pixels: number,
): { depth: number; keys: number[] } {
  const sorted = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0] - b[0],
  );
  for (const depth of [1, 2, 4, 8]) {
    const size = 2 ** depth;
    const kept = sorted.slice(0, size);
    const covered = kept.reduce((sum, [, n]) => sum + n, 0);
    if (sorted.length <= size || covered >= pixels * 0.999 || depth === 8) {
      return { depth, keys: kept.map(([key]) => key) };
    }
  }
  throw new Error("unreachable");
}

function nearest(key: number, keys: readonly number[]): number {
  const [r, g, b, a] = channels(key);
  let best = 0;
  let bestDistance = Infinity;
  keys.forEach((candidate, index) => {
    const [cr, cg, cb, ca] = channels(candidate);
    const distance =
      (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2 + 2 * (a - ca) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}

async function png(
  ihdr: Buffer,
  chunks: readonly Buffer[],
  filtered: Buffer,
): Promise<Buffer> {
  const idat = await deflateAsync(filtered, { level: 9, memLevel: 9 });
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    ...chunks,
    chunk("IDAT", idat),
    chunk("IEND", new Uint8Array()),
  ]);
}

/** A raster to encode: a word a pixel, premultiplied RGBA from the low byte up, as `Canvas` holds it. */
export interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly words: Uint32Array;
}

/**
 * A PNG of `image`. `exact` keeps every colour, for an image whose in-between shades are the
 * point, such as a mask that fades.
 */
export function encodePng(
  image: Pixels,
  { exact = false }: { exact?: boolean } = {},
): Promise<Buffer> {
  const { width, height, words } = image;
  const pixels = width * height;
  // Flat art repeats a row far more often than not, and a row that repeats the one above is
  // counted and packed by copying what that row came to. Bytes compare natively; words in JS.
  const bytes = Buffer.from(words.buffer, words.byteOffset, words.byteLength);
  const stride = width * 4;
  const repeats = new Uint8Array(height);
  for (let y = 1; y < height; y++) {
    repeats[y] = Number(
      bytes.compare(
        bytes,
        (y - 1) * stride,
        y * stride,
        y * stride,
        (y + 1) * stride,
      ) === 0,
    );
  }

  // Counted a run at a time: flat art changes colour rarely along a row.
  const counts = new Map<number, number>();
  const add = (key: number, n: number) =>
    counts.set(key, (counts.get(key) ?? 0) + n);
  let rowRuns: number[] = [];
  for (let y = 0; y < height; y++) {
    if (repeats[y] === 0) {
      rowRuns = [];
      const row = y * width;
      let runKey = keyOf(words[row] ?? 0);
      let runLength = 0;
      for (let x = 0; x < width; x++) {
        const key = keyOf(words[row + x] ?? 0);
        if (key === runKey) {
          runLength++;
        } else {
          rowRuns.push(runKey, runLength);
          runKey = key;
          runLength = 1;
        }
      }
      rowRuns.push(runKey, runLength);
    }
    for (let i = 0; i < rowRuns.length; i += 2) {
      add(rowRuns[i] ?? 0, rowRuns[i + 1] ?? 0);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);

  if (!exact || counts.size <= 256) {
    const { depth, keys } = choosePalette(counts, pixels);
    const index = new Map<number, number>();
    for (const key of counts.keys()) {
      const at = keys.indexOf(key);
      index.set(key, at >= 0 ? at : nearest(key, keys));
    }
    ihdr[8] = depth;
    ihdr[9] = 3;
    const plte = Buffer.alloc(keys.length * 3);
    const trns = Buffer.alloc(keys.length);
    keys.forEach((key, i) => {
      const [r, g, b, a] = channels(key);
      plte[i * 3] = r;
      plte[i * 3 + 1] = g;
      plte[i * 3 + 2] = b;
      trns[i] = a;
    });
    const perByte = 8 / depth;
    const rowBytes = Math.ceil(width / perByte);
    const raw = new Uint8Array(rowBytes * height);
    let lastKey = -1;
    let lastValue = 0;
    for (let y = 0; y < height; y++) {
      const row = y * width;
      const out = y * rowBytes;
      if (repeats[y] === 1) {
        raw.copyWithin(out, out - rowBytes, out);
        continue;
      }
      for (let x = 0; x < width; x++) {
        const key = keyOf(words[row + x] ?? 0);
        if (key !== lastKey) {
          lastKey = key;
          lastValue = index.get(key) ?? 0;
        }
        if (depth === 8) {
          raw[out + x] = lastValue;
        } else if (lastValue !== 0) {
          const byte = out + Math.floor(x / perByte);
          raw[byte] =
            (raw[byte] ?? 0) | (lastValue << (8 - depth * ((x % perByte) + 1)));
        }
      }
    }
    return png(
      ihdr,
      [chunk("PLTE", plte), chunk("tRNS", trns)],
      filterRows(raw, rowBytes, height, 1),
    );
  }

  // Too many colours for a palette: straight RGBA, or grey and alpha when that is all it is.
  const rgba = new Uint8Array(pixels * 4);
  let grey = true;
  for (let i = 0; i < pixels; i++) {
    const [r, g, b, a] = channels(keyOf(words[i] ?? 0));
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = a;
    grey &&= a === 0 || (r === g && g === b);
  }
  ihdr[8] = 8;
  let raw: Uint8Array;
  let bpp: number;
  if (grey) {
    ihdr[9] = 4;
    raw = new Uint8Array(pixels * 2);
    for (let i = 0; i < pixels; i++) {
      raw[i * 2] = rgba[i * 4] ?? 0;
      raw[i * 2 + 1] = rgba[i * 4 + 3] ?? 0;
    }
    bpp = 2;
  } else {
    ihdr[9] = 6;
    raw = rgba;
    bpp = 4;
  }
  return png(ihdr, [], filterRows(raw, width * bpp, height, bpp));
}

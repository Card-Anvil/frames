/**
 * Raw RGBA in and out of PNG files, for the PSD asset build. Photoshop's
 * renders are full-canvas — about 58 MB each decoded at 3264 × 4440 — so the
 * reader keeps only the last few.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { PNG } from "pngjs";

import { PackagingError } from "../errors.js";

/** Decoded pixels, four bytes (RGBA) a pixel, row after row. */
export interface Image {
  width: number;
  height: number;
  data: Buffer;
}

export async function readPng(file: string): Promise<Image> {
  let bytes: Buffer;
  try {
    bytes = await readFile(file);
  } catch {
    throw new PackagingError(
      `Missing render ${file}. Export it with \`frame-kit psd export\` first.`,
    );
  }
  // pngjs always decodes to 8-bit RGBA, adding opaque alpha where the file
  // has none.
  const png = PNG.sync.read(bytes);
  return { width: png.width, height: png.height, data: png.data };
}

/** Encode RGBA pixels as a PNG; returns its size in bytes. */
export async function writePng(file: string, image: Image): Promise<number> {
  const png = new PNG({ width: image.width, height: image.height });
  image.data.copy(png.data, 0, 0, image.width * image.height * 4);
  const bytes = PNG.sync.write(png, {
    colorType: 6,
    deflateLevel: 9,
    // -1: pick the best filter per row, as adaptive filtering does.
    filterType: -1,
  });
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
  return bytes.length;
}

/**
 * Reads renders by name from a folder, checks each is the canvas size, and
 * keeps the most recent few decoded.
 */
export class RenderCache {
  readonly #dir: string;
  readonly #width: number;
  readonly #height: number;
  readonly #keep: number;
  readonly #cache = new Map<string, Buffer>();

  constructor(dir: string, width: number, height: number, keep = 7) {
    this.#dir = dir;
    this.#width = width;
    this.#height = height;
    this.#keep = keep;
  }

  async get(name: string): Promise<Buffer> {
    const hit = this.#cache.get(name);
    if (hit) {
      return hit;
    }
    const image = await readPng(path.join(this.#dir, `${name}.png`));
    if (image.width !== this.#width || image.height !== this.#height) {
      throw new PackagingError(
        `${name} is ${String(image.width)}x${String(image.height)}, not ` +
          `${String(this.#width)}x${String(this.#height)}. Renders must be ` +
          "the full canvas; set post.canvas if yours is another size.",
      );
    }
    if (this.#cache.size >= this.#keep) {
      const oldest = this.#cache.keys().next().value;
      if (oldest !== undefined) {
        this.#cache.delete(oldest);
      }
    }
    this.#cache.set(name, image.data);
    return image.data;
  }
}

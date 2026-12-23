/**
 * The second half of `frame-kit psd`: turn Photoshop's full-canvas renders into
 * frame assets, per the recipe's `post`.
 *
 * - **sheets** copy a render whole, after checking the art window is clear.
 * - **crops** cut renders to the alpha bounds their whole group shares, so
 *   every colour of a piece has one placement.
 * - **crowns** keep only the pixels one render adds over another, in any colour
 *   of the group, cut the same way: decoration that sits under other layers in
 *   the PSD.
 * - **masks** are alpha arithmetic over renders and earlier masks.
 * - **rightHalf** solves frame-kit's two-colour blend mask from the PSD's own
 *   two-colour layers, and reports how well it rebuilds them.
 * - **boxes** draft starting coordinates and type sizes from layers.json.
 *
 * Reads `<work>/raw/`, writes assets under `<root>/<post.frameDir>`, and
 * writes `<work>/report.json` and `<work>/boxes.draft.ts`.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { PackagingError } from "../errors.js";
import { RenderCache, writePng } from "./png.js";
import { type PsdRecipe, type RightHalfSpec, expand } from "./recipe.js";

/** The sheet a Proxyshop template is drawn on: 1200 DPI, bleed included. */
export const DEFAULT_CANVAS: readonly [number, number] = [3264, 4440];

export interface Placement {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PsdAssetReport {
  failures: string[];
  warnings: string[];
  /** Where each crop group's shared box sits on the sheet. */
  placements: Record<string, Placement>;
  /** The blend profile's 10/50/90% columns, and an RMS per pair (0–255). */
  rightHalf: Record<string, unknown>;
  masks: Record<string, { coverage?: number; differs?: number }>;
  /** Bytes written per asset, by path under frameDir. */
  sizes: Record<string, number>;
  totalBytes: number;
}

export interface Logger {
  info(line: string): void;
  warn(line: string): void;
  error(line: string): void;
}

export interface PsdAssetOptions {
  /** What `post.frameDir` is relative to. */
  root: string;
  /** The export's work folder, holding raw/ and layers.json. */
  work: string;
  /** False to run every check and write the reports, but no assets. */
  writeAssets?: boolean;
  log?: Logger;
}

const consoleLogger: Logger = {
  info: (line) => {
    console.log(line);
  },
  warn: (line) => {
    console.warn(line);
  },
  error: (line) => {
    console.error(line);
  },
};

/** [x0, y0, x1, y1), exclusive at the far edges. */
export type Box = [number, number, number, number];

// ---- pure helpers ----

/** The bounds of every pixel `keep` accepts, or null when none is. */
export function bboxOf(
  width: number,
  height: number,
  keep: (pixel: number) => boolean,
): Box | null {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      if (keep(j * width + i)) {
        x0 = Math.min(x0, i);
        x1 = Math.max(x1, i);
        y0 = Math.min(y0, j);
        y1 = Math.max(y1, j);
      }
    }
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}

export function unionBox(a: Box | null, b: Box | null): Box | null {
  if (!a) {
    return b;
  }
  if (!b) {
    return a;
  }
  return [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[2], b[2]),
    Math.max(a[3], b[3]),
  ];
}

/** The RGBA pixels of `data` (a canvas `width` wide) inside `box`. */
export function cut(
  data: Buffer,
  width: number,
  [x0, y0, x1, y1]: Box,
): { data: Buffer; width: number; height: number } {
  const w = x1 - x0;
  const h = y1 - y0;
  const out = Buffer.alloc(w * h * 4);
  for (let j = 0; j < h; j++) {
    data.copy(
      out,
      j * w * 4,
      ((y0 + j) * width + x0) * 4,
      ((y0 + j) * width + x1) * 4,
    );
  }
  return { data: out, width: w, height: h };
}

export function median(values: readonly number[]): number {
  if (values.length === 0) {
    return NaN;
  }
  const s = Float64Array.from(values).sort();
  const h = s.length >> 1;
  return s.length % 2 ? (s[h] ?? NaN) : ((s[h - 1] ?? NaN) + (s[h] ?? NaN)) / 2;
}

/**
 * Columns with no value interpolated from their neighbours. Before the first
 * known column the blend is all `a` (0), after the last all `b` (1).
 * Returns null when no column is known.
 */
export function fillGaps(profile: readonly number[]): number[] | null {
  const out = profile.slice();
  const known: number[] = [];
  out.forEach((v, i) => {
    if (!Number.isNaN(v)) {
      known.push(i);
    }
  });
  if (known.length === 0) {
    return null;
  }
  let k = 0; // index into `known` of the first known column after i
  for (let i = 0; i < out.length; i++) {
    while (k < known.length && (known[k] ?? Infinity) <= i) {
      k++;
    }
    if (!Number.isNaN(out[i])) {
      continue;
    }
    const left = known[k - 1];
    const right = known[k];
    if (left === undefined) {
      out[i] = 0;
    } else if (right === undefined) {
      out[i] = 1;
    } else {
      const l = out[left] ?? 0;
      const r = out[right] ?? 0;
      out[i] = l + ((r - l) * (i - left)) / (right - left);
    }
  }
  return out;
}

/** A moving average over 2·radius + 1 columns, narrowing at the edges. */
export function smooth(profile: readonly number[], radius: number): number[] {
  return profile.map((_, i) => {
    let s = 0;
    let n = 0;
    const end = Math.min(profile.length - 1, i + radius);
    for (let k = Math.max(0, i - radius); k <= end; k++) {
      s += profile[k] ?? 0;
      n++;
    }
    return s / n;
  });
}

/** Grow a 0/1 mask by `r` pixels, four-connected. */
export function dilate(
  m: Float32Array,
  width: number,
  height: number,
  r: number,
): Float32Array {
  let cur = m;
  for (let k = 0; k < r; k++) {
    const next = Float32Array.from(cur);
    for (let j = 1; j < height - 1; j++) {
      for (let i = 1; i < width - 1; i++) {
        const p = j * width + i;
        if (
          cur[p] === 0 &&
          (cur[p - 1] || cur[p + 1] || cur[p - width] || cur[p + width])
        ) {
          next[p] = 1;
        }
      }
    }
    cur = next;
  }
  return cur;
}

/** Average over a (2r + 1)² square, clipped at the canvas edges. */
export function boxBlur(
  m: Float32Array,
  width: number,
  height: number,
  r: number,
): Float32Array {
  const out = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      let s = 0;
      let n = 0;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          const y = j + dj;
          const x = i + di;
          if (x >= 0 && x < width && y >= 0 && y < height) {
            s += m[y * width + x] ?? 0;
            n++;
          }
        }
      }
      out[j * width + i] = s / n;
    }
  }
  return out;
}

/** A mask as white pixels whose alpha is the mask. */
export function maskPixels(m: Float32Array): Buffer {
  const out = Buffer.alloc(m.length * 4);
  for (let p = 0; p < m.length; p++) {
    out[p * 4] = 255;
    out[p * 4 + 1] = 255;
    out[p * 4 + 2] = 255;
    out[p * 4 + 3] = Math.round(Math.min(1, Math.max(0, m[p] ?? 0)) * 255);
  }
  return out;
}

// ---- boxes.draft.ts ----

/** A node of layers.json, as `frame-kit psd export --dump` writes it. */
export interface LayerNode {
  name: string;
  bounds: Box;
  children?: LayerNode[];
  /** Photoshop's LayerKind, e.g. "LayerKind.SOLIDFILL"; absent on groups. */
  kind?: string;
  /** A solid-fill or shape layer's own colour, six hex digits. */
  fill?: string;
  /** Present when the layer has a layer mask or a vector mask. */
  mask?: { pixel: boolean; enabled: boolean; vector: boolean };
  text?: {
    font?: string;
    justification?: string;
    color?: string;
    sizePx?: number;
  };
}

/**
 * The layer a "/"-separated path names. Names may contain "/", so at each
 * level the longest run of segments naming a child wins.
 */
export function findLayer(
  layers: readonly LayerNode[],
  layerPath: string,
): LayerNode | null {
  const parts = layerPath.split("/");
  let nodes = layers;
  let hit: LayerNode | null = null;
  let i = 0;
  while (i < parts.length) {
    hit = null;
    for (let j = parts.length; j > i && !hit; j--) {
      const name = parts.slice(i, j).join("/");
      hit = nodes.find((n) => n.name === name) ?? null;
      if (hit) {
        i = j;
      }
    }
    if (!hit) {
      return null;
    }
    nodes = hit.children ?? [];
  }
  return hit;
}

/**
 * The source of boxes.draft.ts: one box per `post.boxes` entry, from its
 * layer's bounds, with the PSD's effective type size and colour for text.
 */
export function draftBoxesSource(
  layers: readonly LayerNode[],
  boxes: Record<string, { layer: string }>,
  placements: Record<string, Placement>,
  warn: (message: string) => void,
): string {
  const lines = [
    "// Drafted by `frame-kit psd assets` from layers.json. Starting values only:",
    "// curate them into the frame's boxes.ts, then tune in Frame Studio.",
    "// fontSize is the PSD's effective type size: px x 0.75 (frame-kit px = pt x 4/3).",
    "",
    "export const draft = {",
  ];
  for (const [key, spec] of Object.entries(boxes)) {
    const layer = findLayer(layers, spec.layer);
    if (!layer) {
      warn(`boxes.${key}: no layer ${spec.layer}`);
      continue;
    }
    const [x0, y0, x1, y1] = layer.bounds;
    const box: Record<string, number | string> = {
      x: x0,
      y: y0,
      width: x1 - x0,
      height: y1 - y0,
    };
    const t = layer.text;
    if (t?.sizePx) {
      box.fontSize = Math.round(t.sizePx * 0.75 * 10) / 10;
    }
    if (t?.color && t.color !== "000000") {
      box.color = "#" + t.color.toLowerCase();
    }
    const note = t
      ? ` // ${String(t.font)}, ${String(t.justification)}, ink bounds`
      : ` // ${spec.layer}`;
    lines.push(
      `  ${key}: ${JSON.stringify(box).replace(/"(\w+)":/g, "$1: ")},${note}`,
    );
  }
  for (const [name, at] of Object.entries(placements)) {
    lines.push(
      `  // ${name} placement: x ${String(at.x)}, y ${String(at.y)} (${String(at.width)}x${String(at.height)})`,
    );
  }
  lines.push("};", "");
  return lines.join("\n");
}

// ---- the build ----

/**
 * Why a frame rarely needs its own `rightHalf`: the one solved here is a plain
 * fade, as Card Anvil's shared one is, and an app older than contract 1.29
 * splits crowns, nyx inserts and nickname banners with the shared one whatever
 * the frame ships.
 */
export const SHIPPED_RIGHT_HALF =
  "this ships a rightHalf mask of the frame's own, a plain fade like Card " +
  "Anvil's shared rightHalf. Card Anvil older than contract 1.29 still splits " +
  "two-colour crowns and nickname banners with the shared one, so there the " +
  "frame and those would blend in different places. Leave it out unless the " +
  "shared fade is wrong for the art.";

/** Build every asset the recipe's `post` describes, and report on them. */
export async function buildPsdAssets(
  recipe: PsdRecipe,
  options: PsdAssetOptions,
): Promise<PsdAssetReport> {
  const post = recipe.post;
  if (!post) {
    throw new PackagingError(
      'The recipe has no "post" section, so there are no assets to build.',
    );
  }
  const log = options.log ?? consoleLogger;
  const writeAssets = options.writeAssets ?? true;
  const frameDir = path.resolve(options.root, post.frameDir);
  const [W, H] = post.canvas ?? DEFAULT_CANVAS;
  const N = W * H;
  const renders = new RenderCache(path.join(options.work, "raw"), W, H);
  const raw = (name: string) => renders.get(name);

  const report: PsdAssetReport = {
    failures: [],
    warnings: [],
    placements: {},
    rightHalf: {},
    masks: {},
    sizes: {},
    totalBytes: 0,
  };
  const fail = (message: string) => {
    report.failures.push(message);
    log.error(`FAIL ${message}`);
  };
  const warn = (message: string) => {
    report.warnings.push(message);
    log.warn(`warn ${message}`);
  };

  async function emit(
    rel: string,
    data: Buffer,
    width: number,
    height: number,
  ): Promise<void> {
    if (!writeAssets) {
      return;
    }
    report.sizes[rel] = await writePng(path.join(frameDir, rel), {
      width,
      height,
      data,
    });
  }

  // ---- sheets ----

  for (const entry of post.sheets ?? []) {
    for (const { from, to } of expand(recipe, entry, ["from", "to"])) {
      const data = await raw(from);
      const win = entry.artWindow === false ? undefined : post.artWindow;
      if (win) {
        const [x, y, w, h] = win;
        let max = 0;
        for (let j = y; j < y + h; j++) {
          for (let i = x; i < x + w; i++) {
            max = Math.max(max, data[(j * W + i) * 4 + 3] ?? 0);
          }
        }
        if (max > 0) {
          fail(`${from}: art window not clear (max alpha ${String(max)})`);
        }
      }
      await emit(to, data, W, H);
      log.info(`sheet ${from} -> ${to}`);
    }
  }

  // ---- crops and crowns: one shared box per group ----

  interface GroupItem {
    to: string;
    from?: string;
    data?: Buffer;
  }
  const groups = new Map<string, { box: Box | null; items: GroupItem[] }>();
  const addToGroup = (name: string, box: Box, item: GroupItem) => {
    const group = groups.get(name) ?? { box: null, items: [] };
    group.box = unionBox(group.box, box);
    group.items.push(item);
    groups.set(name, group);
  };

  for (const entry of post.crops ?? []) {
    for (const item of expand(recipe, entry, ["from", "to"])) {
      const data = await raw(item.from);
      const box = bboxOf(W, H, (p) => (data[p * 4 + 3] ?? 0) > 0);
      if (!box) {
        fail(`${item.from}: empty`);
        continue;
      }
      addToGroup(entry.group, box, { to: item.to, from: item.from });
    }
  }
  // Crowns take two passes. A crown pixel that happens to match the sheet under
  // it is no difference, so cutting each colour alone leaves holes, and the
  // first crown of a two-colour card shows through the second's. A pixel any
  // colour of the group adds is therefore kept in all of them.
  const shapes = new Map<string, Uint8Array>();
  const crowns: { group: string; from: string; to: string }[] = [];
  for (const entry of post.crowns ?? []) {
    for (const item of expand(recipe, entry, ["with", "without", "to"])) {
      const a = await raw(item.with);
      const b = await raw(item.without);
      const shape = shapes.get(entry.group) ?? new Uint8Array(N);
      let adds = false;
      for (let p = 0; p < N; p++) {
        const o = p * 4;
        if (
          Math.abs((a[o] ?? 0) - (b[o] ?? 0)) > 2 ||
          Math.abs((a[o + 1] ?? 0) - (b[o + 1] ?? 0)) > 2 ||
          Math.abs((a[o + 2] ?? 0) - (b[o + 2] ?? 0)) > 2 ||
          Math.abs((a[o + 3] ?? 0) - (b[o + 3] ?? 0)) > 2
        ) {
          shape[p] = 1;
          adds ||= (a[o + 3] ?? 0) > 0;
        }
      }
      if (!adds) {
        fail(`${item.with}: adds nothing over ${item.without}`);
        continue;
      }
      shapes.set(entry.group, shape);
      crowns.push({ group: entry.group, from: item.with, to: item.to });
    }
  }
  for (const { group, from, to } of crowns) {
    const shape = shapes.get(group);
    const a = await raw(from);
    const added = Buffer.alloc(N * 4);
    for (let p = 0; p < N; p++) {
      if (shape?.[p]) {
        a.copy(added, p * 4, p * 4, p * 4 + 4);
      }
    }
    const box = bboxOf(W, H, (p) => (added[p * 4 + 3] ?? 0) > 0);
    if (box) {
      addToGroup(group, box, { to, data: added });
    }
  }
  for (const [name, group] of groups) {
    const box = group.box;
    if (!box) {
      continue;
    }
    report.placements[name] = {
      x: box[0],
      y: box[1],
      width: box[2] - box[0],
      height: box[3] - box[1],
    };
    for (const item of group.items) {
      const data = item.data ?? (await raw(item.from ?? ""));
      const piece = cut(data, W, box);
      await emit(item.to, piece.data, piece.width, piece.height);
      log.info(
        `crop ${name} -> ${item.to} (${String(piece.width)}x${String(piece.height)} at ${String(box[0])},${String(box[1])})`,
      );
    }
  }

  // ---- masks ----

  const masks = new Map<string, Float32Array>();

  /** A mask by name, or else a render's alpha. */
  async function alphaOf(src: string): Promise<Float32Array> {
    const mask = masks.get(src);
    if (mask) {
      return mask;
    }
    const data = await raw(src);
    const a = new Float32Array(N);
    for (let p = 0; p < N; p++) {
      a[p] = (data[p * 4 + 3] ?? 0) / 255;
    }
    return a;
  }

  for (const [name, spec] of Object.entries(post.masks ?? {})) {
    const m = new Float32Array(N);
    for (const src of spec.union) {
      const a = await alphaOf(src);
      for (let p = 0; p < N; p++) {
        m[p] = Math.max(m[p] ?? 0, a[p] ?? 0);
      }
    }
    for (const src of spec.minus ?? []) {
      const a = await alphaOf(src);
      for (let p = 0; p < N; p++) {
        m[p] = (m[p] ?? 0) * (1 - (a[p] ?? 0));
      }
    }
    if (spec.rect) {
      const [x, y, w, h] = spec.rect;
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          if (i < x || i >= x + w || j < y || j >= y + h) {
            m[j * W + i] = 0;
          }
        }
      }
    }
    if (spec.invert) {
      for (let p = 0; p < N; p++) {
        m[p] = 1 - (m[p] ?? 0);
      }
    }
    masks.set(name, m);
    let covered = 0;
    for (let p = 0; p < N; p++) {
      covered += m[p] ?? 0;
    }
    report.masks[name] = { coverage: +(covered / N).toFixed(4) };
    log.info(`mask ${name}: ${((100 * covered) / N).toFixed(1)}% of the sheet`);
  }
  for (const [name, [first, second]] of Object.entries(
    post.compareMasks ?? {},
  )) {
    const a = await alphaOf(first);
    const b = await alphaOf(second);
    let diff = 0;
    for (let p = 0; p < N; p++) {
      diff += Math.abs((a[p] ?? 0) - (b[p] ?? 0));
    }
    report.masks[name] = {
      ...report.masks[name],
      differs: +(diff / N).toFixed(5),
    };
    if (diff / N > 0.0005) {
      warn(
        `${first} and ${second} have different shapes (${(diff / N).toFixed(5)})`,
      );
    }
  }

  // ---- rightHalf: the blend between a pair's two colours, solved from the
  // PSD's own two-colour layers ----

  async function solveRightHalf(spec: RightHalfSpec): Promise<void> {
    const maxRms = spec.maxRms ?? 3;
    const region = new Float32Array(N);
    for (const name of spec.within) {
      const m = await alphaOf(name);
      for (let p = 0; p < N; p++) {
        region[p] = Math.max(region[p] ?? 0, m[p] ?? 0);
      }
    }
    const items = expand(recipe, spec, ["pair", "a", "b"]);

    // Per pair, per column: the median of t over usable pixels, where t
    // projects pair - a onto b - a.
    const profiles: number[][] = [];
    for (const { pair, a, b } of items) {
      const X = await raw(pair);
      const A = await raw(a);
      const B = await raw(b);
      const cols = Array.from({ length: W }, (): number[] => []);
      for (let p = 0; p < N; p++) {
        if ((region[p] ?? 0) < 0.99) {
          continue;
        }
        const o = p * 4;
        const a0 = A[o] ?? 0;
        const a1 = A[o + 1] ?? 0;
        const a2 = A[o + 2] ?? 0;
        const d0 = (B[o] ?? 0) - a0;
        const d1 = (B[o + 1] ?? 0) - a1;
        const d2 = (B[o + 2] ?? 0) - a2;
        const dd = d0 * d0 + d1 * d1 + d2 * d2;
        if (dd < 40 * 40) {
          continue;
        }
        const t =
          (((X[o] ?? 0) - a0) * d0 +
            ((X[o + 1] ?? 0) - a1) * d1 +
            ((X[o + 2] ?? 0) - a2) * d2) /
          dd;
        cols[p % W]?.push(Math.min(1, Math.max(0, t)));
      }
      profiles.push(
        cols.map((c) =>
          c.length >= (spec.minSamples ?? 50) ? median(c) : NaN,
        ),
      );
    }
    const medians = Array.from({ length: W }, (_, i) =>
      median(
        profiles.map((pr) => pr[i] ?? NaN).filter((v) => !Number.isNaN(v)),
      ),
    );
    const filled = fillGaps(medians);
    if (!filled) {
      fail("rightHalf: no usable pixels");
    }
    const profile = smooth(
      filled ?? medians.map((_, i) => (i < W / 2 ? 0 : 1)),
      spec.smooth ?? 9,
    );

    const t = new Float32Array(N);
    for (let p = 0; p < N; p++) {
      t[p] = profile[p % W] ?? 0;
    }
    masks.set("rightHalf", t);
    const at = (f: number) => profile.findIndex((v) => v >= f);
    report.rightHalf.profile = {
      "10%": at(0.1),
      "50%": at(0.5),
      "90%": at(0.9),
    };
    log.info(
      `rightHalf: 10% at x ${String(at(0.1))}, 50% at x ${String(at(0.5))}, 90% at x ${String(at(0.9))}`,
    );

    // How well a + t(b - a) rebuilds each pair inside the region, in 0-255.
    for (const { pair, a, b } of items) {
      const X = await raw(pair);
      const A = await raw(a);
      const B = await raw(b);
      let se = 0;
      let n = 0;
      for (let p = 0; p < N; p++) {
        if ((region[p] ?? 0) < 0.99) {
          continue;
        }
        const tp = t[p] ?? 0;
        const o = p * 4;
        for (let c = 0; c < 3; c++) {
          const ac = A[o + c] ?? 0;
          const e = ac + tp * ((B[o + c] ?? 0) - ac) - (X[o + c] ?? 0);
          se += e * e;
          n++;
        }
      }
      const rms = Math.sqrt(se / n);
      report.rightHalf[pair] = +rms.toFixed(2);
      const line = `rightHalf ${pair}: rms ${rms.toFixed(2)}`;
      if (spec.gold !== undefined) {
        log.info(line); // judged after the gold-owned pixels are carved out
      } else if (rms > maxRms) {
        warn(`${line} (over ${String(maxRms)})`);
      } else {
        log.info(line);
      }
    }
    if (spec.gold !== undefined) {
      await carveGoldOwned(spec, spec.gold, items, region, t);
    }
    if (spec.to !== undefined) {
      await emit(spec.to, maskPixels(t), W, H);
    }
  }

  // Pixels that every pair draws exactly as the gold frame does, not as a
  // blend of its two colours: ornaments only the gold art has. frame-kit lays
  // the colours over the gold base through the `carve` masks, which would
  // paint over them, so cut them out of those masks and let gold show.
  async function carveGoldOwned(
    spec: RightHalfSpec,
    goldName: string,
    items: Record<"pair" | "a" | "b", string>[],
    region: Float32Array,
    t: Float32Array,
  ): Promise<void> {
    const maxRms = spec.maxRms ?? 3;
    const G = await raw(goldName);
    const votes = new Uint8Array(N);
    for (const { pair, a, b } of items) {
      const X = await raw(pair);
      const A = await raw(a);
      const B = await raw(b);
      for (let p = 0; p < N; p++) {
        if (region[p] === 0) {
          continue;
        }
        const tp = t[p] ?? 0;
        const o = p * 4;
        let blend = 0;
        let gold = 0;
        for (let c = 0; c < 3; c++) {
          const ac = A[o + c] ?? 0;
          const xc = X[o + c] ?? 0;
          const e = ac + tp * ((B[o + c] ?? 0) - ac) - xc;
          const g = (G[o + c] ?? 0) - xc;
          blend += e * e;
          gold += g * g;
        }
        if (blend > 20 * 20 * 3 && gold < 8 * 8 * 3) {
          votes[p] = (votes[p] ?? 0) + 1;
        }
      }
    }
    const need = Math.ceil(items.length / 2);
    let owned: Float32Array = new Float32Array(N);
    for (let p = 0; p < N; p++) {
      owned[p] = (votes[p] ?? 0) >= need ? 1 : 0;
    }
    // Grow by a pixel and soften, so the ornaments' anti-aliased edges go too.
    owned = boxBlur(dilate(owned, W, H, spec.goldGrow ?? 2), W, H, 1);
    let n = 0;
    for (let p = 0; p < N; p++) {
      n += owned[p] ?? 0;
    }
    report.rightHalf.goldOwnedPixels = Math.round(n);
    const carve = spec.carve ?? [];
    log.info(
      `rightHalf: ${String(Math.round(n))} px drawn as gold in every pair; carved from ${carve.join(", ")}`,
    );
    for (const name of carve) {
      const mask = masks.get(name);
      if (!mask) {
        fail(`rightHalf.carve: no mask "${name}"`);
        continue;
      }
      for (let p = 0; p < N; p++) {
        mask[p] = (mask[p] ?? 0) * (1 - (owned[p] ?? 0));
      }
    }
    // The rebuilt pairs, with gold kept where the pairs keep it.
    for (const { pair, a, b } of items) {
      const X = await raw(pair);
      const A = await raw(a);
      const B = await raw(b);
      let se = 0;
      let cnt = 0;
      for (let p = 0; p < N; p++) {
        if ((region[p] ?? 0) < 0.99) {
          continue;
        }
        const tp = t[p] ?? 0;
        const op = owned[p] ?? 0;
        const o = p * 4;
        for (let c = 0; c < 3; c++) {
          const ac = A[o + c] ?? 0;
          const blend = ac + tp * ((B[o + c] ?? 0) - ac);
          const e = op * (G[o + c] ?? 0) + (1 - op) * blend - (X[o + c] ?? 0);
          se += e * e;
          cnt++;
        }
      }
      const rms = Math.sqrt(se / cnt);
      report.rightHalf[pair] = +rms.toFixed(2);
      const line = `rightHalf ${pair} with gold kept: rms ${rms.toFixed(2)}`;
      if (rms > maxRms) {
        fail(`${line} (over ${String(maxRms)})`);
      } else {
        log.info(line);
      }
    }
  }

  if (post.rightHalf) {
    if (post.rightHalf.to !== undefined) {
      warn(`rightHalf.to: ${SHIPPED_RIGHT_HALF}`);
    }
    await solveRightHalf(post.rightHalf);
  }

  // ---- written masks ----

  for (const [name, to] of Object.entries(post.writeMasks ?? {})) {
    const m = masks.get(name);
    if (!m) {
      fail(`writeMasks: no mask "${name}"`);
      continue;
    }
    if (name === "rightHalf") {
      warn(`writeMasks.rightHalf: ${SHIPPED_RIGHT_HALF}`);
    }
    await emit(to, maskPixels(m), W, H);
    log.info(`mask ${name} -> ${to}`);
  }

  // ---- boxes.draft.ts ----

  if (post.boxes) {
    const layersFile = path.join(options.work, "layers.json");
    let tree: { layers: LayerNode[] } | undefined;
    try {
      tree = JSON.parse(await readFile(layersFile, "utf8")) as {
        layers: LayerNode[];
      };
    } catch {
      warn(
        "no layers.json to draft boxes from; export with --dump to write one",
      );
    }
    if (tree) {
      const draftFile = path.join(options.work, "boxes.draft.ts");
      await writeFile(
        draftFile,
        draftBoxesSource(tree.layers, post.boxes, report.placements, warn),
      );
      log.info(`wrote ${draftFile}`);
    }
  }

  report.totalBytes = Object.values(report.sizes).reduce((a, b) => a + b, 0);
  log.info(
    `assets: ${String(Object.keys(report.sizes).length)} files, ${(report.totalBytes / 1048576).toFixed(1)} MiB`,
  );
  await writeFile(
    path.join(options.work, "report.json"),
    JSON.stringify(report, null, 2),
  );
  return report;
}

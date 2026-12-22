/**
 * The part of the HTML canvas the example's art is drawn with, in plain TypeScript, so the
 * sidecar draws it with no native module: paths of lines, arcs and rounded rectangles, filled and
 * stroked; transforms, clips, three composite operations, a linear gradient, text through
 * opentype.js, and drawing one canvas onto another. It behaves as a 2D context does for what the
 * art asks of it, not in general: strokes have butt caps and mitred joins, and an image is only
 * drawn at whole-pixel offsets or scaled down.
 */
import type { Font } from "opentype.js";

import { type Polygon, fillPolygons } from "./raster.ts";

/** A canvas transform: x' = a·x + c·y + e, y' = b·x + d·y + f. */
type Matrix = readonly [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** Straight (not premultiplied) colour, each channel 0–255, alpha 0–1. */
interface Color {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

/** `#rgb`, `#rrggbb`, `rgb(r, g, b)` or `rgba(r, g, b, a)`. */
export function parseColor(text: string): Color {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (hex !== null) {
    const digits = hex[1] ?? "000";
    const full = digits.length === 3 ? digits.replace(/./g, "$&$&") : digits;
    const n = Number.parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const fn = /^rgba?\(([^)]*)\)$/i.exec(text.trim());
  if (fn !== null) {
    const [r = 0, g = 0, b = 0, a = 1] = (fn[1] ?? "")
      .split(",")
      .map((part) => Number.parseFloat(part));
    return { r, g, b, a };
  }
  throw new Error(`Can't read the colour ${text}`);
}

export class LinearGradient {
  private readonly stops: { offset: number; color: Color }[] = [];

  constructor(
    readonly x0: number,
    readonly y0: number,
    readonly x1: number,
    readonly y1: number,
  ) {}

  addColorStop(offset: number, color: string): void {
    this.stops.push({ offset, color: parseColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }

  /** The colour at `t` along the gradient, 0 at its start and 1 at its end. */
  at(t: number): Color {
    const first = this.stops[0];
    if (first === undefined) {
      return { r: 0, g: 0, b: 0, a: 0 };
    }
    if (t <= first.offset) {
      return first.color;
    }
    for (let i = 1; i < this.stops.length; i++) {
      const from = this.stops[i - 1];
      const to = this.stops[i];
      if (from !== undefined && to !== undefined && t <= to.offset) {
        const span = to.offset - from.offset;
        const k = span === 0 ? 1 : (t - from.offset) / span;
        const mix = (p: number, q: number) => p + (q - p) * k;
        return {
          r: mix(from.color.r, to.color.r),
          g: mix(from.color.g, to.color.g),
          b: mix(from.color.b, to.color.b),
          a: mix(from.color.a, to.color.a),
        };
      }
    }
    return this.stops[this.stops.length - 1]?.color ?? first.color;
  }
}

type Paint = string | LinearGradient;
type Composite = "source-over" | "destination-out" | "source-atop";
type Align = "left" | "center" | "right";

interface Subpath {
  points: number[];
  closed: boolean;
}

/** How finely an arc is cut into lines: at most this far, in pixels, from the true curve. */
const TOLERANCE = 0.1;

/**
 * A path as a list of subpaths, each cut into straight lines as it is built, every point passed
 * through `map` first: a `Path2D` keeps its own coordinates, a context's path the ones its
 * transform gave them when each command ran.
 */
class PathBuilder {
  readonly subpaths: Subpath[] = [];
  private current: Subpath | null = null;
  private start: readonly [number, number] | null = null;
  /** The last point given, in the coordinates commands take, for a curve to start from. */
  private last: readonly [number, number] = [0, 0];

  constructor(
    private readonly map: (x: number, y: number) => [number, number] = (
      x,
      y,
    ) => [x, y],
  ) {}

  private push(x: number, y: number): void {
    this.last = [x, y];
    const [mx, my] = this.map(x, y);
    this.current?.points.push(mx, my);
  }

  moveTo(x: number, y: number): void {
    this.current = { points: [], closed: false };
    this.subpaths.push(this.current);
    this.start = [x, y];
    this.push(x, y);
  }

  lineTo(x: number, y: number): void {
    if (this.current === null) {
      this.moveTo(x, y);
      return;
    }
    if (this.current.closed && this.start !== null) {
      const [sx, sy] = this.start;
      this.moveTo(sx, sy);
    }
    this.push(x, y);
  }

  closePath(): void {
    if (this.current !== null) {
      this.current.closed = true;
    }
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
  }

  roundRect(x: number, y: number, w: number, h: number, radius: number): void {
    const r = Math.max(0, Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2));
    if (r === 0) {
      this.rect(x, y, w, h);
      return;
    }
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    this.lineTo(x + w, y + h - r);
    this.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    this.lineTo(x + r, y + h);
    this.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    this.lineTo(x, y + r);
    this.arc(x + r, y + r, r, Math.PI, (Math.PI * 3) / 2);
    this.closePath();
  }

  arc(
    cx: number,
    cy: number,
    r: number,
    from: number,
    to: number,
    anticlockwise = false,
  ): void {
    this.ellipse(cx, cy, r, r, 0, from, to, anticlockwise);
  }

  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotation: number,
    from: number,
    to: number,
    anticlockwise = false,
  ): void {
    const full = Math.PI * 2;
    let sweep: number;
    if (!anticlockwise) {
      sweep = to - from >= full ? full : (((to - from) % full) + full) % full;
    } else {
      sweep =
        from - to >= full ? -full : -((((from - to) % full) + full) % full);
    }
    const radius = Math.max(rx, ry);
    const step =
      radius <= TOLERANCE ? Math.PI / 2 : 2 * Math.acos(1 - TOLERANCE / radius);
    const n = Math.max(4, Math.ceil(Math.abs(sweep) / step));
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    for (let i = 0; i <= n; i++) {
      const t = from + (sweep * i) / n;
      const ex = Math.cos(t) * rx;
      const ey = Math.sin(t) * ry;
      const x = cx + ex * cos - ey * sin;
      const y = cy + ex * sin + ey * cos;
      if (i === 0 && (this.current === null || this.current.closed)) {
        this.moveTo(x, y);
      } else {
        this.lineTo(x, y);
      }
    }
  }

  quadraticCurveTo(x1: number, y1: number, x: number, y: number): void {
    const [x0, y0] = this.last;
    this.bezierCurveTo(
      x0 + ((x1 - x0) * 2) / 3,
      y0 + ((y1 - y0) * 2) / 3,
      x + ((x1 - x) * 2) / 3,
      y + ((y1 - y) * 2) / 3,
      x,
      y,
    );
  }

  bezierCurveTo(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x: number,
    y: number,
  ): void {
    const [x0, y0] = this.last;
    const length =
      Math.hypot(x1 - x0, y1 - y0) +
      Math.hypot(x2 - x1, y2 - y1) +
      Math.hypot(x - x2, y - y2);
    const n = Math.min(64, Math.max(2, Math.ceil(Math.sqrt(length) * 1.5)));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      this.lineTo(
        u * u * u * x0 +
          3 * u * u * t * x1 +
          3 * u * t * t * x2 +
          t * t * t * x,
        u * u * u * y0 +
          3 * u * u * t * y1 +
          3 * u * t * t * y2 +
          t * t * t * y,
      );
    }
  }
}

/** A path drawn later, in the coordinates of whatever transform is current then. */
export class Path2D {
  readonly builder = new PathBuilder();

  moveTo(x: number, y: number): void {
    this.builder.moveTo(x, y);
  }

  lineTo(x: number, y: number): void {
    this.builder.lineTo(x, y);
  }

  closePath(): void {
    this.builder.closePath();
  }

  roundRect(x: number, y: number, w: number, h: number, radius: number): void {
    this.builder.roundRect(x, y, w, h, radius);
  }
}

/** A subpath's points with repeats removed, as the stroke needs them. */
function distinct(points: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i] ?? 0;
    const y = points[i + 1] ?? 0;
    const n = out.length;
    if (n === 0 || out[n - 2] !== x || out[n - 1] !== y) {
      out.push(x, y);
    }
  }
  return out;
}

function signedArea(polygon: Polygon): number {
  let area = 0;
  const n = polygon.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area +=
      (polygon[i * 2] ?? 0) * (polygon[j * 2 + 1] ?? 0) -
      (polygon[j * 2] ?? 0) * (polygon[i * 2 + 1] ?? 0);
  }
  return area;
}

const MITER_LIMIT = 10;

/**
 * The outline of a stroke as polygons that fill to it by the nonzero rule: a quad per segment
 * and a mitre (or bevel) at each join, all wound the same way so their overlaps add up.
 */
function strokePolygons(
  subpaths: readonly Subpath[],
  width: number,
): Polygon[] {
  const half = width / 2;
  const polygons: Polygon[] = [];
  for (const subpath of subpaths) {
    const points = distinct(subpath.points);
    let n = points.length / 2;
    if (
      subpath.closed &&
      n > 2 &&
      points[0] === points[points.length - 2] &&
      points[1] === points[points.length - 1]
    ) {
      points.length -= 2;
      n -= 1;
    }
    if (n < 2) {
      continue;
    }
    const segments = subpath.closed ? n : n - 1;
    const normals: [number, number][] = [];
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % n;
      const x0 = points[i * 2] ?? 0;
      const y0 = points[i * 2 + 1] ?? 0;
      const x1 = points[j * 2] ?? 0;
      const y1 = points[j * 2 + 1] ?? 0;
      const length = Math.hypot(x1 - x0, y1 - y0);
      const nx = (-(y1 - y0) / length) * half;
      const ny = ((x1 - x0) / length) * half;
      normals.push([nx, ny]);
      polygons.push([
        x0 + nx,
        y0 + ny,
        x1 + nx,
        y1 + ny,
        x1 - nx,
        y1 - ny,
        x0 - nx,
        y0 - ny,
      ]);
    }
    // A join at each point two segments meet: every inner point, and the first of a closed path.
    for (
      let i = subpath.closed ? 0 : 1;
      i < (subpath.closed ? n : n - 1);
      i++
    ) {
      const before = normals[(i - 1 + segments) % segments];
      const after = normals[i % segments];
      if (before === undefined || after === undefined) {
        continue;
      }
      // Normals are the segment turned a quarter; their cross product says which way it turns.
      const cross = before[0] * after[1] - before[1] * after[0];
      if (Math.abs(cross) < 1e-9 * half * half) {
        continue;
      }
      const outer = cross > 0 ? -1 : 1;
      const px = points[i * 2] ?? 0;
      const py = points[i * 2 + 1] ?? 0;
      const ax = px + outer * before[0];
      const ay = py + outer * before[1];
      const bx = px + outer * after[0];
      const by = py + outer * after[1];
      const mx = (before[0] + after[0]) / half;
      const my = (before[1] + after[1]) / half;
      const m2 = mx * mx + my * my;
      const join: number[] =
        m2 > 0 && 2 / Math.sqrt(m2) <= MITER_LIMIT
          ? [
              px,
              py,
              ax,
              ay,
              px + (outer * mx * 2 * half) / m2,
              py + (outer * my * 2 * half) / m2,
              bx,
              by,
            ]
          : [px, py, ax, ay, bx, by];
      if (signedArea(join) > 0) {
        const reversed: number[] = [];
        for (let k = join.length - 2; k >= 0; k -= 2) {
          reversed.push(join[k] ?? 0, join[k + 1] ?? 0);
        }
        polygons.push(reversed);
      } else {
        polygons.push(join);
      }
    }
  }
  return polygons;
}

interface State {
  transform: Matrix;
  fillStyle: Paint;
  strokeStyle: Paint;
  lineWidth: number;
  font: string;
  textAlign: Align;
  textBaseline: "middle" | "alphabetic";
  globalCompositeOperation: Composite;
  /** Coverage, 0–255, of the clip; null when nothing is clipped. */
  clip: Uint8Array | null;
}

const fonts = new Map<string, Font>();

/** Makes `font` the one a context's `font` names as `family`. */
export function registerFont(family: string, font: Font): void {
  fonts.set(family, font);
}

/** A raster of premultiplied RGBA, and the context that draws on it. */
export class Canvas {
  /** Premultiplied red, green, blue, alpha, row by row. */
  readonly data: Uint8ClampedArray;
  /** The same pixels, one word each, for filling runs. */
  readonly words: Uint32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
    this.words = new Uint32Array(this.data.buffer);
  }

  getContext(): Context {
    return new Context(this);
  }

  /** Straight (not premultiplied) RGBA, as `getImageData` gives it. */
  rgba(): Uint8Array {
    const out = new Uint8Array(this.data.length);
    const data = this.data;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] ?? 0;
      if (a === 0) {
        continue;
      }
      if (a === 255) {
        out[i] = data[i] ?? 0;
        out[i + 1] = data[i + 1] ?? 0;
        out[i + 2] = data[i + 2] ?? 0;
      } else {
        out[i] = Math.min(255, Math.round(((data[i] ?? 0) * 255) / a));
        out[i + 1] = Math.min(255, Math.round(((data[i + 1] ?? 0) * 255) / a));
        out[i + 2] = Math.min(255, Math.round(((data[i + 2] ?? 0) * 255) / a));
      }
      out[i + 3] = a;
    }
    return out;
  }
}

// A pixel's word is its four bytes read low byte first, so red is its low byte and alpha its high
// one, on every machine Node runs on. The encoder reads words that way too.
if (new Uint8Array(new Uint32Array([1]).buffer)[0] !== 1) {
  throw new Error(
    "Frame Studio draws its example art only on a little-endian machine",
  );
}

function packWord(r: number, g: number, b: number, a: number): number {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export class Context {
  private state: State = {
    transform: IDENTITY,
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    font: "10px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    globalCompositeOperation: "source-over",
    clip: null,
  };
  private readonly stack: State[] = [];
  private path = this.newPath();
  /** Accepted and ignored: an image is scaled down by averaging, which is high quality. */
  imageSmoothingQuality = "high";

  constructor(readonly canvas: Canvas) {}

  private newPath(): PathBuilder {
    return new PathBuilder((x, y) => this.apply(x, y));
  }

  private apply(x: number, y: number): [number, number] {
    const m = this.state.transform;
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  get fillStyle(): Paint {
    return this.state.fillStyle;
  }
  set fillStyle(value: Paint) {
    this.state.fillStyle = value;
  }
  get strokeStyle(): Paint {
    return this.state.strokeStyle;
  }
  set strokeStyle(value: Paint) {
    this.state.strokeStyle = value;
  }
  get lineWidth(): number {
    return this.state.lineWidth;
  }
  set lineWidth(value: number) {
    this.state.lineWidth = value;
  }
  get font(): string {
    return this.state.font;
  }
  set font(value: string) {
    this.state.font = value;
  }
  get textAlign(): Align {
    return this.state.textAlign;
  }
  set textAlign(value: Align) {
    this.state.textAlign = value;
  }
  get textBaseline(): "middle" | "alphabetic" {
    return this.state.textBaseline;
  }
  set textBaseline(value: "middle" | "alphabetic") {
    this.state.textBaseline = value;
  }
  get globalCompositeOperation(): Composite {
    return this.state.globalCompositeOperation;
  }
  set globalCompositeOperation(value: Composite) {
    this.state.globalCompositeOperation = value;
  }

  save(): void {
    this.stack.push({ ...this.state });
  }

  restore(): void {
    const state = this.stack.pop();
    if (state !== undefined) {
      this.state = state;
    }
  }

  translate(x: number, y: number): void {
    this.transform(1, 0, 0, 1, x, y);
  }

  rotate(angle: number): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.transform(cos, sin, -sin, cos, 0, 0);
  }

  transform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void {
    this.state.transform = multiply(this.state.transform, [a, b, c, d, e, f]);
  }

  beginPath(): void {
    this.path = this.newPath();
  }

  moveTo(x: number, y: number): void {
    this.path.moveTo(x, y);
  }

  lineTo(x: number, y: number): void {
    this.path.lineTo(x, y);
  }

  closePath(): void {
    this.path.closePath();
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.path.rect(x, y, w, h);
  }

  arc(
    cx: number,
    cy: number,
    r: number,
    from: number,
    to: number,
    anticlockwise = false,
  ): void {
    this.path.arc(cx, cy, r, from, to, anticlockwise);
  }

  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotation: number,
    from: number,
    to: number,
    anticlockwise = false,
  ): void {
    this.path.ellipse(cx, cy, rx, ry, rotation, from, to, anticlockwise);
  }

  /** A `Path2D`'s subpaths through the current transform, or the context's own path. */
  private subpathsOf(path?: Path2D): readonly Subpath[] {
    if (path === undefined) {
      return this.path.subpaths;
    }
    return path.builder.subpaths.map((subpath) => {
      const points: number[] = [];
      for (let i = 0; i < subpath.points.length; i += 2) {
        points.push(
          ...this.apply(subpath.points[i] ?? 0, subpath.points[i + 1] ?? 0),
        );
      }
      return { points, closed: subpath.closed };
    });
  }

  fill(path?: Path2D): void {
    const polygons = this.subpathsOf(path)
      .map((subpath) => subpath.points)
      .filter((points) => points.length >= 6);
    this.paint(polygons, this.state.fillStyle);
  }

  stroke(path?: Path2D): void {
    this.paint(
      strokePolygons(this.subpathsOf(path), this.state.lineWidth),
      this.state.strokeStyle,
    );
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    const corners = [
      this.apply(x, y),
      this.apply(x + w, y),
      this.apply(x + w, y + h),
      this.apply(x, y + h),
    ].flat();
    this.paint([corners], this.state.fillStyle);
  }

  /** Narrows the clip to `path`, or to the context's own path. */
  clip(path?: Path2D): void {
    const { width, height } = this.canvas;
    const mask = new Uint8Array(width * height);
    const polygons = this.subpathsOf(path)
      .map((subpath) => subpath.points)
      .filter((points) => points.length >= 6);
    fillPolygons(polygons, width, height, (y, x0, x1, coverage) => {
      mask.fill(Math.round(coverage * 255), y * width + x0, y * width + x1);
    });
    const old = this.state.clip;
    if (old !== null) {
      for (let i = 0; i < mask.length; i++) {
        mask[i] = Math.round(((mask[i] ?? 0) * (old[i] ?? 0)) / 255);
      }
    }
    this.state.clip = mask;
  }

  createLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): LinearGradient {
    return new LinearGradient(x0, y0, x1, y1);
  }

  fillText(text: string, x: number, y: number): void {
    const match = /^\s*([\d.]+)px\s+"?([^",]+)"?/.exec(this.state.font);
    const size = Number.parseFloat(match?.[1] ?? "10");
    const font = fonts.get((match?.[2] ?? "").trim());
    if (font === undefined) {
      throw new Error(`No font registered for ${this.state.font}`);
    }
    const width = font.getAdvanceWidth(text, size);
    const left =
      this.state.textAlign === "center"
        ? x - width / 2
        : this.state.textAlign === "right"
          ? x - width
          : x;
    // The middle of the em square, which is where a canvas puts a "middle" baseline.
    const baseline =
      this.state.textBaseline === "middle"
        ? y + (((font.ascender + font.descender) / 2) * size) / font.unitsPerEm
        : y;
    const builder = new PathBuilder((px, py) => this.apply(px, py));
    for (const command of font.getPath(text, left, baseline, size).commands) {
      if (command.type === "M") {
        builder.moveTo(command.x, command.y);
      } else if (command.type === "L") {
        builder.lineTo(command.x, command.y);
      } else if (command.type === "Q") {
        builder.quadraticCurveTo(command.x1, command.y1, command.x, command.y);
      } else if (command.type === "C") {
        builder.bezierCurveTo(
          command.x1,
          command.y1,
          command.x2,
          command.y2,
          command.x,
          command.y,
        );
      } else {
        builder.closePath();
      }
    }
    const polygons = builder.subpaths
      .map((subpath) => subpath.points)
      .filter((points) => points.length >= 6);
    this.paint(polygons, this.state.fillStyle);
  }

  /**
   * Draws `image` with its top left corner at `dx, dy`, through the current translation, or
   * scaled to `dw × dh` when they are given. Only a translation is honoured, rounded to whole
   * pixels; the art never draws an image turned.
   */
  drawImage(
    image: Canvas,
    dx: number,
    dy: number,
    dw?: number,
    dh?: number,
  ): void {
    const source =
      dw !== undefined &&
      dh !== undefined &&
      (dw !== image.width || dh !== image.height)
        ? scaleDown(image, Math.round(dw), Math.round(dh))
        : image;
    const [ox, oy] = this.apply(dx, dy);
    const left = Math.round(ox);
    const top = Math.round(oy);
    const { width, height, words, data } = this.canvas;
    const clip = this.state.clip;
    for (let sy = 0; sy < source.height; sy++) {
      const y = top + sy;
      if (y < 0 || y >= height) {
        continue;
      }
      for (let sx = 0; sx < source.width; sx++) {
        const x = left + sx;
        if (x < 0 || x >= width) {
          continue;
        }
        const s = sy * source.width + sx;
        const word = source.words[s] ?? 0;
        if (word === 0) {
          continue;
        }
        const d = y * width + x;
        const keep = clip === null ? 1 : (clip[d] ?? 0) / 255;
        const sa = ((source.data[s * 4 + 3] ?? 0) / 255) * keep;
        if (sa >= 1) {
          words[d] = word;
          continue;
        }
        const o = d * 4;
        for (let c = 0; c < 4; c++) {
          data[o + c] =
            (source.data[s * 4 + c] ?? 0) * keep +
            (data[o + c] ?? 0) * (1 - sa);
        }
      }
    }
  }

  /** Paints `polygons`, filled by the nonzero rule, with `paint`, through the clip. */
  private paint(polygons: readonly Polygon[], paint: Paint): void {
    if (polygons.length === 0) {
      return;
    }
    const { width, height, words, data } = this.canvas;
    const clip = this.state.clip;
    const op = this.state.globalCompositeOperation;
    const solid = typeof paint === "string" ? parseColor(paint) : null;
    const gradient = typeof paint === "string" ? null : paint;
    const premultiplied = (color: Color) => ({
      r: color.r * color.a,
      g: color.g * color.a,
      b: color.b * color.a,
      a: color.a,
    });
    const flat = solid === null ? null : premultiplied(solid);
    const fullWord =
      flat === null
        ? 0
        : packWord(
            Math.round(flat.r),
            Math.round(flat.g),
            Math.round(flat.b),
            Math.round(flat.a * 255),
          );
    let gx = 0;
    let gy = 0;
    let gLength2 = 1;
    if (gradient !== null) {
      gx = gradient.x1 - gradient.x0;
      gy = gradient.y1 - gradient.y0;
      gLength2 = gx * gx + gy * gy || 1;
    }

    fillPolygons(polygons, width, height, (y, x0, x1, coverage) => {
      const row = y * width;
      if (
        clip === null &&
        coverage >= 0.999 &&
        flat !== null &&
        flat.a >= 0.999
      ) {
        if (op === "source-over") {
          words.fill(fullWord, row + x0, row + x1);
          return;
        }
        if (op === "destination-out") {
          words.fill(0, row + x0, row + x1);
          return;
        }
      }
      // A solid colour over a flat destination blends the same pair again and again: the last
      // result stands until the pixel underneath, or how much of it is covered, changes.
      let lastWord = -1;
      let lastCover = -1;
      let lastResult = 0;
      for (let x = x0; x < x1; x++) {
        const i = row + x;
        const cover =
          clip === null ? coverage : (coverage * (clip[i] ?? 0)) / 255;
        if (cover <= 0) {
          continue;
        }
        const under = words[i] ?? 0;
        if (flat !== null && under === lastWord && cover === lastCover) {
          words[i] = lastResult;
          continue;
        }
        let color = flat;
        if (color === null && gradient !== null) {
          const t =
            ((x + 0.5 - gradient.x0) * gx + (y + 0.5 - gradient.y0) * gy) /
            gLength2;
          color = premultiplied(gradient.at(Math.min(1, Math.max(0, t))));
        }
        if (color === null) {
          continue;
        }
        const sa = color.a * cover;
        const o = i * 4;
        const dr = data[o] ?? 0;
        const dg = data[o + 1] ?? 0;
        const db = data[o + 2] ?? 0;
        const da = data[o + 3] ?? 0;
        if (op === "source-over") {
          data[o] = color.r * cover + dr * (1 - sa);
          data[o + 1] = color.g * cover + dg * (1 - sa);
          data[o + 2] = color.b * cover + db * (1 - sa);
          data[o + 3] = sa * 255 + da * (1 - sa);
        } else if (op === "destination-out") {
          data[o] = dr * (1 - sa);
          data[o + 1] = dg * (1 - sa);
          data[o + 2] = db * (1 - sa);
          data[o + 3] = da * (1 - sa);
        } else {
          // source-atop: the source lands only where the destination is, which keeps its alpha.
          const keep = da / 255;
          data[o] = color.r * cover * keep + dr * (1 - sa);
          data[o + 1] = color.g * cover * keep + dg * (1 - sa);
          data[o + 2] = color.b * cover * keep + db * (1 - sa);
        }
        lastWord = under;
        lastCover = cover;
        lastResult = words[i] ?? 0;
      }
    });
  }
}

/** `image` scaled down to `width × height`, each pixel the average of the area it covers. */
function scaleDown(image: Canvas, width: number, height: number): Canvas {
  const sx = image.width / width;
  const sy = image.height / height;
  // Across, then down: each pass weights the source pixels a target pixel overlaps.
  const across = new Float32Array(width * image.height * 4);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < width; x++) {
      const from = x * sx;
      const to = from + sx;
      const sums = [0, 0, 0, 0];
      for (let p = Math.floor(from); p < Math.ceil(to); p++) {
        const w = Math.min(to, p + 1) - Math.max(from, p);
        const o = (y * image.width + p) * 4;
        for (let c = 0; c < 4; c++) {
          sums[c] = (sums[c] ?? 0) + (image.data[o + c] ?? 0) * w;
        }
      }
      const o = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        across[o + c] = (sums[c] ?? 0) / sx;
      }
    }
  }
  const out = new Canvas(width, height);
  for (let y = 0; y < height; y++) {
    const from = y * sy;
    const to = from + sy;
    for (let x = 0; x < width; x++) {
      const sums = [0, 0, 0, 0];
      for (let p = Math.floor(from); p < Math.ceil(to); p++) {
        const w = Math.min(to, p + 1) - Math.max(from, p);
        const o = (p * width + x) * 4;
        for (let c = 0; c < 4; c++) {
          sums[c] = (sums[c] ?? 0) + (across[o + c] ?? 0) * w;
        }
      }
      const o = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        out.data[o + c] = (sums[c] ?? 0) / sy;
      }
    }
  }
  return out;
}

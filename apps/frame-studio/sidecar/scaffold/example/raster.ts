/**
 * Fills polygons, anti-aliased, by the nonzero rule: what a canvas `fill()` does, without a
 * canvas. Each pixel row is sampled at `SUBROWS` heights, and along each sample the coverage at
 * a span's ends is exact, so an edge's pixels shade by how much of them it covers.
 *
 * It is sparse, which is what makes it fast enough for full sheets: a row is handed back as runs
 * of one coverage, found from the few columns an edge crosses, so a bar 3000 pixels wide costs
 * its two edges and a fill, not 3000 samples.
 */

/** Sample heights per pixel row. */
const SUBROWS = 16;

/** A closed polygon: x, y, x, y… on the raster, its last point joined back to its first. */
export type Polygon = readonly number[];

/** Takes a run of pixels `[x0, x1)` on row `y`, each covered `coverage` (0–1). */
export type RunSink = (
  y: number,
  x0: number,
  x1: number,
  coverage: number,
) => void;

interface Edge {
  readonly top: number;
  readonly bottom: number;
  /** x where the edge crosses `top`. */
  readonly x: number;
  readonly slope: number;
  /** +1 going down, −1 going up. */
  readonly winding: number;
}

/** Scratch space, kept between fills: one row's coverage deltas, and which columns hold one. */
class Scratch {
  delta = new Float64Array(0);
  stamp = new Int32Array(0);
  columns = new Int32Array(64);
  count = 0;
  row = 0;

  ensure(width: number): void {
    if (this.delta.length < width + 2) {
      this.delta = new Float64Array(width + 2);
      this.stamp = new Int32Array(width + 2);
      this.row = 0;
    }
  }

  add(column: number, amount: number): void {
    if (this.stamp[column] !== this.row) {
      this.stamp[column] = this.row;
      if (this.count === this.columns.length) {
        const grown = new Int32Array(this.columns.length * 2);
        grown.set(this.columns);
        this.columns = grown;
      }
      this.columns[this.count++] = column;
    }
    this.delta[column] = (this.delta[column] ?? 0) + amount;
  }
}

const scratch = new Scratch();

function edgesOf(polygons: readonly Polygon[]): Edge[] {
  const edges: Edge[] = [];
  for (const points of polygons) {
    const n = points.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x0 = points[i * 2] ?? 0;
      const y0 = points[i * 2 + 1] ?? 0;
      const x1 = points[j * 2] ?? 0;
      const y1 = points[j * 2 + 1] ?? 0;
      if (y0 === y1) {
        continue;
      }
      const down = y1 > y0;
      const top = down ? y0 : y1;
      const slope = (x1 - x0) / (y1 - y0);
      edges.push({
        top,
        bottom: down ? y1 : y0,
        x: down ? x0 : x1,
        slope,
        winding: down ? 1 : -1,
      });
    }
  }
  return edges.sort((a, b) => a.top - b.top);
}

/** Adds a span `[xa, xb)` of `weight` to the row's deltas, its ends shaded by coverage. */
function addSpan(xa: number, xb: number, weight: number): void {
  const ia = Math.floor(xa);
  const ib = Math.floor(xb);
  if (ia === ib) {
    const amount = (xb - xa) * weight;
    scratch.add(ia, amount);
    scratch.add(ia + 1, -amount);
    return;
  }
  const fa = xa - ia;
  const fb = xb - ib;
  scratch.add(ia, (1 - fa) * weight);
  scratch.add(ia + 1, fa * weight);
  scratch.add(ib, -(1 - fb) * weight);
  scratch.add(ib + 1, -fb * weight);
}

/** Fills `polygons` on a `width × height` raster, handing each covered run to `sink`. */
export function fillPolygons(
  polygons: readonly Polygon[],
  width: number,
  height: number,
  sink: RunSink,
): void {
  const edges = edgesOf(polygons);
  if (edges.length === 0) {
    return;
  }
  let minY = Infinity;
  let maxY = -Infinity;
  for (const edge of edges) {
    minY = Math.min(minY, edge.top);
    maxY = Math.max(maxY, edge.bottom);
  }
  const firstRow = Math.max(0, Math.floor(minY));
  const lastRow = Math.min(height - 1, Math.ceil(maxY) - 1);
  scratch.ensure(width);

  const active: Edge[] = [];
  let next = 0;
  const xs: number[] = [];
  const windings: number[] = [];

  for (let y = firstRow; y <= lastRow; y++) {
    scratch.row++;
    scratch.count = 0;
    let samples = SUBROWS;
    let weight = 1 / SUBROWS;
    for (let s = 0; s < samples; s++) {
      const sampleY = y + (s + 0.5) / SUBROWS;
      while (next < edges.length && (edges[next]?.top ?? Infinity) <= sampleY) {
        const edge = edges[next++];
        if (edge !== undefined) {
          active.push(edge);
        }
      }
      // Edges ended above this sample leave; the order of the rest doesn't matter.
      for (let i = active.length - 1; i >= 0; i--) {
        if ((active[i]?.bottom ?? 0) <= sampleY) {
          const last = active.pop();
          if (last !== undefined && i < active.length) {
            active[i] = last;
          }
        }
      }
      // A row only upright edges cross, each from above it to below it, samples the same at
      // every height: one sample stands for all of them. Most rows of a bar or a box are that.
      if (s === 0 && (edges[next]?.top ?? Infinity) >= y + 1) {
        let upright = true;
        for (const edge of active) {
          if (edge.slope !== 0 || edge.top > y || edge.bottom < y + 1) {
            upright = false;
            break;
          }
        }
        if (upright) {
          samples = 1;
          weight = 1;
        }
      }
      if (active.length < 2) {
        continue;
      }
      xs.length = 0;
      windings.length = 0;
      for (const edge of active) {
        if (edge.top > sampleY) {
          continue;
        }
        const x = edge.x + (sampleY - edge.top) * edge.slope;
        // Insertion sort: a sample crosses a handful of edges.
        let at = xs.length;
        while (at > 0 && (xs[at - 1] ?? 0) > x) {
          xs[at] = xs[at - 1] ?? 0;
          windings[at] = windings[at - 1] ?? 0;
          at--;
        }
        xs[at] = x;
        windings[at] = edge.winding;
      }
      let winding = 0;
      let start = 0;
      for (let i = 0; i < xs.length; i++) {
        const before = winding;
        winding += windings[i] ?? 0;
        const x = xs[i] ?? 0;
        if (before === 0 && winding !== 0) {
          start = x;
        } else if (before !== 0 && winding === 0) {
          const xa = Math.max(0, start);
          const xb = Math.min(width, x);
          if (xb > xa) {
            addSpan(xa, xb, weight);
          }
        }
      }
    }
    if (scratch.count === 0) {
      continue;
    }
    // The columns where coverage changes, in order; between two, it holds.
    const columns = scratch.columns.subarray(0, scratch.count).sort();
    let coverage = 0;
    for (let k = 0; k < columns.length; k++) {
      const column = columns[k] ?? 0;
      coverage += scratch.delta[column] ?? 0;
      scratch.delta[column] = 0;
      const end = Math.min(width, columns[k + 1] ?? width);
      const clamped = coverage > 1 ? 1 : coverage;
      if (clamped > 1 / 512 && end > column) {
        sink(y, column, end, clamped);
      }
    }
  }
}

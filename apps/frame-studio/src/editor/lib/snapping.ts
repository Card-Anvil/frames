import type { Bounds } from "../api/types.js";

/** The 63 × 88 mm card inside the 3 mm bleed, centred on the sheet. */
export const CARD_INSET = 144;

/** The card a frame is printed as, when it isn't 63 × 88 mm (`printSize`). */
export interface PrintSize {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly dpi: number;
  readonly bleedTopMm?: number | undefined;
}

/** Where the card's face is on the sheet: what is left once it is trimmed. */
export function cardFace(
  canvas: { width: number; height: number },
  printSize?: PrintSize,
): Bounds {
  if (!printSize) {
    return {
      x: CARD_INSET,
      y: CARD_INSET,
      width: canvas.width - CARD_INSET * 2,
      height: canvas.height - CARD_INSET * 2,
    };
  }
  const px = (mm: number) => (mm / 25.4) * printSize.dpi;
  const width = px(printSize.widthMm);
  const height = px(printSize.heightMm);
  return {
    x: Math.round((canvas.width - width) / 2),
    y: Math.round(
      printSize.bleedTopMm === undefined
        ? (canvas.height - height) / 2
        : px(printSize.bleedTopMm),
    ),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/** `face`, on the sheet, as it is measured once the sheet is turned. */
export function turnedFace(
  face: Bounds,
  sheet: { width: number; height: number },
  rotation: number | undefined,
): Bounds {
  const right = sheet.width - face.x - face.width;
  const bottom = sheet.height - face.y - face.height;
  switch (rotation) {
    case 90:
      return {
        x: bottom,
        y: face.x,
        width: face.height,
        height: face.width,
      };
    case 180:
      return { ...face, x: right, y: bottom };
    case 270:
      return {
        x: face.y,
        y: right,
        width: face.height,
        height: face.width,
      };
    default:
      return face;
  }
}

/** How close, in canvas pixels, an edge must be before it snaps. */
const THRESHOLD = 12;

export interface Guide {
  readonly axis: "x" | "y";
  readonly at: number;
}

export interface SnapResult {
  readonly bounds: Bounds;
  readonly guides: readonly Guide[];
}

/** Candidate lines on one axis: the canvas, the card face, and the siblings. */
function linesFor(
  axis: "x" | "y",
  canvas: { width: number; height: number },
  siblings: readonly Bounds[],
  face: Bounds,
): number[] {
  const extent = axis === "x" ? canvas.width : canvas.height;
  const edge = axis === "x" ? face.x : face.y;
  const across = axis === "x" ? face.width : face.height;
  const lines = [edge, edge + across, extent / 2];
  for (const box of siblings) {
    const start = axis === "x" ? box.x : box.y;
    const size = axis === "x" ? box.width : box.height;
    lines.push(start, start + size, start + size / 2);
  }
  return lines;
}

/**
 * Nudges a box onto a nearby alignment line.
 *
 * Snaps each edge and the centre independently, so a box can catch the card
 * face on one axis while staying free on the other. Only the position moves —
 * a drag keeps its size, and a resize is snapped by its moving edges before it
 * ever gets here.
 */
export function snapBounds(
  bounds: Bounds,
  canvas: { width: number; height: number },
  siblings: readonly Bounds[],
  face: Bounds = cardFace(canvas),
): SnapResult {
  const guides: Guide[] = [];
  const snapped = { ...bounds };

  for (const axis of ["x", "y"] as const) {
    const lines = linesFor(axis, canvas, siblings, face);
    const start = axis === "x" ? bounds.x : bounds.y;
    const size = axis === "x" ? bounds.width : bounds.height;

    let best: { delta: number; at: number } | undefined;
    for (const edge of [start, start + size, start + size / 2]) {
      for (const line of lines) {
        const delta = line - edge;
        if (Math.abs(delta) <= THRESHOLD) {
          if (!best || Math.abs(delta) < Math.abs(best.delta)) {
            best = { delta, at: line };
          }
        }
      }
    }

    if (best) {
      guides.push({ axis, at: best.at });
      if (axis === "x") {
        snapped.x = Math.round(bounds.x + best.delta);
      } else {
        snapped.y = Math.round(bounds.y + best.delta);
      }
    }
  }

  return { bounds: snapped, guides };
}

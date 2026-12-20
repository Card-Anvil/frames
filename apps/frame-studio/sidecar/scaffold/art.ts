/**
 * Placeholder frame art, drawn from a layout's boxes rather than shipped: a coloured body inside a
 * black border, lighter bars behind the title, type line and text, and the art window punched
 * through. Something to replace one image at a time, that already renders right.
 */
import type { BoxSource, LayoutTemplate } from "./layouts.ts";
import { Raster, type Rect, type Rgba, TRANSPARENT } from "./png.ts";

export const SHEET = { width: 3264, height: 4440 } as const;

/** The frame colours, as frame-kit keys them: white to vehicle. */
export const FRAME_COLORS = [
  "w",
  "u",
  "b",
  "r",
  "g",
  "m",
  "a",
  "c",
  "l",
  "v",
] as const;
export type FrameColor = (typeof FRAME_COLORS)[number];

const BODY: Record<FrameColor, Rgba> = {
  w: [236, 230, 200, 255],
  u: [32, 104, 170, 255],
  b: [62, 56, 54, 255],
  r: [196, 62, 44, 255],
  g: [36, 120, 76, 255],
  m: [200, 164, 70, 255],
  a: [150, 160, 166, 255],
  c: [184, 180, 174, 255],
  l: [166, 138, 100, 255],
  v: [118, 84, 58, 255],
};

const BLACK: Rgba = [16, 16, 16, 255];
const ART_GREY: Rgba = [128, 128, 128, 255];

/** `color` taken `amount` (0–1) of the way to white. */
function tint(color: Rgba, amount: number): Rgba {
  const lift = (channel: number) =>
    Math.round(channel + (255 - channel) * amount);
  return [lift(color[0]), lift(color[1]), lift(color[2]), 255];
}

/** The card face's border, inside the bleed: about 3 mm of bleed and 2 mm of black. */
const BORDER = 230;
/** How far a bar reaches past its text box. */
const PAD = 28;

function rectOf(box: BoxSource | undefined): Rect | null {
  if (box === undefined) {
    return null;
  }
  const { x, y, width, height } = box;
  return typeof x === "number" &&
    typeof y === "number" &&
    typeof width === "number" &&
    typeof height === "number"
    ? { x, y, width, height }
    : null;
}

const padded = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});

const scaled = (rect: Rect, scale: number): Rect => ({
  x: rect.x * scale,
  y: rect.y * scale,
  width: rect.width * scale,
  height: rect.height * scale,
});

/** Draws `layout` in `color` onto `raster`, `scale` of the full sheet; the art window gets `art`. */
function drawLayout(
  raster: Raster,
  layout: LayoutTemplate,
  color: FrameColor,
  scale: number,
  art: Rgba,
): void {
  const body = BODY[color];
  const place = (rect: Rect | null, fill: Rgba, pad = PAD) => {
    if (rect !== null) {
      raster.fill(scaled(padded(rect, pad), scale), fill);
    }
  };
  raster.fill(
    { x: 0, y: 0, width: raster.width, height: raster.height },
    BLACK,
  );
  raster.fill(
    scaled(
      {
        x: BORDER,
        y: BORDER,
        width: SHEET.width - BORDER * 2,
        height: SHEET.height - BORDER * 2,
      },
      scale,
    ),
    body,
  );
  place(rectOf(layout.boxes.art), art, 0);
  const bar = tint(body, 0.45);
  place(rectOf(layout.boxes.title), bar);
  place(rectOf(layout.boxes.type), bar);
  place(rectOf(layout.boxes.rules ?? layout.boxes.abilities), tint(body, 0.8));
}

/** A base colour's art for `layout`, the art window transparent. */
export function baseArt(layout: LayoutTemplate, color: FrameColor): Buffer {
  const raster = new Raster(SHEET.width, SHEET.height);
  drawLayout(raster, layout, color, 1, TRANSPARENT);
  return raster.png();
}

/** The frame's gallery picture: `layout` in gold, a grey art window, 600 × 816. */
export function previewArt(layout: LayoutTemplate): Buffer {
  const raster = new Raster(600, 816);
  drawLayout(raster, layout, "m", 600 / SHEET.width, ART_GREY);
  return raster.png();
}

/** A chapter badge for a saga. */
export function sagaBadge(): Buffer {
  const raster = new Raster(240, 270);
  raster.fillEllipse({ x: 0, y: 0, width: 240, height: 270 }, BLACK);
  raster.fillEllipse(
    { x: 18, y: 18, width: 204, height: 234 },
    [232, 226, 210, 255],
  );
  return raster.png();
}

/** The line drawn between a saga's chapters. */
export function sagaDivider(): Buffer {
  const raster = new Raster(1200, 16);
  raster.fill({ x: 0, y: 4, width: 1200, height: 8 }, BLACK);
  return raster.png();
}

/** A loyalty cost's icon: a plus, minus or zero cost, or the starting loyalty's shield. */
export function loyaltyIcon(
  kind: "plus" | "minus" | "zero" | "startingLoyalty",
): Buffer {
  const fills: Record<typeof kind, Rgba> = {
    plus: [70, 70, 70, 255],
    minus: [30, 30, 30, 255],
    zero: [50, 50, 50, 255],
    startingLoyalty: [24, 24, 24, 255],
  };
  const raster = new Raster(400, 300);
  raster.fillEllipse({ x: 0, y: 0, width: 400, height: 300 }, BLACK);
  raster.fillEllipse({ x: 20, y: 20, width: 360, height: 260 }, fills[kind]);
  return raster.png();
}

/** A station's threshold badge in a frame colour. */
export function stationBadge(color: FrameColor): Buffer {
  const raster = new Raster(220, 220);
  raster.fillEllipse({ x: 0, y: 0, width: 220, height: 220 }, BLACK);
  raster.fillEllipse({ x: 16, y: 16, width: 188, height: 188 }, BODY[color]);
  return raster.png();
}

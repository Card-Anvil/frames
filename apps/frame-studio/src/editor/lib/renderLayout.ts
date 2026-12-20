/**
 * A frame's layout drawn to a small image, without the editor's stage: the art `composite`
 * selects for a plain card, stacked the way `CanvasPanel` stacks it (masks clip their overlay,
 * the frame body is cut, the decorations go over it). Used to show a layout before and after an
 * update, side by side.
 */

import type { FramePayload } from "../api/types.js";
import { DEFAULT_SHAPE } from "./cardShape.js";
import { composite } from "./composite.js";
import { kitLayout } from "#/editor/kit";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error(`could not load ${url}`));
    };
    // The sidecar is another origin; without this the canvas is tainted and can't be read.
    image.crossOrigin = "anonymous";
    image.src = url;
  });
}

function sheet(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("This window can't draw.");
  }
  return { canvas, context };
}

/** Draws a sheet-sized mask centred, as the renderer centres them. */
function drawMask(
  context: CanvasRenderingContext2D,
  mask: HTMLImageElement,
  width: number,
  height: number,
  operation: GlobalCompositeOperation,
) {
  context.globalCompositeOperation = operation;
  context.drawImage(
    mask,
    (width - mask.naturalWidth) / 2,
    (height - mask.naturalHeight) / 2,
  );
  context.globalCompositeOperation = "source-over";
}

/**
 * The layout as a PNG data URL, `scale` times the sheet's size; null when the layout has no art.
 */
export async function renderLayout(
  payload: FramePayload,
  layout: string,
  scale = 0.125,
): Promise<string | null> {
  const slot = (kind: "assets" | "masks" | "boxes") =>
    payload.slots.find(
      (candidate) =>
        candidate.kind === kind &&
        candidate.layout === layout &&
        candidate.variant === null,
    );
  const assetSlot = slot("assets");
  if (!assetSlot) {
    return null;
  }
  const { width, height } = payload.canvas;
  const composed = composite({
    payload,
    assetSlot,
    maskSlot: slot("masks"),
    boxSlot: slot("boxes"),
    shape: DEFAULT_SHAPE,
    card: { nickname: "", power: "", toughness: "" },
    useNyxBorder: false,
    useNyxInsert: false,
    useUBCrowns: false,
    borderColor: null,
    useNoBorder: false,
    useFullBorder: false,
    inspectMasks: new Set(),
  });

  const body = sheet(width, height);
  const stack = sheet(width, height);
  for (const item of composed.layers) {
    const image = await loadImage(item.url);
    const size = { width: image.naturalWidth, height: image.naturalHeight };
    const origin = kitLayout.placementOrigin(item.placement, size, {
      width,
      height,
    });
    if (!origin) {
      continue; // laid out by the renderer at render time
    }
    const target = item.part === "frame" ? body.context : stack.context;
    const masks = await Promise.all(
      [item.maskUrl, item.secondaryMaskUrl]
        .filter((url): url is string => url !== undefined)
        .map(loadImage),
    );
    if (item.recolor === undefined && masks.length === 0) {
      target.drawImage(image, origin.x, origin.y);
      continue;
    }
    // Composited on its own, so a mask or a recolour touches this overlay alone.
    const own = sheet(width, height);
    const copies = item.preserveAlpha === true ? 8 : 1;
    for (let i = 0; i < copies; i++) {
      own.context.drawImage(image, origin.x, origin.y);
    }
    if (item.recolor !== undefined) {
      own.context.globalCompositeOperation = "source-in";
      own.context.fillStyle = item.recolor;
      own.context.fillRect(origin.x, origin.y, size.width, size.height);
      own.context.globalCompositeOperation = "source-over";
    }
    for (const mask of masks) {
      drawMask(own.context, mask, width, height, "destination-in");
    }
    target.globalCompositeOperation =
      item.preserveAlpha === true ? "source-atop" : "source-over";
    target.drawImage(own.canvas, 0, 0);
    target.globalCompositeOperation = "source-over";
  }
  for (const cutout of await Promise.all(
    composed.frameCutoutUrls.map(loadImage),
  )) {
    drawMask(body.context, cutout, width, height, "destination-in");
  }

  const out = sheet(Math.round(width * scale), Math.round(height * scale));
  const finished = sheet(width, height);
  finished.context.drawImage(body.canvas, 0, 0);
  finished.context.drawImage(stack.canvas, 0, 0);
  for (const cutout of await Promise.all(composed.cutoutUrls.map(loadImage))) {
    drawMask(finished.context, cutout, width, height, "destination-in");
  }
  out.context.drawImage(
    finished.canvas,
    0,
    0,
    out.canvas.width,
    out.canvas.height,
  );
  return out.canvas.toDataURL("image/png");
}

/**
 * The share of pixels that differ between two renders of the same size, from 0 to 1: how much
 * an update changed a layout. Tiny differences in a channel are anti-aliasing, not a change.
 */
export async function difference(
  before: string,
  after: string,
): Promise<number> {
  const [a, b] = await Promise.all([loadImage(before), loadImage(after)]);
  const width = Math.max(a.naturalWidth, b.naturalWidth);
  const height = Math.max(a.naturalHeight, b.naturalHeight);
  if (width === 0 || height === 0) {
    return 0;
  }
  const read = (image: HTMLImageElement) => {
    const { context } = sheet(width, height);
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, width, height).data;
  };
  const one = read(a);
  const two = read(b);
  let changed = 0;
  for (let i = 0; i < one.length; i += 4) {
    for (let channel = 0; channel < 4; channel++) {
      if (Math.abs((one[i + channel] ?? 0) - (two[i + channel] ?? 0)) > 8) {
        changed++;
        break;
      }
    }
  }
  return changed / (width * height);
}

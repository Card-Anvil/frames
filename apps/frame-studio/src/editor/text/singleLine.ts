import Konva from "konva";

import type { TextBox } from "../api/types.js";
import { resolveFamily } from "./fonts.js";
import {
  type PreviewableBox,
  asDrawnIn,
  boxFont,
  ptToPx,
  stretchOf,
} from "./metrics.js";
import { kitLayout } from "#/editor/kit";

/**
 * The outline and drop shadow a text box is drawn with — Card Anvil's own
 * rules, from frame-kit, so an outline still wins over a shadow and the
 * shadow's offsets match.
 */
export function outlineAndShadow(box: TextBox): Konva.TextConfig {
  const style = { ...box, fontSize: box.fontSize ?? 0 };
  const outline = kitLayout.textOutlineFor(style);
  const shadow = kitLayout.textShadowFor(style);
  return {
    ...(outline
      ? {
          stroke: outline.color,
          strokeWidth: outline.width,
          fillAfterStrokeEnabled: true,
          lineJoin: "round",
        }
      : {}),
    ...(shadow
      ? {
          shadowEnabled: true,
          shadowColor: shadow.color,
          shadowOffsetX: shadow.offsetX,
          shadowOffsetY: shadow.offsetY,
          shadowBlur: 0,
        }
      : {}),
  };
}

/** The font, style, alignment and spacing a box is actually drawn with. */
function specFor(key: PreviewableBox, box: TextBox) {
  const { family: wanted, ...rest } = boxFont(key, box);
  const { family, substituted } = resolveFamily(wanted);
  return { ...rest, family, substituted };
}

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});

let measureCtx: CanvasRenderingContext2D | undefined;

function measureContext(): CanvasRenderingContext2D {
  if (!measureCtx) {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) {
      throw new Error("could not create a 2d context for measuring");
    }
    measureCtx = context;
  }
  return measureCtx;
}

/**
 * Width of one line in its font, in canvas pixels, before any `stretch`. Fonts
 * must be loaded first.
 */
export function measureLine(
  key: PreviewableBox,
  text: string,
  box: TextBox,
): number {
  const { family, fontStyle, letterSpacing } = specFor(key, box);
  const context = measureContext();
  context.font = `${fontStyle} ${String(ptToPx(box.fontSize ?? 0))}px "${family}"`;
  // As Konva measures a line: its glyphs, and its spacing once per grapheme.
  const line = asDrawnIn(box, text);
  const graphemes = [...graphemeSegmenter.segment(line)].length;
  return context.measureText(line).width + letterSpacing * graphemes;
}

export interface PreviewText {
  readonly node: Konva.Text;
  /** How far the line exceeds the box, in canvas pixels. 0 when it fits. */
  readonly overflow: number;
  /** True when the box named a font family the studio does not have. */
  readonly substituted: boolean;
}

/**
 * One line of text laid out in a box, as the renderer lays it out.
 *
 * Drawn at the **authored** `fontSize`. Card Anvil shrinks the title to clear
 * the real mana cost and the type line to clear the set symbol's measured
 * pixel edge; neither runs here, so a line that overflows is reported rather
 * than silently shrunk. For a box-authoring tool that is the useful signal —
 * you want to be told the box is too small.
 */
export function buildPreviewText(
  key: PreviewableBox,
  text: string,
  box: TextBox,
): PreviewText {
  const { family, fontStyle, align, letterSpacing, substituted } = specFor(
    key,
    box,
  );

  const naturalWidth = measureLine(key, text, box);
  const stretch = stretchOf(key, box, naturalWidth);
  const node = new Konva.Text({
    text: asDrawnIn(box, text),
    x: box.x,
    y: box.y,
    // Konva cuts a line wider than its node, and one that gave up some of its
    // stretch is exactly as wide, but for rounding.
    width: Math.max(box.width / stretch, stretch === 1 ? 0 : naturalWidth + 1),
    ...(stretch === 1 ? {} : { scaleX: stretch }),
    height: box.height,
    align,
    // Every single-line box is vertically centred in the renderer; none of
    // them read the box's `verticalAlign`.
    verticalAlign: "middle",
    fontFamily: family,
    fontStyle,
    fontSize: ptToPx(box.fontSize ?? 0),
    letterSpacing,
    fill: box.color ?? "black",
    wrap: "none",
    listening: false,
    ...outlineAndShadow(box),
    ...(box.opacity === undefined ? {} : { opacity: box.opacity }),
  });

  return {
    node,
    overflow: Math.max(0, Math.round(naturalWidth * stretch - box.width)),
    substituted,
  };
}

export { PREVIEWABLE, PT_TO_PX, isPreviewable, ptToPx } from "./metrics.js";
export type { PreviewableBox } from "./metrics.js";

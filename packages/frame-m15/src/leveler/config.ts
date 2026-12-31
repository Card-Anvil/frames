import { LayoutConfig, RulesPartBoxes, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";

const { boxes, frameAssets } = regularLayoutConfig;

const FONT_SIZE = 96;

/** A power and toughness set on the plate whose top is at `y`. */
const ptAt = (y: number) => ({
  x: 2440,
  y: y - 4,
  width: 530,
  height: 238,
  fontSize: 118,
});

/** A level's band, from `top` to `bottom`, with its arrow and its plate. */
const level = (
  top: number,
  bottom: number,
  arrow: number,
  plate: number,
): RulesPartBoxes => ({
  label: { x: 330, y: arrow + 18, width: 300, height: 272, fontSize: 68 },
  rules: {
    x: 752,
    y: top + 14,
    width: 1680,
    height: bottom - top - 28,
    fontSize: FONT_SIZE,
  },
  pt: ptAt(plate),
});

/**
 * A leveler: level up at the top of the text box, and a darker band under it
 * for each of its two levels. The bands, the arrows and the plates are at the
 * same heights on every printed card, so they are part of the frame.
 */
export const levelerLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes: {
    ...omit(boxes, ["ptImage"]),
    rules: { x: 405, y: 2764, width: 2025, height: 354, fontSize: 100 },
    pt: ptAt(2815),
  },
  rulesParts: [level(3131, 3531, 3183, 3207), level(3531, 3966, 3603, 3623)],
  frameAssets: { ...omit(frameAssets, ["nyx", "land", "pt"]), base },
};

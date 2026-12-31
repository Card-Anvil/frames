import { LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";

const { boxes, frameAssets } = regularLayoutConfig;

/**
 * A card with mutate. The mutate ability is set in the top of the text box,
 * over a line, and the art shows faintly through it and through the type bar.
 */
export const mutateLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes: {
    ...boxes,
    // Down to the line.
    art: { x: 376, y: 610, width: 2512, height: 2669 },
    rules: { x: 405, y: 3302, width: 2476, height: 644, fontSize: 112.5 },
  },
  rulesParts: [
    { rules: { x: 405, y: 2764, width: 2476, height: 498, fontSize: 112.5 } },
  ],
  frameAssets: { ...omit(frameAssets, ["nyx", "land"]), base },
};

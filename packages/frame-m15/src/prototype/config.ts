import { LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";
import box from "./box.png";
import * as partCost from "./cost";

const { boxes, frameAssets, masks } = regularLayoutConfig;

/**
 * A prototype: across the top of the text box, a box in the colors of its
 * prototype cost, with that cost and the size it is cast at on plates.
 */
export const prototypeLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes: {
    ...boxes,
    rules: { x: 405, y: 3244, width: 2476, height: 702, fontSize: 97 },
  },
  rulesParts: [
    {
      rules: { x: 405, y: 2770, width: 2015, height: 418, fontSize: 97 },
      mana: { x: 2160, y: 2784, width: 716, height: 136, fontSize: 52 },
      // Drawn from the cost's left to the box's right edge, however long it is.
      manaPlate: { right: 2889, y: 2760, padding: 46, end: 40 },
      pt: {
        x: 2440,
        y: 2963,
        width: 530,
        height: 238,
        fontSize: 118,
        color: "white",
      },
    },
  ],
  frameAssets: { ...omit(frameAssets, ["nyx", "land"]), base, partCost },
  // Where the box and its plates are, which take the prototype's colors.
  masks: { ...masks, secondFace: box },
};

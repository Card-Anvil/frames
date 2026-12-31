import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import {
  borderlessNormalBoxes,
  borderlessNormalLayoutConfig,
} from "../regular/config";
import * as base from "./base";
import * as masks from "./masks";
import * as translucentBase from "./translucent/base";

// Omen cards print the Omen on the left, in a small frame of its own colors:
// a name bar (y 2768-2945), a type bar (y 2966-3144) and a text box
// (y 3163-3954), between x 366 and 1604. The card's own text box is the right
// half (x 1632-2897). Everything above them is the regular layout's.
const boxes = {
  ...borderlessNormalBoxes,
  rules: {
    x: 1690,
    y: 2775,
    width: 1190,
    height: 1165,
    fontSize: 112.5,
    color: "black",
  },
  // The box's height sets the size of its symbols.
  insetMana: {
    x: 400,
    y: 2782,
    width: 1190,
    height: 148,
    fontSize: 51,
  },
  insetTitle: {
    x: 400,
    y: 2786,
    width: 1190,
    height: 140,
    fontSize: 90,
    color: "white",
  },
  insetType: {
    x: 400,
    y: 2985,
    width: 1190,
    height: 140,
    fontSize: 90,
    color: "white",
  },
  insetRules: {
    x: 400,
    y: 3180,
    width: 1190,
    height: 758,
    fontSize: 98,
    color: "black",
  },
} satisfies CardBoxes;

export const borderlessOmenLayoutConfig: LayoutConfig = {
  ...borderlessNormalLayoutConfig,
  boxes,
  // The regular land frames have the regular rules box, so they are dropped: a
  // land falls back to this layout's frame of its color instead.
  frameAssets: {
    ...omit(borderlessNormalLayoutConfig.frameAssets, ["land"]),
    base,
  },
  masks,
};

// The same frame with the regular layout's fills: the spell's name bar takes the
// title bar's color, and its type bar and both text boxes are see-through like
// the type line and rules box, so the rules are white.
export const borderlessOmenTranslucentLayoutConfig: LayoutConfig = {
  ...borderlessOmenLayoutConfig,
  boxes: {
    ...boxes,
    rules: { ...boxes.rules, color: "white" },
    insetRules: { ...boxes.insetRules, color: "white" },
  },
  frameAssets: {
    ...borderlessOmenLayoutConfig.frameAssets,
    base: translucentBase,
  },
};

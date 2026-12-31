import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./base";
import * as masks from "./masks";

// Omen cards print the Omen on the left, in a small frame of its own colors:
// a name bar (y 2768-2945), a type bar (y 2966-3144) and a text box
// (y 3163-3946), between x 366 and 1604. The card's own text box is the right
// half (x 1632-2897).
const boxes: CardBoxes = {
  ...regularLayoutConfig.boxes,
  rules: {
    x: 1690,
    y: 2775,
    width: 1190,
    height: 1165,
    fontSize: 112.5,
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
    height: 750,
    fontSize: 98,
  },
};

export const omenLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes,
  // Only creatures have been printed this way, so there is no land or
  // enchantment art: those are drawn in their color's frame.
  frameAssets: {
    ...omit(regularLayoutConfig.frameAssets, ["land", "nyx"]),
    base,
  },
  masks,
};

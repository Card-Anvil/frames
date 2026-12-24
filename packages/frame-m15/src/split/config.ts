import {
  CardBoxes,
  LayoutConfig,
  SecondFaceBoxes,
  TextBox,
} from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";
import * as fuse from "./fuse";
import * as fuseMasks from "./fuse/masks";
import * as masks from "./masks";

const { mana, title, type } = regularLayoutConfig.boxes;

// Both halves are read with the card turned a quarter turn clockwise, so
// these are measured on the sheet lying on its side: 4440 wide and 3264 tall,
// with the collector line at its left. Each half is a small card of its own,
// its name bar as tall as a regular card's, and the second is the first moved
// 1902px right. The images are drawn on the upright sheet, as every frame's are.
const HALF = 1902;

const artWindow = { x: 550, y: 608, width: 1622, height: 1124 };

const rules: TextBox = {
  x: 582,
  y: 1962,
  width: 1558,
  height: 996,
  fontSize: 112,
};

const boxes: CardBoxes = {
  rotation: 90,
  // Both windows, which a card with one art shows it across. Given a second,
  // as an import gives a split card, each half has its own.
  art: { ...artWindow, width: HALF + artWindow.width },
  firstArt: artWindow,
  mana: { ...mana, x: 580, y: 385, width: 1588, height: 158 },
  title: { ...title, x: 582, y: 377, width: 1586, fontSize: 112 },
  type: { ...type, x: 576, y: 1773, width: 1592, height: 118, fontSize: 79 },
  setSymbol: { x: 1968, y: 1782, width: 200, height: 102 },
  rules,
};

const secondFaceBoxes: SecondFaceBoxes = {
  rotation: 90,
  art: { ...artWindow, x: artWindow.x + HALF },
  mana: { ...boxes.mana, x: boxes.mana.x + HALF },
  title: { ...boxes.title, x: boxes.title.x + HALF },
  type: { ...boxes.type, x: boxes.type.x + HALF },
  setSymbol: { ...boxes.setSymbol, x: boxes.setSymbol.x + HALF },
  rules: { ...rules, x: rules.x + HALF },
};

/** A split card, each half in its own colors. */
export const splitLayoutConfig: LayoutConfig = {
  boxes,
  secondFaceBoxes,
  frameAssets: { base },
  masks,
};

const FUSE_RULES_HEIGHT = 816;

/**
 * A split card with Fuse. The halves' bars run to points that meet in the
 * middle, and a bar under both text boxes holds the Fuse line.
 */
export const splitFuseLayoutConfig: LayoutConfig = {
  boxes: {
    ...boxes,
    rules: { ...rules, height: FUSE_RULES_HEIGHT },
    fuse: {
      x: 580,
      y: 2832,
      width: 3480,
      height: 140,
      fontSize: 84,
      textAlign: "center",
    },
  },
  secondFaceBoxes: {
    ...secondFaceBoxes,
    rules: { ...rules, x: rules.x + HALF, height: FUSE_RULES_HEIGHT },
  },
  frameAssets: { base: fuse },
  masks: fuseMasks,
};

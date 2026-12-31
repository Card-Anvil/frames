import { CardBoxes, LayoutConfig, SecondFaceBoxes } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";
import * as masks from "./masks";

const { mana, title, type, setSymbol } = regularLayoutConfig.boxes;

// The first half is a regular card with a shorter art window and text box, so
// its bars are a regular card's, the type bar 910px further up.
const TYPE_UP = 910;

const boxes: CardBoxes = {
  art: { x: 376, y: 610, width: 2512, height: 929 },
  mana,
  title,
  type: { ...type, y: type.y - TYPE_UP },
  setSymbol: { ...setSymbol, y: setSymbol.y - TYPE_UP },
  rules: { x: 390, y: 1856, width: 2471, height: 476, fontSize: 100 },
};

// The second half is read with the card turned a quarter turn the other way
// from a split card, so its text runs down the sheet and these are measured on
// a sheet 4440 wide and 3264 tall, its first half at the left.
const secondFaceBoxes: SecondFaceBoxes = {
  rotation: 270,
  art: { x: 2482, y: 630, width: 1443, height: 856 },
  mana: { ...mana, x: 2476, y: 393, width: 1467 },
  title: { ...title, x: 2496, y: 405, width: 1471 },
  type: { ...type, x: 2496, y: 1569, width: 1431 },
  rules: { x: 2496, y: 1800, width: 1402, height: 1078, fontSize: 100 },
};

/**
 * An aftermath card: the first half upright across the top, the second turned
 * sideways under it, each in its own colors.
 */
export const aftermathLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes,
  secondFaceBoxes,
  frameAssets: { base },
  masks,
};

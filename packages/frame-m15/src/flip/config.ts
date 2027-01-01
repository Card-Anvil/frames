import { CardBoxes, LayoutConfig, SecondFaceBoxes } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";
import * as masks from "./masks";
import * as pt from "./pt";

const { mana, title, type } = regularLayoutConfig.boxes;

// Each face is a name bar, its rules, and a type bar that ends in a plate for
// the power and toughness. The first is upright at the top of the card, and
// the second is the same upside down at its foot, with the art between them.
//
// A type line has the whole bar, which a face with no power and toughness
// leaves it: the app stops it short of the plate on a face that has one.
const boxes: CardBoxes = {
  art: { x: 376, y: 1385, width: 2512, height: 1360 },
  mana: { ...mana, y: 314 },
  title: { ...title, y: 326 },
  rules: { x: 390, y: 562, width: 2471, height: 508, fontSize: 108 },
  type: { ...type, y: 1165 },
  setSymbol: { x: 2210, y: 1138, width: 300, height: 175 },
  pt: { x: 2570, y: 1106, width: 370, height: 254, fontSize: 116 },
  ptImage: { x: 2500, y: 1096 },
};

/**
 * How much further down the second face's boxes are, on the sheet turned half
 * way round to read them: the collector line is at the top of it.
 */
const FOOT = 310;

const secondFaceBoxes: SecondFaceBoxes = {
  rotation: 180,
  title: { ...title, y: 326 + FOOT },
  rules: { x: 390, y: 562 + FOOT, width: 2471, height: 508, fontSize: 108 },
  type: { ...type, y: 1165 + FOOT },
  pt: { x: 2570, y: 1106 + FOOT, width: 370, height: 254, fontSize: 116 },
  ptImage: { x: 2500, y: 1096 + FOOT },
};

/** A flip card, whose two faces are one color, as every one printed is. */
export const flipLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes,
  secondFaceBoxes,
  frameAssets: { base, pt },
  masks,
};

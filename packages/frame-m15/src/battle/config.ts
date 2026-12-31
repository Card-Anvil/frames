import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import { transformLayoutConfig } from "../transform/config";
import * as back from "../transform/regular/back";
import * as backNyx from "../transform/regular/back/nyx";
import * as base from "./";
import * as icons from "./icons";
import * as masks from "./masks";
import * as nickname from "./nickname";

const regular = regularLayoutConfig.boxes;
const transform = transformLayoutConfig;

// A battle is read with the card turned a quarter turn clockwise, so these are
// measured on the sheet lying on its side: 4440 wide and 3264 tall, with the
// collector line at its left. Its bars are a transforming card's, made longer:
// what is at their left ends is 277px right of where that card has it, and
// what is at their right ends 1117px. The images are drawn on the upright
// sheet, as every frame's are.
const boxes: CardBoxes = {
  rotation: 90,
  // Everything inside the border: the art runs behind the bars and text box.
  art: { x: 450, y: 258, width: 3731, height: 2747 },
  mana: { ...regular.mana, x: 647, y: 311, width: 3376 },
  title: { ...regular.title, x: 897, y: 323, width: 3150 },
  type: { ...regular.type, x: 667, y: 1921, width: 3340 },
  setSymbol: { ...regular.setSymbol, x: 3707, y: 1894 },
  rules: {
    x: 676,
    y: 2155,
    width: 3294,
    height: 806,
    fontSize: 112.5,
  },
  // In the badge drawn on the frame at the corner of the text box.
  defense: {
    x: 3895,
    y: 2750,
    width: 310,
    height: 292,
    fontSize: 116,
    color: "white",
  },
  // The back's power and toughness, in gray beside the arrow in the text box.
  flipsidePt: {
    x: 3681,
    y: 2553,
    width: 305,
    height: 110,
    fontSize: 90,
    color: "#6b6b6b",
    textAlign: "right",
  },
  nicknameTitle: {
    x: 857,
    y: 544,
    width: 2946,
    height: 140,
    fontSize: 70,
    color: "white",
  },
};

/** A battle on the front, and an ordinary transforming card's back. */
export const battleLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes,
  frameAssets: { base, nickname, dfcIconSet: icons },
  masks,
  // On the upright sheet, where the turned banner's top left corner is.
  nicknameConfig: { x: 513, y: 436 },
  backBoxes: transform.backBoxes,
  // A colorless back's text box would show art through that this layout has no
  // window for, one for each face, so it takes the artifact frame.
  backFrameAssets: {
    ...transform.backFrameAssets,
    base: { ...back, c: back.a },
    nyx: { ...backNyx, c: backNyx.a },
  },
  backMasks: transform.backMasks,
  crownConfig: transform.crownConfig,
};

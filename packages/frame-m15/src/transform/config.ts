import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as crownNyxInsert from "../regular/crowns/nyxInsert";
import * as pt from "../regular/pt";
import * as darkPt from "../regular/pt/dark";
import * as backIcons from "./icons/back";
import * as frontIcons from "./icons/front";
import * as backBase from "./regular/back";
import * as backCrowns from "./regular/back/crowns";
import * as backLand from "./regular/back/land";
import * as backMasks from "./regular/back/masks";
import * as backNyx from "./regular/back/nyx";
import * as base from "./regular/front";
import * as crowns from "./regular/front/crowns";
import * as land from "./regular/front/land";
import * as masks from "./regular/front/masks";
import * as nyx from "./regular/front/nyx";

const regular = regularLayoutConfig;

/** The name starts past the circle at the left end of its bar. */
export const frontTitle = {
  ...regular.boxes.title,
  x: 620,
  width: 2310,
};

/** A back face's bars and P/T plate are dark, so what is on them is white. */
export const darkBoxes = {
  title: { ...regular.boxes.title, color: "white" },
  type: { ...regular.boxes.type, color: "white" },
  ...(regular.boxes.pt && { pt: { ...regular.boxes.pt, color: "white" } }),
} satisfies Partial<CardBoxes>;

const boxes: CardBoxes = {
  ...regular.boxes,
  title: frontTitle,
  // The back's power/toughness, in gray beside the arrow in the text box.
  flipsidePt: {
    x: 2564,
    y: 3650,
    width: 324,
    height: 110,
    fontSize: 90,
    color: "#6b6b6b",
    textAlign: "right",
  },
};

// The back's circle is at the right end of its bar, where the mana cost and
// the name would otherwise run to.
const backBoxes: CardBoxes = {
  ...regular.boxes,
  ...darkBoxes,
  title: { ...darkBoxes.title, width: 2300 },
  mana: { ...regular.boxes.mana, width: 2306 },
};

/**
 * The crown art is the regular one with its end drawn round the circle. It
 * sits 2px lower than the regular crown, which puts that end on the frame's.
 */
export const doubleFacedCrownConfig = { x: 217, y: 223 };

export const transformLayoutConfig: LayoutConfig = {
  boxes,
  frameAssets: {
    ...regular.frameAssets,
    base,
    land,
    nyx,
    pt,
    crown: { base: crowns, nyxInsert: crownNyxInsert },
    // Keyed by `frame_effects`, which has no Lesson: that icon is its own.
    dfcIconSet: omit(frontIcons, ["lesson"]),
    lessonIcon: frontIcons.lesson,
  },
  masks,
  backBoxes,
  backFrameAssets: {
    ...regular.frameAssets,
    base: backBase,
    land: backLand,
    nyx: backNyx,
    pt: darkPt,
    crown: { base: backCrowns, nyxInsert: crownNyxInsert },
    dfcIconSet: backIcons,
  },
  backMasks: {
    ...backMasks,
    border: regular.masks?.border,
    borderFull: regular.masks?.borderFull,
    noBorder: regular.masks?.noBorder,
  },
  // A Lesson has the circle but no other face, so no arrow: it is this frame
  // down to the art, and the regular one below.
  compositeFrameAssets: regular.frameAssets,
  compositeMasks: { ...regular.masks, bottomHalf: masks.bottomHalf },
  colorArtOverrides: { c: seeThroughArt },
  crownConfig: doubleFacedCrownConfig,
  nicknameConfig: regular.nicknameConfig,
};

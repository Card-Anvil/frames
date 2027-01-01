import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as crownNyxInsert from "../regular/crowns/nyxInsert";
import * as pt from "../regular/pt";
import * as darkPt from "../regular/pt/dark";
import * as backIcons from "./icons/back";
import * as frontIcons from "./icons/front";
import * as backBase from "./regular/back";
import * as backCrowns from "./regular/back/crowns";
import * as backCrownNickname from "./regular/back/crowns/nickname";
import * as backLand from "./regular/back/land";
import * as backMasks from "./regular/back/masks";
import * as backNyx from "./regular/back/nyx";
import * as backSnow from "./regular/back/snow";
import * as backSnowLand from "./regular/back/snow/land";
import * as base from "./regular/front";
import * as crowns from "./regular/front/crowns";
import * as crownNickname from "./regular/front/crowns/nickname";
import * as land from "./regular/front/land";
import * as masks from "./regular/front/masks";
import * as nyx from "./regular/front/nyx";
import * as snow from "./regular/front/snow";
import * as snowLand from "./regular/front/snow/land";

const regular = regularLayoutConfig;

/**
 * The name starts past the circle at the left end of its bar: 238 px right of
 * an ordinary card's, as printed transforming, modal and meld cards have it.
 */
export const frontTitle = {
  ...regular.boxes.title,
  x: 634,
  width: 2296,
};

// A snow card's back has the light bars and plate of its front, as Kaldring,
// the Rimestaff is printed, so what is on them is black again.
const blackOnSnow = { when: { snow: true }, style: { color: "black" } };

/** A back face's bars and P/T plate are dark, so what is on them is white. */
export const darkBoxes = {
  title: { ...regular.boxes.title, color: "white", overrides: [blackOnSnow] },
  type: { ...regular.boxes.type, color: "white", overrides: [blackOnSnow] },
  ...(regular.boxes.pt && {
    pt: {
      ...regular.boxes.pt,
      color: "white",
      // Before the vehicle's, whose plate is dark on a snow card too.
      overrides: [blackOnSnow, ...(regular.boxes.pt.overrides ?? [])],
    },
  }),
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
  // It ends at x 2690, before the circle.
  title: { ...darkBoxes.title, width: 2294 },
  mana: { ...regular.boxes.mana, width: 2306 },
};

/**
 * The crown art is the regular one with its end drawn round the circle. It
 * sits 2px lower than the regular crown, which puts that end on the frame's.
 */
export const doubleFacedCrownConfig = { x: 217, y: 223 };

export const transformLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes,
  frameAssets: {
    ...regular.frameAssets,
    base,
    land,
    nyx,
    snow,
    snowLand,
    pt,
    crown: {
      base: crowns,
      nickname: crownNickname,
      nyxInsert: crownNyxInsert,
    },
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
    // Light, like the front's: no snow card was printed with a dark back.
    snow: backSnow,
    snowLand: backSnowLand,
    snowPt: pt,
    pt: darkPt,
    crown: {
      base: backCrowns,
      nickname: backCrownNickname,
      nyxInsert: crownNyxInsert,
    },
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

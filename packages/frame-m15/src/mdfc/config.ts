import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as pt from "../regular/pt";
import * as darkPt from "../regular/pt/dark";
import {
  darkBoxes,
  doubleFacedCrownConfig,
  frontTitle,
  transformLayoutConfig,
} from "../transform/config";
import * as backFlipsideBadge from "./flipside/back";
import * as frontFlipsideBadge from "./flipside/front";
import * as backIcons from "./icons/back";
import * as frontIcons from "./icons/front";
import * as backBase from "./regular/back";
import * as backLand from "./regular/back/land";
import * as crowns from "./regular/crowns";
import * as crownNickname from "./regular/crowns/nickname";
import * as base from "./regular/front";
import * as devoid from "./regular/front/devoid";
import * as land from "./regular/front/land";
import * as mdfcMasks from "./regular/front/masks";
import * as snow from "./regular/front/snow";
import * as snowLand from "./regular/front/snow/land";

const regular = regularLayoutConfig;

// Both faces have the pointed circle at the left end of the title bar, and a
// badge at the foot of the text box naming the other face.
const boxes = {
  ...regular.boxes,
  title: frontTitle,
  // The regular box, ending 130 px higher to clear the badge.
  rules: { x: 405, y: 2749, width: 2476, height: 1060, fontSize: 112.5 },
  flipsideType: {
    x: 360,
    y: 3846,
    width: 1300,
    height: 160,
    fontSize: 70,
    color: "white",
  },
  flipsideManaCost: {
    x: 400,
    y: 3862,
    width: 1050,
    height: 110,
    fontSize: 20,
    color: "white",
    textAlign: "right",
    shadow: false,
  },
  // Where the other face is a land, which has no mana cost, its mana ability.
  flipsideRules: {
    x: 400,
    y: 3862,
    width: 1050,
    height: 110,
    fontSize: 70,
    color: "white",
    textAlign: "right",
  },
} satisfies CardBoxes;

// The back's art differs from the front's in color alone, so it shares every
// mask.
const masks = { ...mdfcMasks, rules: regular.masks?.rules };

// The transform front's crown, black where the pointed circle would show past
// its edge. No nyx insert: printed modal cards have no nyx frame, so `nyx`
// below is the ordinary art. It is named rather than left out, which would
// drop a two-color card's second color.
const crown = { base: crowns, nickname: crownNickname };

export const mdfcLayoutConfig: LayoutConfig = {
  colorIndicator: regular.colorIndicator,
  boxes,
  frameAssets: {
    ...regular.frameAssets,
    base,
    land,
    nyx: base,
    devoid,
    // Both faces of a snow card: Jorn, God of Winter's back has the light bars
    // of its front.
    snow,
    snowLand,
    pt,
    crown,
    dfcIconColorSet: frontIcons,
    // In the back face's color.
    flipside: frontFlipsideBadge,
  },
  masks,
  backBoxes: {
    ...boxes,
    ...darkBoxes,
    title: { ...darkBoxes.title, ...frontTitle, color: "white" },
    // The front's badge is light.
    flipsideType: { ...boxes.flipsideType, color: "black" },
    flipsideRules: { ...boxes.flipsideRules, color: "black" },
  },
  backFrameAssets: {
    ...regular.frameAssets,
    base: backBase,
    land: backLand,
    nyx: backBase,
    snow,
    snowLand,
    snowPt: pt,
    pt: darkPt,
    crown,
    dfcIconColorSet: backIcons,
    // In the front face's color.
    flipside: backFlipsideBadge,
  },
  backMasks: masks,
  // A modal card that also transforms (Peter Parker // Amazing Spider-Man)
  // has the transform front's arrow: its front is this frame down to the art
  // and that one below.
  compositeFrameAssets: transformLayoutConfig.frameAssets,
  compositeMasks: transformLayoutConfig.masks,
  // The colorless and devoid frames are see-through, and the art runs behind
  // all of them.
  colorArtOverrides: { c: seeThroughArt },
  devoidArt: seeThroughArt,
  // A two-color hybrid's bars are the land gray, and so are a colorless card's.
  sectionColors: [
    { sections: ["titleAndType"], color: "l", when: { hybrid: true } },
    { sections: ["titleAndType"], color: "l", when: { frameColor: "c" } },
  ],
  crownConfig: doubleFacedCrownConfig,
  nicknameConfig: regular.nicknameConfig,
};

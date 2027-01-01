import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import {
  darkBoxes,
  doubleFacedCrownConfig,
  frontTitle,
  transformLayoutConfig,
} from "../transform/config";
import * as shortBanner from "./abilities/banner/transform";
import * as shortBannerMasks from "./abilities/banner/transform/masks";
import { sagaLayoutConfig } from "./config";
import * as back from "./regular/transform/back";
import * as backMasks from "./regular/transform/back/masks";
import * as backNyx from "./regular/transform/back/nyx";
import * as front from "./regular/transform/front";
import * as frontMasks from "./regular/transform/front/masks";
import * as frontNyx from "./regular/transform/front/nyx";

const saga = sagaLayoutConfig;

const sagaFrontBoxes: CardBoxes = {
  ...saga.boxes,
  // Past the circle as a transforming card's is, at a Saga's height.
  title: { ...frontTitle, y: saga.boxes.title.y },
  // The back's power and toughness, in gray beside the arrow at the foot of
  // the chapters.
  flipsidePt: {
    x: 388,
    y: 3462,
    width: 324,
    height: 110,
    fontSize: 90,
    color: "#6b6b6b",
    textAlign: "left",
  },
};

const { abilities } = sagaFrontBoxes;
if (!abilities) {
  throw new Error("Saga layout is missing an abilities box");
}

/** The chapters stop short of the back's power and toughness. */
const flipsidePtBoxes: CardBoxes = {
  ...sagaFrontBoxes,
  abilities: { ...abilities, height: 2770 },
};

// A back's bars are dark, so what is on them is white, and its circle is at
// the right end of its name bar.
const sagaBackBoxes: CardBoxes = {
  ...saga.boxes,
  // A Saga's place, and the back's white. It ends at x 2690, before the circle.
  title: {
    ...darkBoxes.title,
    x: saga.boxes.title.x,
    y: saga.boxes.title.y,
    width: 2293,
  },
  type: { ...saga.boxes.type, color: "white" },
};

/**
 * A card that is a Saga on one face: on its front, as Kamigawa's are, or on
 * its back, as a Phyrexian praetor's is. The other face is an ordinary
 * transforming card's.
 */
export const sagaTransformLayoutConfig: LayoutConfig = {
  ...transformLayoutConfig,
  sagaConfig: saga.sagaConfig,
  flipsidePtBoxes,
  sagaFrontBoxes,
  sagaFrontFrameAssets: {
    ...saga.frameAssets,
    base: front,
    nyx: frontNyx,
    // It ends above the back's power and toughness.
    saga: {
      ...saga.frameAssets.saga,
      banner: shortBanner,
      bannerMasks: shortBannerMasks,
    },
    crown: transformLayoutConfig.frameAssets.crown,
    dfcIconSet: transformLayoutConfig.frameAssets.dfcIconSet,
  },
  sagaFrontMasks: frontMasks,
  sagaBackBoxes,
  sagaBackFrameAssets: {
    ...saga.frameAssets,
    base: back,
    nyx: backNyx,
    crown: transformLayoutConfig.backFrameAssets?.crown,
    dfcIconSet: transformLayoutConfig.backFrameAssets?.dfcIconSet,
  },
  sagaBackMasks: backMasks,
  crownConfig: doubleFacedCrownConfig,
};

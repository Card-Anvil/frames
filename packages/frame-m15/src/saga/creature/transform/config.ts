import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { darkBoxes, transformLayoutConfig } from "../../../transform/config";
import { sagaTransformLayoutConfig } from "../../transform";
import * as shortBanner from "../banner/transform";
import * as shortBannerMasks from "../banner/transform/masks";
import { sagaCreatureLayoutConfig } from "../config";
import * as back from "./back";
import * as backMasks from "./back/masks";
import * as backNyx from "./back/nyx";
import * as front from "./front";
import * as frontMasks from "./front/masks";
import * as frontNyx from "./front/nyx";

const creature = sagaCreatureLayoutConfig;
const saga = sagaTransformLayoutConfig;

/** How far a Saga creature's type bar is above a Saga's. */
const TYPE_BAR_RISE = 346;

const flipsidePt = saga.sagaFrontBoxes?.flipsidePt;

const sagaFrontBoxes: CardBoxes = {
  ...creature.boxes,
  ...(saga.sagaFrontBoxes && { title: saga.sagaFrontBoxes.title }),
  // At the foot of the chapters, as on a transforming Saga.
  ...(flipsidePt && {
    flipsidePt: { ...flipsidePt, y: flipsidePt.y - TYPE_BAR_RISE },
  }),
};

/** The chapters stop short of the back's power and toughness. */
const flipsidePtBoxes: CardBoxes = {
  ...sagaFrontBoxes,
  abilities: { ...creature.boxes.abilities, height: 2072 },
};

const sagaBackBoxes: CardBoxes = {
  ...creature.boxes,
  ...(saga.sagaBackBoxes && { title: saga.sagaBackBoxes.title }),
  type: { ...creature.boxes.type, color: "white" },
  ...(darkBoxes.pt && { pt: darkBoxes.pt }),
};

/**
 * A card with a Saga creature on one face, as Final Fantasy's are on their
 * backs. The other face is an ordinary transforming card's.
 */
export const sagaTransformCreatureLayoutConfig: LayoutConfig = {
  ...saga,
  sagaConfig: creature.sagaConfig,
  flipsidePtBoxes,
  sagaFrontBoxes,
  sagaFrontFrameAssets: {
    ...creature.frameAssets,
    base: front,
    nyx: frontNyx,
    // It ends above the back's power and toughness.
    saga: {
      ...creature.frameAssets.saga,
      banner: shortBanner,
      bannerMasks: shortBannerMasks,
    },
    crown: transformLayoutConfig.frameAssets.crown,
    dfcIconSet: transformLayoutConfig.frameAssets.dfcIconSet,
  },
  sagaFrontMasks: frontMasks,
  sagaBackBoxes,
  sagaBackFrameAssets: {
    ...creature.frameAssets,
    base: back,
    nyx: backNyx,
    pt: transformLayoutConfig.backFrameAssets?.pt,
    crown: transformLayoutConfig.backFrameAssets?.crown,
    dfcIconSet: transformLayoutConfig.backFrameAssets?.dfcIconSet,
  },
  sagaBackMasks: backMasks,
};

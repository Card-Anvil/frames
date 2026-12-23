import { LayoutConfig } from "@cardanvil/frame-kit";

import { planeswalkerLayoutConfig } from "../config";
import {
  leftCircleTitle,
  mapBoxSets,
  rightCircleTitle,
  whiteOnBars,
} from "../doubleFaced";
import * as backBase from "./back/regular";
import * as backMasks from "./back/regular/masks";
import * as backTall from "./back/tall";
import * as backTallMasks from "./back/tall/masks";
import * as frontBase from "./front/regular";
import * as frontMasks from "./front/regular/masks";
import * as frontTall from "./front/tall";
import * as frontTallMasks from "./front/tall/masks";
import * as backIcons from "./icons/back";
import * as frontIcons from "./icons/front";
import originIcon from "./icons/originBack/originpwdfc.png";
import * as originBase from "./originBack/regular";
import * as originMasks from "./originBack/regular/masks";
import * as originTall from "./originBack/tall";
import * as originTallMasks from "./originBack/tall/masks";

const { frameAssets } = planeswalkerLayoutConfig;

const front = mapBoxSets(leftCircleTitle);
const back = mapBoxSets((boxes) => whiteOnBars(rightCircleTitle(boxes)));

export const transformPlaneswalkerLayoutConfig: LayoutConfig = {
  ...planeswalkerLayoutConfig,
  ...front,
  frameAssets: {
    ...frameAssets,
    base: frontBase,
    tall: frontTall,
    dfcIconSet: frontIcons,
  },
  masks: frontMasks,
  tallMasks: frontTallMasks,
  backBoxes: back.boxes,
  backTwoAbilityBoxes: back.twoAbilityBoxes,
  backTallBoxes: back.tallBoxes,
  backFrameAssets: {
    ...frameAssets,
    base: backBase,
    tall: backTall,
    dfcIconSet: backIcons,
  },
  backMasks,
  backTallMasks,
};

/**
 * Planeswalkers that were a creature first, as Magic Origins and Core Set 2019
 * print them (Jace, Telepath Unbound). Their backs have the light bars of a
 * front, and the circle at the same end. Every other back is dark, whatever is
 * on its front.
 */
export const originTransformPlaneswalkerLayoutConfig: LayoutConfig = {
  ...transformPlaneswalkerLayoutConfig,
  backBoxes: front.boxes,
  backTwoAbilityBoxes: front.twoAbilityBoxes,
  backTallBoxes: front.tallBoxes,
  backFrameAssets: {
    ...frameAssets,
    base: originBase,
    tall: originTall,
    dfcIconSet: { originpwdfc: originIcon },
  },
  backMasks: originMasks,
  backTallMasks: originTallMasks,
};

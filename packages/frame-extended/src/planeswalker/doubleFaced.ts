import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";
import {
  mdfcPlaneswalkerLayoutConfig,
  originTransformPlaneswalkerLayoutConfig,
  transformPlaneswalkerLayoutConfig,
} from "@cardanvil/frame-m15/extend";

import { extendedPlaneswalkerLayoutConfig, planeswalkerBoxes } from "./config";
import * as mdfcBackBase from "./mdfc/back/regular";
import * as mdfcBackTall from "./mdfc/back/tall";
import * as mdfcFrontBase from "./mdfc/front/regular";
import * as mdfcMasks from "./mdfc/front/regular/masks";
import * as mdfcFrontTall from "./mdfc/front/tall";
import * as mdfcTallMasks from "./mdfc/front/tall/masks";
import * as backBase from "./transform/back/regular";
import * as backMasks from "./transform/back/regular/masks";
import * as backTall from "./transform/back/tall";
import * as backTallMasks from "./transform/back/tall/masks";
import * as frontBase from "./transform/front/regular";
import * as frontMasks from "./transform/front/regular/masks";
import * as frontTall from "./transform/front/tall";
import * as frontTallMasks from "./transform/front/tall/masks";
import * as originBase from "./transform/originBack/regular";
import * as originMasks from "./transform/originBack/regular/masks";
import * as originTall from "./transform/originBack/tall";
import * as originTallMasks from "./transform/originBack/tall/masks";

const extended = extendedPlaneswalkerLayoutConfig;

type Assets = LayoutConfig["frameAssets"];
type Masks = LayoutConfig["masks"];

/** One face's art: its regular and tall frames, and the masks that cut them. */
interface Face {
  base: Assets["base"];
  tall: Assets["tall"];
  masks: Masks;
  tallMasks: Masks;
}

/**
 * M15's boxes for a face, on Extended's bars. The collector info is left to
 * the frame's defaults, as the regular planeswalker's is.
 */
const faceBoxes = (boxes: CardBoxes): CardBoxes =>
  planeswalkerBoxes(omit(boxes, ["collectorInfo"]));

/** The icons and the badge M15 draws on a face, over Extended's own art. */
const faceAssets = (from: Assets | undefined, face: Face): Assets => ({
  ...extended.frameAssets,
  base: face.base,
  tall: face.tall,
  dfcIconSet: from?.dfcIconSet,
  dfcIconColorSet: from?.dfcIconColorSet,
  flipside: from?.flipside,
});

/**
 * An M15 double-faced planeswalker as Extended draws a regular one. None has
 * been printed: the see-through bars and the cut are Extended's, and the
 * circle, the notch and the lower edge are where M15 has them.
 */
const doubleFaced = (
  m15: LayoutConfig,
  front: Face,
  back: Face,
): LayoutConfig => ({
  ...extended,
  boxes: faceBoxes(m15.boxes),
  ...(m15.twoAbilityBoxes && {
    twoAbilityBoxes: faceBoxes(m15.twoAbilityBoxes),
  }),
  ...(m15.tallBoxes && { tallBoxes: faceBoxes(m15.tallBoxes) }),
  ...(m15.backBoxes && { backBoxes: faceBoxes(m15.backBoxes) }),
  ...(m15.backTwoAbilityBoxes && {
    backTwoAbilityBoxes: faceBoxes(m15.backTwoAbilityBoxes),
  }),
  ...(m15.backTallBoxes && { backTallBoxes: faceBoxes(m15.backTallBoxes) }),
  ...(extended.planeswalkerConfig && {
    planeswalkerConfig: {
      ...extended.planeswalkerConfig,
      loyaltyReserve: m15.planeswalkerConfig?.loyaltyReserve,
    },
  }),
  frameAssets: faceAssets(m15.frameAssets, front),
  masks: front.masks,
  tallMasks: front.tallMasks,
  backFrameAssets: faceAssets(m15.backFrameAssets, back),
  backMasks: back.masks,
  backTallMasks: back.tallMasks,
});

const transformFront: Face = {
  base: frontBase,
  tall: frontTall,
  masks: frontMasks,
  tallMasks: frontTallMasks,
};

export const extendedTransformPlaneswalkerLayoutConfig = doubleFaced(
  transformPlaneswalkerLayoutConfig,
  transformFront,
  {
    base: backBase,
    tall: backTall,
    masks: backMasks,
    tallMasks: backTallMasks,
  },
);

/** Magic Origins' backs, whose bars are light and have the circle at the left. */
export const extendedOriginTransformPlaneswalkerLayoutConfig = doubleFaced(
  originTransformPlaneswalkerLayoutConfig,
  transformFront,
  {
    base: originBase,
    tall: originTall,
    masks: originMasks,
    tallMasks: originTallMasks,
  },
);

// The two modal faces have the same outline.
export const extendedMdfcPlaneswalkerLayoutConfig = doubleFaced(
  mdfcPlaneswalkerLayoutConfig,
  {
    base: mdfcFrontBase,
    tall: mdfcFrontTall,
    masks: mdfcMasks,
    tallMasks: mdfcTallMasks,
  },
  {
    base: mdfcBackBase,
    tall: mdfcBackTall,
    masks: mdfcMasks,
    tallMasks: mdfcTallMasks,
  },
);

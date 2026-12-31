import {
  borderlessNormalLayoutConfig,
  borderlessTransformLayoutConfig,
} from "@cardanvil/frame-borderless/extend";
import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";
import {
  adventureLayoutConfig,
  levelerLayoutConfig,
  mdfcLayoutConfig,
  mutateLayoutConfig,
  normalLayoutConfig,
  omenLayoutConfig,
  prepareLayoutConfig,
  prototypeLayoutConfig,
  stationLayoutConfig,
  transformLayoutConfig,
} from "@cardanvil/frame-m15/extend";

import modalMask from "./doubleFaced/modal.png";
import modalOverlay from "./doubleFaced/modalOverlay.png";
import transformBackMask from "./doubleFaced/transformBack.png";
import transformBackOverlay from "./doubleFaced/transformBackOverlay.png";
import transformFrontMask from "./doubleFaced/transformFront.png";
import transformFrontOverlay from "./doubleFaced/transformFrontOverlay.png";
import extendedMask from "./extended.png";
import extendedOverlay from "./extendedOverlay.png";
import legendaryMask from "./legendary.png";

type Crown = LayoutConfig["frameAssets"]["crown"];

/**
 * How far below M15's the type line sits. Print is not of one mind: of 42
 * printings since late 2023, 8 have it where M15's is, 12 some 20 px lower,
 * and the rest between, most often about 9 px lower.
 */
const TYPE_LOWER = 9;

/** M15's boxes, with the art out to the sides and the type on a dark bar. */
const extendedBoxes = (boxes: CardBoxes): CardBoxes => ({
  ...boxes,
  art: { x: 0, y: 412, width: 3264, height: 2344 },
  // On every card, so nothing M15 changes the color of its type for applies.
  type: {
    ...omit(boxes.type, ["overrides"]),
    y: boxes.type.y + TYPE_LOWER,
    color: "white",
  },
});

/**
 * M15's art under `overlay`: the see-through type bar, and the shadow the name
 * bar casts on the art, which follows the bar's own outline.
 */
const extendedAssets = (
  frameAssets: LayoutConfig["frameAssets"],
  crown: Crown,
  overlay: string,
): LayoutConfig["frameAssets"] => ({
  ...frameAssets,
  crown,
  extendedOverlay: overlay,
});

/**
 * The cuts of a layout's frame: beside the art as `extended` has it, and, under a
 * crown's ends, what is left there of the frame's sides. Print shows the art there
 * on a legendary card, and the sides on any other.
 */
const extendedMasks = (
  masks: LayoutConfig["masks"],
  extended: string,
): LayoutConfig["masks"] => ({ ...masks, extended, legendary: legendaryMask });

// The colorless and devoid frames are see-through, and the art runs behind all
// of them.
const seeThroughArt = { x: 0, y: 240, width: 3264, height: 3800 };

// The M15 frame is cut away beside the art, down to its name bar. Its crown is
// Borderless's, which has no side pieces to hang over the cut.
const shared = {
  colorArtOverrides: { c: seeThroughArt },
  crownConfig: { x: 224, y: 215, nyxInsertY: 216 },
} satisfies Partial<LayoutConfig>;

/** An M15 layout with the regular name and type bars, cut as print cuts it. */
const extendedLayout = (m15: LayoutConfig): LayoutConfig => ({
  ...m15,
  ...shared,
  devoidArt: seeThroughArt,
  boxes: extendedBoxes(m15.boxes),
  frameAssets: extendedAssets(
    m15.frameAssets,
    borderlessNormalLayoutConfig.frameAssets.crown,
    extendedOverlay,
  ),
  masks: extendedMasks(m15.masks, extendedMask),
});

export const extendedLayoutConfig = extendedLayout(normalLayoutConfig);

export const extendedAdventureLayoutConfig = extendedLayout(
  adventureLayoutConfig,
);

export const extendedOmenLayoutConfig = extendedLayout(omenLayoutConfig);

export const extendedPrepareLayoutConfig = extendedLayout(prepareLayoutConfig);

export const extendedPrototypeLayoutConfig = extendedLayout(
  prototypeLayoutConfig,
);

export const extendedLevelerLayoutConfig = extendedLayout(levelerLayoutConfig);

// The art shows through the top of its text box as well.
export const extendedMutateLayoutConfig: LayoutConfig = (() => {
  const layout = extendedLayout(mutateLayoutConfig);
  const art = { x: 0, y: 412, width: 3264, height: 2867 };
  return { ...layout, boxes: { ...layout.boxes, art } };
})();

// Its frame is see-through whatever its color, so the art runs behind it all.
export const extendedStationLayoutConfig: LayoutConfig = (() => {
  const layout = extendedLayout(stationLayoutConfig);
  return { ...layout, boxes: { ...layout.boxes, art: seeThroughArt } };
})();

const transform = transformLayoutConfig;
const transformCrown = borderlessTransformLayoutConfig.frameAssets.crown;

export const extendedTransformLayoutConfig: LayoutConfig = {
  ...transform,
  ...shared,
  boxes: extendedBoxes(transform.boxes),
  frameAssets: extendedAssets(
    transform.frameAssets,
    transformCrown,
    transformFrontOverlay,
  ),
  // Cut round the circle at the left end of the name bar, and on the back at
  // the right.
  masks: extendedMasks(transform.masks, transformFrontMask),
  ...(transform.backBoxes && { backBoxes: extendedBoxes(transform.backBoxes) }),
  ...(transform.backFrameAssets && {
    backFrameAssets: extendedAssets(
      transform.backFrameAssets,
      borderlessTransformLayoutConfig.backFrameAssets?.crown,
      transformBackOverlay,
    ),
  }),
  backMasks: extendedMasks(transform.backMasks, transformBackMask),
  compositeMasks: { ...transform.compositeMasks, extended: extendedMask },
};

const modal = mdfcLayoutConfig;

export const extendedMdfcLayoutConfig: LayoutConfig = {
  ...modal,
  ...shared,
  devoidArt: seeThroughArt,
  boxes: extendedBoxes(modal.boxes),
  frameAssets: extendedAssets(modal.frameAssets, transformCrown, modalOverlay),
  // Cut round the pointed circle, which both faces have at the left.
  masks: extendedMasks(modal.masks, modalMask),
  ...(modal.backBoxes && { backBoxes: extendedBoxes(modal.backBoxes) }),
  ...(modal.backFrameAssets && {
    backFrameAssets: extendedAssets(
      modal.backFrameAssets,
      transformCrown,
      modalOverlay,
    ),
  }),
  backMasks: extendedMasks(modal.backMasks, modalMask),
  compositeMasks: { ...modal.compositeMasks, extended: extendedMask },
};

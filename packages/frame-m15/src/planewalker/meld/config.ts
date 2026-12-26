import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { planeswalkerLayoutConfig } from "../config";
import { mapBoxSets, whiteOnBars } from "../doubleFaced";
import * as base from "./regular";
import * as tall from "./tall";
import * as tallMasks from "./tall/masks";
import abilitiesTallMask from "./tall/masks/abilities.png";
import nicknameTallMask from "./tall/masks/nickname.png";

// The planeswalker two meld cards make (Urza, Planeswalker): the dark bars of a
// back, and the art to the edges of the frame, with no line down its sides.

const { frameAssets, masks, planeswalkerConfig } = planeswalkerLayoutConfig;
const { planeswalker } = frameAssets;

const seeThrough = { x: 238, y: 240, width: 2784, height: 3800 };

// Each half of the card is printed on the back of one of its parts, so its type
// line starts under the middle of it, lower than on another tall planeswalker.
const TALL_TYPE_LOWERED = 100;

const lowered = <T extends { y: number }>(box: T): T => ({
  ...box,
  y: box.y + TALL_TYPE_LOWERED,
});

const { boxes, twoAbilityBoxes, tallBoxes } = mapBoxSets((set): CardBoxes => ({
  ...whiteOnBars(set),
  art: seeThrough,
}));

export const meldPlaneswalkerLayoutConfig: LayoutConfig = {
  ...omit(planeswalkerLayoutConfig, ["colorArtOverrides"]),
  boxes,
  twoAbilityBoxes,
  tallBoxes: {
    ...tallBoxes,
    type: lowered(tallBoxes.type),
    setSymbol: lowered(tallBoxes.setSymbol),
    ...(tallBoxes.abilities && {
      abilities: {
        ...lowered(tallBoxes.abilities),
        height: tallBoxes.abilities.height - TALL_TYPE_LOWERED,
        // 5.5 pt, for its text to fit the shorter box as it does in print.
        fontSize: 68.75,
      },
    }),
  },
  frameAssets: {
    ...frameAssets,
    base,
    tall,
    ...(planeswalker && {
      planeswalker: {
        ...planeswalker,
        masks: { ...planeswalker.masks, tall: abilitiesTallMask },
        colorlessNicknameMasks: {
          ...planeswalker.colorlessNicknameMasks,
          tall: nicknameTallMask,
        },
      },
    }),
  },
  masks,
  tallMasks,
  // Urza's five abilities have badges about two thirds the size of others'.
  ...(planeswalkerConfig && {
    planeswalkerConfig: {
      ...planeswalkerConfig,
      tallBadgeScale: 0.65,
      // Under the tall box's 68.75, or its text could never shrink to fit.
      minFontSize: 50,
    },
  }),
};

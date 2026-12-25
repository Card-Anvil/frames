import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { planeswalkerLayoutConfig } from "../config";
import { mapBoxSets, whiteOnBars } from "../doubleFaced";
import * as base from "./regular";
import * as tall from "./tall";

// The planeswalker two meld cards make (Urza, Planeswalker): the dark bars of a
// back, and the art to the edges of the frame, with no line down its sides.

const { frameAssets, masks, tallMasks } = planeswalkerLayoutConfig;

const seeThrough = { x: 238, y: 240, width: 2784, height: 3800 };

const { boxes, twoAbilityBoxes, tallBoxes } = mapBoxSets((set): CardBoxes => ({
  ...whiteOnBars(set),
  art: seeThrough,
}));

export const meldPlaneswalkerLayoutConfig: LayoutConfig = {
  ...omit(planeswalkerLayoutConfig, ["colorArtOverrides"]),
  boxes,
  twoAbilityBoxes,
  tallBoxes,
  frameAssets: { ...frameAssets, base, tall },
  masks,
  tallMasks,
};

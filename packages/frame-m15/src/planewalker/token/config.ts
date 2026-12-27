import type { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { seeThroughArt } from "../../regular/config";
import { planeswalkerLayoutConfig } from "../config";
import * as base from "./regular";
import * as masks from "./regular/masks";
import * as tall from "./tall";
import * as tallMasks from "./tall/masks";

// A planeswalker token (Jace, from Reality Fracture): a token's art and name
// bar above, and a planeswalker's type bar, abilities and loyalty below. The
// name bar sits where a token's does, 68 px under a planeswalker's.

const asToken = (boxes: CardBoxes): CardBoxes => ({
  ...boxes,
  art: seeThroughArt,
  title: {
    x: 390,
    y: 373,
    width: 2484,
    height: 172,
    fontSize: 129,
    textAlign: "center",
    fontFamily: "Beleren Small Caps",
    color: "white",
    overrides: [{ when: { frameColor: "w" }, style: { color: "black" } }],
  },
});

const { boxes, tallBoxes, twoAbilityBoxes, frameAssets, ...rest } =
  planeswalkerLayoutConfig;

export const tokenPlaneswalkerLayoutConfig: LayoutConfig = {
  ...rest,
  boxes: asToken(boxes),
  ...(tallBoxes && { tallBoxes: asToken(tallBoxes) }),
  ...(twoAbilityBoxes && { twoAbilityBoxes: asToken(twoAbilityBoxes) }),
  frameAssets: { ...frameAssets, base, tall },
  masks: { ...rest.masks, ...masks },
  tallMasks: { ...rest.tallMasks, ...tallMasks },
};

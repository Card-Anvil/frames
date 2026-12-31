import type { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { seeThroughArt } from "../../regular/config";
import { planeswalkerLayoutConfig } from "../config";
import * as base from "./regular";
import * as masks from "./regular/masks";
import colorlessNicknameRegularMask from "./regular/masks/nickname.webp";
import * as tall from "./tall";
import * as tallMasks from "./tall/masks";
import colorlessNicknameTallMask from "./tall/masks/nickname.webp";

// A planeswalker token (Jace, from Reality Fracture): a token's art and name
// bar above, and a planeswalker's type bar, abilities and loyalty below. The
// name bar sits where a token's does, 68 px under a planeswalker's, and what
// goes with the bar does too: a nickname's banner, and a cost someone gives it.

const LOWER = 68;

const lowered = <Box extends { y: number }>(box: Box): Box => ({
  ...box,
  y: box.y + LOWER,
});

const asToken = (boxes: CardBoxes): CardBoxes => ({
  ...boxes,
  art: seeThroughArt,
  mana: lowered(boxes.mana),
  ...(boxes.nicknameTitle && { nicknameTitle: lowered(boxes.nicknameTitle) }),
  title: {
    x: 390,
    y: 372,
    width: 2484,
    height: 172,
    fontSize: 131.5,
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
  ...(rest.nicknameConfig && { nicknameConfig: lowered(rest.nicknameConfig) }),
  frameAssets: {
    ...frameAssets,
    base,
    tall,
    ...(frameAssets.planeswalker && {
      planeswalker: {
        ...frameAssets.planeswalker,
        colorlessNicknameMasks: {
          regular: colorlessNicknameRegularMask,
          tall: colorlessNicknameTallMask,
        },
      },
    }),
  },
  masks: { ...rest.masks, ...masks },
  tallMasks: { ...rest.tallMasks, ...tallMasks },
};

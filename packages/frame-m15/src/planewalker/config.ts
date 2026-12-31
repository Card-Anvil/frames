import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import abilityZero from "./abilities/0.png";
import * as abilityMasks from "./abilities/masks";
// Import planeswalker ability assets
import abilityMinus from "./abilities/minus.png";
import abilityPlus from "./abilities/plus.png";
import abilitySeparator from "./abilities/separator.png";
import abilityStartingLoyalty from "./abilities/startingLoyalty.png";
import { printedColorIndicator } from "../regular/config";
import * as nickname from "./nickname";
// Regular frames (3-ability) + tall frames (4-ability)
import * as base from "./regular";
import * as masks from "./regular/masks";
import colorlessNicknameRegularMask from "./regular/masks/nickname.png";
import * as tall from "./tall";
import * as tallMasks from "./tall/masks";
import colorlessNicknameTallMask from "./tall/masks/nickname.png";

// Loyalty icons and the ability separator. Other frames draw the same ones, so
// they are exported through `extend` rather than copied.
export const planeswalkerAbilityIcons = {
  plus: abilityPlus,
  minus: abilityMinus,
  zero: abilityZero,
  separator: abilitySeparator,
  startingLoyalty: abilityStartingLoyalty,
};

// Shared non-ability box definitions (3264x4440 canvas)
const sharedBoxes = {
  art: {
    x: 340,
    y: 550,
    width: 2585,
    height: 3420,
  },
  mana: {
    x: 370,
    y: 310,
    width: 2539,
    height: 172,
    fontSize: 45,
  },
  // From the same x as an ordinary card's name, its baseline at y 452.
  title: {
    x: 396,
    y: 323,
    width: 2514,
    height: 172,
    fontSize: 120,
  },
  nicknameTitle: {
    x: 580,
    y: 536,
    width: 2106,
    height: 140,
    fontSize: 66,
    color: "white",
  },
  collectorInfo: {
    x: 333,
    y: 4039,
    width: 2200,
    height: 200,
    fontSize: 50,
    color: "white",
    letterSpacing: 7.5,
  },
};

/**
 * A type line in the bar whose text sits at `y`. Printed planeswalkers set it
 * a touch smaller than other cards' type lines (7.9 pt), from an ordinary
 * card's x, with its baseline at y 2632, or 2352 in the tall frame.
 */
const typeAt = (y: number) => ({
  x: 396,
  y,
  width: 2474,
  height: 144,
  fontSize: 99,
});

// Boxes for 2-ability planeswalkers (normal frame, larger ability font). Each
// abilities box's `fontSize` is the largest its text is set at, in quarter
// printed points (3.125 here), as on printed cards: 9, 8.75 and 6.75 pt.
const boxes2: CardBoxes = {
  ...sharedBoxes,
  type: typeAt(2524),
  setSymbol: {
    x: 2506,
    y: 2510,
    width: 374,
    height: 170,
  },
  abilities: {
    x: 490,
    y: 2755,
    width: 2415,
    height: 1210,
    fontSize: 112.5,
  },
  startingLoyalty: {
    x: 2540,
    y: 3820,
    width: 450,
    height: 293,
    fontSize: 150,
  },
};

// Boxes for 3-ability planeswalkers (normal frame)
const boxes3: CardBoxes = {
  ...sharedBoxes,
  type: typeAt(2524),
  setSymbol: {
    x: 2506,
    y: 2510,
    width: 374,
    height: 170,
  },
  abilities: {
    x: 490,
    y: 2755,
    width: 2415,
    height: 1210,
    fontSize: 109.375,
  },
  startingLoyalty: {
    x: 2540,
    y: 3820,
    width: 450,
    height: 293,
    fontSize: 150,
  },
};

// Boxes for 4-ability planeswalkers (tall frame)
const boxes4: CardBoxes = {
  ...sharedBoxes,
  type: typeAt(2244),
  setSymbol: {
    x: 2506,
    y: 2225,
    width: 374,
    height: 170,
  },
  abilities: {
    x: 490,
    y: 2475,
    width: 2415,
    height: 1490,
    fontSize: 84.375,
  },
  startingLoyalty: {
    x: 2540,
    y: 3820,
    width: 450,
    height: 293,
    fontSize: 150,
  },
};

export const planeswalkerLayoutConfig: LayoutConfig = {
  boxes: boxes3,
  colorIndicator: printedColorIndicator,
  tallBoxes: boxes4,
  twoAbilityBoxes: boxes2,
  frameAssets: {
    base,
    tall,
    nickname,
    planeswalker: {
      ...planeswalkerAbilityIcons,
      masks: abilityMasks,
      colorlessNicknameMasks: {
        regular: colorlessNicknameRegularMask,
        tall: colorlessNicknameTallMask,
      },
    },
  },
  masks,
  tallMasks,
  planeswalkerConfig: {
    abilitySpacing: 0.005,
    separatorHeight: 61 / 4440, // SEPARATOR_PIXEL_HEIGHT (61px) normalized to card height (4440px)
    textPaddingX: 188,
    staticTextPaddingX: 50,
    // Printed planeswalkers break their ability lines at about x = 2846.
    textPaddingRight: 59,
  },
  colorArtOverrides: {
    c: { x: 238, y: 240, width: 2784, height: 3800 }, // your colorless art bounds here
  },
  nicknameConfig: {
    x: 428,
    y: 528,
  },
};

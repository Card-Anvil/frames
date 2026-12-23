import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";
import { planeswalkerAbilityIcons } from "@cardanvil/frame-m15/extend";

import { borderlessColorIndicator } from "../regular/config";
import * as abilityMasks from "./abilities/masks";
import * as nickname from "./nickname";
// Regular frames (3-ability) + tall frames (4-ability)
import * as base from "./regular";
import * as masks from "./regular/masks";
import * as tall from "./tall";
import * as tallMasks from "./tall/masks";

// Black's bars are dark and see-through, so what is on them is set in white.
// Every other color's are light.
const barText = {
  overrides: [{ when: { frameColor: "b" }, style: { color: "white" } }],
} satisfies Partial<CardBoxes["title"]>;

// Shared non-ability box definitions (3264x4440 canvas). The title, type and
// ability boxes sit where M15's do, so their text boxes carry over; collector
// info comes from the frame's defaults like every other Borderless layout.
const sharedBoxes = {
  // Full bleed: the art fills the whole sheet.
  art: {
    x: 0,
    y: 0,
    width: 3264,
    height: 4440,
  },
  mana: {
    x: 370,
    y: 310,
    width: 2539,
    height: 172,
    fontSize: 45,
  },
  title: {
    x: 370,
    y: 320,
    width: 2540,
    height: 172,
    fontSize: 120,
    ...barText,
  },
  nicknameTitle: {
    x: 580,
    y: 536,
    width: 2106,
    height: 140,
    fontSize: 66,
    color: "white",
  },
};

// The regular (2- and 3-ability) frame's type line and ability box.
const regularBoxes = {
  ...sharedBoxes,
  type: {
    x: 370,
    y: 2537,
    width: 2500,
    height: 144,
    fontSize: 110,
    ...barText,
  },
  setSymbol: {
    x: 2506,
    y: 2510,
    width: 374,
    height: 170,
  },
  startingLoyalty: {
    x: 2540,
    y: 3820,
    width: 450,
    height: 293,
    fontSize: 150,
  },
};
const regularAbilities = {
  x: 490,
  y: 2755,
  width: 2415,
  height: 1210,
};

// Boxes for 2-ability planeswalkers (normal frame, larger ability font). Each
// abilities box's `fontSize` is the largest its text is set at, in quarter
// printed points (3.125 here), as on printed cards: 9, 8.75 and 6.75 pt.
const boxes2: CardBoxes = {
  ...regularBoxes,
  abilities: { ...regularAbilities, fontSize: 112.5 },
};

// Boxes for 3-ability planeswalkers (normal frame)
const boxes3: CardBoxes = {
  ...regularBoxes,
  abilities: { ...regularAbilities, fontSize: 109.375 },
};

// Boxes for 4-ability planeswalkers (tall frame)
const boxes4: CardBoxes = {
  ...regularBoxes,
  type: {
    x: 370,
    y: 2245,
    width: 2500,
    height: 144,
    fontSize: 110,
    ...barText,
  },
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
};

export const borderlessPlaneswalkerLayoutConfig: LayoutConfig = {
  boxes: boxes3,
  colorIndicator: borderlessColorIndicator,
  tallBoxes: boxes4,
  twoAbilityBoxes: boxes2,
  frameAssets: {
    base,
    tall,
    nickname,
    planeswalker: {
      ...planeswalkerAbilityIcons,
      masks: abilityMasks,
    },
  },
  masks,
  tallMasks,
  // Unlike Borderless's other layouts, a hybrid planeswalker's colorless wash
  // covers its type line as well as its title.
  hybridTitleMask: "titleAndType",
  planeswalkerConfig: {
    abilitySpacing: 0.005,
    separatorHeight: 61 / 4440, // SEPARATOR_PIXEL_HEIGHT (61px) normalized to card height (4440px)
    textPaddingX: 188,
    staticTextPaddingX: 50,
    // Printed planeswalkers break their ability lines at about x = 2846.
    textPaddingRight: 59,
  },
  // The nickname banners are trimmed (`frame-kit trim --shared`); this is
  // where they sit on the sheet.
  nicknameConfig: {
    x: 379,
    y: 524,
  },
};

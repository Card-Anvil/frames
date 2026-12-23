import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { planeswalkerLayoutConfig } from "../config";
import { leftCircleTitle, mapBoxSets, whiteOnBars } from "../doubleFaced";
import * as backBase from "./back/regular";
import * as backMasks from "./back/regular/masks";
import * as backTall from "./back/tall";
import * as backTallMasks from "./back/tall/masks";
import * as backFlipsideBadge from "./flipside/back";
import * as frontFlipsideBadge from "./flipside/front";
import * as frontBase from "./front/regular";
import * as frontMasks from "./front/regular/masks";
import * as frontTall from "./front/tall";
import * as frontTallMasks from "./front/tall/masks";
import * as backIcons from "./icons/back";
import * as frontIcons from "./icons/front";

const { frameAssets, planeswalkerConfig } = planeswalkerLayoutConfig;

/**
 * The foot of the abilities box that the badge naming the other face covers,
 * and a little over it. The abilities are laid out above this, and the last
 * one's band still runs down behind the badge, as printed.
 */
const badgeReserve = 152;

// Both faces have the pointed circle at the left end of the title bar, and the
// badge.
const withBadge = (set: CardBoxes): CardBoxes => ({
  ...leftCircleTitle(set),
  flipsideType: {
    x: 336,
    y: 3843,
    width: 1300,
    height: 160,
    fontSize: 70,
    color: "white",
  },
  flipsideManaCost: {
    x: 376,
    y: 3859,
    width: 1050,
    height: 110,
    fontSize: 20,
    color: "white",
    textAlign: "right",
    shadow: false,
  },
  // Where the other face is a land, which has no mana cost, its mana ability.
  flipsideRules: {
    x: 376,
    y: 3859,
    width: 1050,
    height: 110,
    fontSize: 70,
    color: "white",
    textAlign: "right",
  },
});

// The front's badge, which the back shows, is light.
const blackOnBadge = (set: CardBoxes): CardBoxes => ({
  ...set,
  ...(set.flipsideType && {
    flipsideType: { ...set.flipsideType, color: "black" },
  }),
  ...(set.flipsideRules && {
    flipsideRules: { ...set.flipsideRules, color: "black" },
  }),
});

const front = mapBoxSets(withBadge);
const back = mapBoxSets((set) => blackOnBadge(whiteOnBars(set)), front);

export const mdfcPlaneswalkerLayoutConfig: LayoutConfig = {
  ...planeswalkerLayoutConfig,
  ...front,
  frameAssets: {
    ...frameAssets,
    base: frontBase,
    tall: frontTall,
    dfcIconColorSet: frontIcons,
    // In the back face's color.
    flipside: frontFlipsideBadge,
  },
  ...(planeswalkerConfig && {
    planeswalkerConfig: { ...planeswalkerConfig, loyaltyReserve: badgeReserve },
  }),
  masks: frontMasks,
  tallMasks: frontTallMasks,
  backBoxes: back.boxes,
  backTwoAbilityBoxes: back.twoAbilityBoxes,
  backTallBoxes: back.tallBoxes,
  backFrameAssets: {
    ...frameAssets,
    base: backBase,
    tall: backTall,
    dfcIconColorSet: backIcons,
    // In the front face's color.
    flipside: backFlipsideBadge,
  },
  backMasks,
  backTallMasks,
};

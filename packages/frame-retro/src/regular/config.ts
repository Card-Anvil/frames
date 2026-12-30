import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import * as base from "./base";
import * as icons from "./icons";
import * as land from "./land";
import * as masks from "./masks";

// Text box boundaries for the normal Retro frame (3264x4440 canvas).
//
// Copied from M15's boxes as a starting point — the retro art was authored
// against the same canvas size, but these coordinates have not been tuned to
// its actual pinlines/text windows yet.
const boxes: CardBoxes = {
  art: {
    x: 486,
    y: 553,
    width: 2296,
    height: 1842,
  },
  mana: {
    x: 450,
    y: 332,
    width: 2443,
    height: 180,
    fontSize: 55,
    shadow: false,
  },
  title: {
    x: 470,
    y: 349,
    width: 2540,
    height: 172,
    fontFamily: "Goudy Medieval",
    color: "white",
    fontSize: 124,
    shadow: true,
    shadowOffsetX: 5,
    shadowOffsetY: 7,
    letterSpacing: 1.8,
  },
  type: {
    x: 458,
    y: 2458,
    width: 2500,
    height: 144,
    fontFamily: "MPlantin",
    color: "white",
    fontSize: 98,
    shadow: true,
    shadowOffsetX: 5,
    shadowOffsetY: 7,
  },
  setSymbol: {
    x: 2510,
    y: 2446,
    width: 300,
    height: 158,
  },
  rules: {
    x: 520,
    y: 2680,
    width: 2230,
    height: 1110,
    fontSize: 116,
  },
  pt: {
    x: 2310,
    y: 3826,
    width: 530,
    height: 260,
    color: "white",
    fontSize: 130,
    shadow: true,
    shadowOffsetX: 7,
    shadowOffsetY: 7,
    textAlign: "right",
    letterSpacing: 6,
  },
  ptImage: {
    x: 2429,
    y: 3826,
  },
};

/**
 * The `multicolorFrame` setting's options, as the dropdown shows them.
 *
 * - Default: hybrids and two-color artifacts are halved between their colors,
 *   every other multicolor card is gold.
 * - Split Frame: every two-color card is halved.
 * - Gold Frame: every multicolor card is gold.
 */
export const multicolorFrameOptions = {
  default: "Default",
  split: "Split Frame",
  gold: "Gold Frame",
} as const;

/** A card of exactly two colors, whatever else it is: a hybrid, an artifact, a land. */
const twoColors = { 1: ["w", "u", "b", "r", "g"] } as const;

export const regularLayoutConfig: LayoutConfig = {
  boxes,
  frameAssets: {
    base,
    land,
    tombstoneIcon: icons.tombstone,
  },
  masks,
  // The colorless frame's window ends 14px lower than the others'.
  colorArtOverrides: { c: { x: 486, y: 553, width: 2296, height: 1856 } },
  sectionColors: [
    // Split Frame: every two-color card, hybrids too, is halved. A pair as
    // `base` halves it.
    {
      sections: ["base"],
      color: { from: "pinlines" },
      when: {
        settings: { multicolorFrame: multicolorFrameOptions.split },
        pinlines: twoColors,
      },
    },
    // Gold Frame: every two-color card, hybrids too, is gold.
    {
      sections: ["base"],
      color: "m",
      when: {
        settings: { multicolorFrame: multicolorFrameOptions.gold },
        pinlines: twoColors,
      },
    },
    // Retro frames print a two-color card on plain gold. With no pinlines mask
    // it would otherwise be halved into its two colors; hybrids still are.
    {
      sections: ["base"],
      color: "m",
      when: { frameColor: "m", hybrid: false },
    },
  ],
};

/**
 * Where a transform card's back has its arrow, the mana cost's end of the name
 * bar, and the room a name keeps before it.
 */
const BACK_ARROW_LEFT = 2820;
const NAME_TO_ARROW = 50;

/**
 * A transform card, as Innistrad Remastered prints them in this frame: the
 * same frame on both faces, with an arrow beside the name. It points up on the
 * front, left of the name, and down on the back, where the mana cost would be.
 * The name stays where it is on any other card.
 */
export const transformLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  frameAssets: {
    ...regularLayoutConfig.frameAssets,
    // The one icon, whichever a card's `frame_effects` name.
    dfcIconSet: { convertdfc: icons.arrowUp },
    // A disturb card's front has a smaller arrow over a smaller tombstone.
    tombstoneIcon: icons.arrowUpTombstone,
  },
  backFrameAssets: {
    base,
    land,
    dfcIconSet: { convertdfc: icons.arrowDown },
  },
  backBoxes: {
    ...boxes,
    // No cost to stop the name short of the arrow.
    title: {
      ...boxes.title,
      width: BACK_ARROW_LEFT - NAME_TO_ARROW - boxes.title.x,
    },
  },
};

/**
 * A modal double-faced card, which no set has printed in this frame: a
 * transform card's arrows, both left of the name. The back has a mana cost of
 * its own where a transform card's back has its arrow.
 */
export const modalLayoutConfig: LayoutConfig = {
  ...transformLayoutConfig,
  backFrameAssets: {
    base,
    land,
    dfcIconSet: { convertdfc: icons.arrowDownLeft },
  },
  backBoxes: boxes,
};

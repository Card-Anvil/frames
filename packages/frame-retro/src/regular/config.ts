import {
  CardBoxes,
  ColorSet,
  LayoutConfig,
  TemplateSettingsConfig,
} from "@cardanvil/frame-kit";

import * as base from "./base";
import * as icons from "./icons";
import * as land from "./land";
import * as masks from "./masks";

/** The rules box. A modal card has a shorter one, over the plate for its other face. */
const rules = {
  x: 515,
  y: 2680,
  width: 2235,
  height: 1110,
  fontSize: 112.5,
};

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
  // As the retro printings since 2024 (Ravnica Remastered, Innistrad
  // Remastered) have them: the name from x 479 on a baseline at y 473, the
  // type line at 8 pt from x 451 on one at 2565, rules of 9 pt at the most
  // from x 515, and the power and toughness centered on x 2746.
  title: {
    x: 479,
    y: 353,
    width: 2531,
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
    x: 451,
    y: 2449.5,
    width: 2507,
    height: 144,
    fontFamily: "MPlantin",
    color: "white",
    fontSize: 101,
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
  rules,
  pt: {
    x: 2484,
    y: 3823.5,
    width: 530,
    height: 260,
    color: "white",
    fontSize: 122,
    shadow: true,
    shadowOffsetX: 7,
    shadowOffsetY: 7,
    textAlign: "center",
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
  // Given, so the dot keeps its size whatever the type line is set at: the
  // default takes it from the type box's `fontSize`.
  colorIndicator: { size: 100 },
  frameAssets: {
    base,
    land,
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
 * A card with one face: the regular frame, and the tombstone of a card that
 * works from the graveyard. The tombstone is added here and not to
 * `regularLayoutConfig`, which frames that derive from Retro spread over art
 * of their own: they have no `tombstone` setting to leave it out with.
 */
export const normalLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  frameAssets: {
    ...regularLayoutConfig.frameAssets,
    tombstoneIcon: icons.tombstone,
  },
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
    // A disturb card's front has a smaller arrow over a smaller tombstone. A
    // Lesson, drawn through this layout with no other face and so no arrow,
    // is given the normal layout's tombstone by the app in place of this one.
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
    // A back made by hand can have a cost, which ends short of the arrow too.
    mana: {
      ...boxes.mana,
      width: BACK_ARROW_LEFT - NAME_TO_ARROW - boxes.mana.x,
    },
  },
};

/**
 * The modal layout's own setting: a plate at the foot of the text box that
 * names the card's other face, looked up in the frame's `alternateLayouts` by
 * this setting's name. Off unless asked for: no card prints one in this frame.
 */
export const modalBadgeSettings = {
  showOtherFaceBadge: {
    type: "boolean",
    label: "Other Face Badge",
    helperText:
      "A plate under the rules that names the card's other face, as modal cards in newer frames have.",
    defaultValue: false,
  },
} as const satisfies TemplateSettingsConfig;

/**
 * A modal double-faced card, which no set has printed in this frame: a
 * transform card's arrow on the front, and both arrows side by side on the
 * back, as the back of a modal card in a newer frame has two triangles. Both
 * are left of the name, since the back has a mana cost of its own where a
 * transform card's back has its arrow. The back is a card to cast in its own
 * right, so unlike a transform card's it can have a tombstone: its arrows over
 * the smaller one.
 */
export const modalLayoutConfig: LayoutConfig = {
  ...transformLayoutConfig,
  backFrameAssets: {
    base,
    land,
    dfcIconSet: { convertdfc: icons.arrowUpDown },
    tombstoneIcon: icons.arrowUpDownTombstone,
  },
  backBoxes: boxes,
  templateSettings: modalBadgeSettings,
};

/**
 * The plate at the foot of a modal card's text box that names its other face,
 * on the sheet, and the room its text keeps from its ends.
 */
const BADGE = { x: 500, y: 3636, width: 1460, height: 128 };
/** Where the plate's words start, past the arrow at its start. */
const BADGE_TEXT_X = 626;
const BADGE_TEXT_END = 34;

/** What the plate's words and costs share. */
const badgeText = {
  x: BADGE_TEXT_X,
  y: BADGE.y,
  width: BADGE.x + BADGE.width - BADGE_TEXT_END - BADGE_TEXT_X,
  height: BADGE.height,
  color: "black",
  shadow: false,
};

// The rules end above the plate.
const badgeBoxes = {
  ...boxes,
  rules: { ...rules, height: BADGE.y - 24 - rules.y },
  flipsideType: { ...badgeText, fontSize: 74 },
  flipsideManaCost: {
    ...badgeText,
    y: BADGE.y + 9,
    height: 110,
    fontSize: 20,
    textAlign: "right",
  },
  // Where the other face is a land, which has no mana cost, its mana ability.
  flipsideRules: { ...badgeText, fontSize: 70, textAlign: "right" },
} satisfies CardBoxes;

/** One plate whatever the other face's color: it is gray, as the arrows are. */
const badgeFor = (plate: string): ColorSet => ({
  w: plate,
  u: plate,
  b: plate,
  r: plate,
  g: plate,
  m: plate,
  a: plate,
  c: plate,
  l: plate,
});

/**
 * A modal card with the "Other Face Badge" setting on. Each face names the
 * other at the foot of its text box, as M15's modal cards do: a plate drawn as
 * the arrows are, with the other face's arrow, the last word of its type line
 * and its mana cost, or its mana ability where it is a land.
 */
export const modalBadgeLayoutConfig: LayoutConfig = {
  ...modalLayoutConfig,
  boxes: badgeBoxes,
  frameAssets: {
    ...modalLayoutConfig.frameAssets,
    // For the back, whose arrow points down.
    flipside: badgeFor(icons.flipsideDown),
  },
  backFrameAssets: {
    ...modalLayoutConfig.backFrameAssets,
    base,
    flipside: badgeFor(icons.flipsideUp),
  },
  backBoxes: badgeBoxes,
};

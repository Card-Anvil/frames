import { CardBoxes, LayoutConfig, TextBox, omit } from "@cardanvil/frame-kit";

import {
  borderlessNormalBoxes,
  borderlessNormalLayoutConfig,
} from "../regular/config";
import sectionDivider from "../saga/abilities/divider.png";
import * as base from "./base";
import sectionHeading from "./levelBar.png";
import * as caseClassMasks from "./masks";

// Cases print their text as a column of sections down the right of the card —
// the opening ability, then To solve and Solved — with the art showing beside
// it and the type line in a bar across the bottom. The title bar, crowns and
// nickname banners are the regular layout's.
//
// The column (x 1628–2900, y 612–3630) takes the place of the rules box; the
// type bar runs from y 3650 to 3898. The type line and set symbol sit as far
// into that bar as they do into the regular layout's (y 2477–2725).
const caseAbilities = {
  x: 1690,
  y: 650,
  width: 1150,
  height: 2940,
  fontSize: 100,
  color: "white",
} as const satisfies TextBox;

const caseBoxes: CardBoxes = omit(
  {
    ...borderlessNormalBoxes,
    abilities: caseAbilities,
    // As a printed Class or Case has them: the name 4 px above an ordinary
    // card's, and the type line's baseline at y 3804.
    title: { ...borderlessNormalBoxes.title, y: 379.5 },
    type: {
      ...borderlessNormalBoxes.type,
      y: 3689.5,
    },
    setSymbol: {
      ...borderlessNormalBoxes.setSymbol,
      y: 3684,
    },
  },
  // The column replaces the rules box, and a Case has no power and toughness.
  ["rules", "pt", "ptImage"],
);

export const borderlessCaseLayoutConfig: LayoutConfig = {
  ...borderlessNormalLayoutConfig,
  boxes: caseBoxes,
  // The regular land frames have the regular rules box, so they are dropped:
  // a land falls back to the case frame of its colour instead.
  frameAssets: {
    ...omit(borderlessNormalLayoutConfig.frameAssets, ["land", "pt"]),
    base,
    // The Saga's chapter divider, between the column's sections.
    sectionDivider,
  },
  masks: caseClassMasks,
};

/**
 * A Class is a Case with a bar above each level from the second, the level's
 * cost and number in it, and its reminder held to one size.
 */
export const borderlessClassLayoutConfig: LayoutConfig = {
  ...borderlessCaseLayoutConfig,
  // As wide as printed Classes set their column, to the same line breaks.
  boxes: {
    ...caseBoxes,
    abilities: { ...caseAbilities, x: 1668, width: 1176 },
  },
  frameAssets: { ...borderlessCaseLayoutConfig.frameAssets, sectionHeading },
  sectionConfig: {
    reminderFontSize: 82,
    heading: { x: 1639, baseline: 140, fontSize: 85 },
  },
};

import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./base";
import * as land from "./land";
import * as masks from "./masks";

// Adventure cards print the adventure spell on the left page of an open book
// and the card's own rules on the right. Everything above the book is the
// regular layout's.
//
// Left page (x 338–1631): a name ribbon (y 2749–2930), a type ribbon
// (y 2931–3119), then paper down to 3976. Right page (x 1634–2927): paper
// from 2749 to 3976.
const boxes: CardBoxes = {
  ...regularLayoutConfig.boxes,
  rules: {
    x: 1735,
    y: 2790,
    width: 1160,
    height: 1150,
    fontSize: 112.5,
  },
  // The box's height sets the size of its symbols.
  insetMana: {
    x: 400,
    y: 2766,
    width: 1170,
    height: 148,
    fontSize: 51,
  },
  insetTitle: {
    x: 400,
    y: 2779,
    width: 1180,
    height: 140,
    fontSize: 90,
    color: "white",
  },
  insetType: {
    x: 400,
    y: 2962,
    width: 1180,
    height: 140,
    fontSize: 90,
    color: "white",
  },
  insetRules: {
    x: 400,
    y: 3150,
    width: 1190,
    height: 800,
    fontSize: 96,
  },
};

export const adventureLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes,
  // No printed Adventure has the enchantment frame: an enchantment's is its
  // color's.
  frameAssets: {
    ...omit(regularLayoutConfig.frameAssets, ["nyx"]),
    base,
    land,
  },
  masks,
  // A two-color hybrid's bars and book are the land gray, as on Oakhame
  // Ranger.
  sectionColors: [
    {
      sections: ["titleAndType", "rules"],
      color: "l",
      when: { hybrid: true },
    },
  ],
};

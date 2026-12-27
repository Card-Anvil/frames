import {
  type CardBoxes,
  type LayoutConfig,
  type TemplateSettingsConfig,
} from "@cardanvil/frame-kit";

import { inEveryColor } from "../sheet";
import back from "./back.webp";

// The art cards in a set's boosters since Modern Horizons: art to every edge,
// and a back that names it and its artist. More than half are printed sideways,
// and Scryfall's crop of every one is turned as those are read, so a front is a
// set of boxes read sideways whichever way its art is.
//
// The back is measured on 78 of them. Its paper is an average with everything
// printed on it taken out, and its lettering is redrawn from two sets' averages.
// It has no Magic logo.

export const artCardSettings = {
  style: {
    type: "select",
    label: "Art Card Front",
    helperText:
      "As Printed turns the art on its side, the way Scryfall's pictures of these cards need. Upright is for art of your own.",
    defaultValue: "As Printed",
    options: ["As Printed", "Upright"],
  },
} as const satisfies TemplateSettingsConfig;

/** Every layout has these; the front of an art card prints none of them. */
const unused = { x: 400, y: 400, width: 400, height: 40, fontSize: 20 };

const noWords = {
  title: unused,
  mana: unused,
  type: unused,
  rules: unused,
  setSymbol: { x: 400, y: 400, width: 40, height: 40 },
};

const SIDEWAYS: CardBoxes = {
  ...noWords,
  rotation: 90,
  art: { x: 0, y: 0, width: 4440, height: 3264 },
};

const UPRIGHT: CardBoxes = {
  ...noWords,
  art: { x: 0, y: 0, width: 3264, height: 4440 },
};

const INK = "#2b2a2e";

const NAME = { y: 2703, height: 160, fontSize: 101, color: INK };

const NUMBER = {
  height: 160,
  fontSize: 92,
  fontFamily: "Gotham",
  letterSpacing: 5,
  color: INK,
};

const backBoxes: CardBoxes = {
  ...SIDEWAYS,
  title: { ...NAME, x: 328, width: 1900, fontStyle: "italic" },
  // The set, over the words that are part of the paper.
  type: {
    x: 810,
    y: 1231,
    width: 2800,
    height: 320,
    fontSize: 232,
    fontFamily: "Beleren Small Caps",
    color: "black",
    opacity: 0.135,
    textAlign: "center",
  },
  // Its number, and how many there are, either side of a stroke.
  power: { ...NUMBER, x: 3317, y: 2728, width: 500, textAlign: "right" },
  toughness: { ...NUMBER, x: 3928, y: 2808, width: 400, textAlign: "left" },
  collectorInfo: {
    x: 328,
    y: 2707,
    width: 3000,
    height: 160,
    fontSize: 101,
    color: INK,
    turned: true,
    afterTitle: 40,
    lines: [
      {
        elements: [
          { type: "artistSymbol", useManaFont: true, manaSymbol: "a" },
          { type: "artist" },
        ],
        fontFamily: "Beleren",
        spacing: 40,
      },
    ],
  },
};

const artCard = (boxes: CardBoxes): LayoutConfig => ({
  boxes,
  // Nothing is on the art.
  frameAssets: { base: {} },
  backBoxes,
  backFrameAssets: { base: inEveryColor(back) },
  disabledFields: ["setSymbol"],
  templateSettings: artCardSettings,
});

export const artCardLayoutConfig = artCard(SIDEWAYS);

/** By the name the setting has for it. */
export const alternateArtCards = {
  Upright: { art_series: artCard(UPRIGHT) },
};

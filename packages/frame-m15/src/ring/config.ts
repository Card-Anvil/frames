import {
  type LayoutConfig,
  type TemplateSettingsConfig,
} from "@cardanvil/frame-kit";

import { inEveryColor } from "../sheet";
import back from "./back.webp";
import divider from "./divider.webp";
import front from "./front.webp";
import open from "./open.webp";

// The Ring, the emblem The Lord of the Rings has for being tempted, measured on
// its one printing: a name bar and four abilities in gold, with a line between
// each that points to the next, and what tempting does on its back.

export const ringSettings = {
  art: {
    type: "select",
    label: "Art Of The Ring",
    helperText:
      "Scryfall's picture has the card's words in it below its name, so by default the art ends there. Behind The Text is for art of your own.",
    defaultValue: "Above The Text",
    options: ["Above The Text", "Behind The Text"],
  },
} as const satisfies TemplateSettingsConfig;

/** Every layout has these; neither side prints them. */
const unused = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

const noWords = {
  mana: unused,
  type: unused,
  setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
};

const title = {
  height: 240,
  fontSize: 118,
  color: "white",
  textAlign: "center",
} as const;

const words = { fontSize: 95, color: "white" };

export const ringLayoutConfig: LayoutConfig = {
  boxes: {
    ...noWords,
    // As large as it takes for the name bar in Scryfall's picture to be behind
    // this one. The frame covers what is below it.
    art: { x: 8, y: 257, width: 3248, height: 2371 },
    title: { ...title, x: 420, y: 1860, width: 2436 },
    rules: { ...words, x: 436, y: 2110, width: 2446, height: 1840 },
    abilities: { ...words, x: 436, y: 2110, width: 2446, height: 1840 },
  },
  frameAssets: { base: inEveryColor(front), sectionDivider: divider },
  sectionConfig: {
    dividerSpan: { x: 372, width: 2521 },
    spacing: { section: { above: 0.28, below: 0.28 } },
  },
  backBoxes: {
    ...noWords,
    art: { x: 257, y: 257, width: 2750, height: 3700 },
    title: { ...title, x: 420, y: 474, width: 2436, fontSize: 100 },
    rules: {
      ...words,
      fontSize: 92,
      x: 540,
      y: 2010,
      width: 2350,
      height: 1720,
    },
  },
  backFrameAssets: { base: inEveryColor(back) },
  // What being tempted does, over what there is to know about it.
  rulesParts: [
    {
      rules: {
        ...words,
        x: 470,
        y: 690,
        width: 2340,
        height: 680,
        fontSize: 92,
        fontStyle: "italic",
        textAlign: "center",
      },
    },
  ],
  disabledFields: ["setSymbol"],
  templateSettings: ringSettings,
};

/** By the name the setting has for it. */
export const alternateRings: Record<string, LayoutConfig> = {
  "Behind The Text": {
    ...ringLayoutConfig,
    boxes: {
      ...ringLayoutConfig.boxes,
      art: { x: 257, y: 257, width: 2750, height: 3734 },
    },
    frameAssets: { ...ringLayoutConfig.frameAssets, base: inEveryColor(open) },
  },
};

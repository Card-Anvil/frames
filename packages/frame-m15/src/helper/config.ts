import {
  type LayoutConfig,
  type TemplateSettingsConfig,
} from "@cardanvil/frame-kit";

import { inEveryColor, movedBy } from "../sheet";
import short from "./short.webp";
import top from "./top.webp";

// A card that explains a rule, as printed since 2022: The Initiative and The
// Monarch, on whose scans it is measured, and Radiation. Those with less to say
// have a shorter box (Plot, Foretell, City's Blessing), and Day and Night have
// their name at the top and no box.

export const helperCardSettings = {
  style: {
    type: "select",
    label: "Helper Card Style",
    helperText: "Where the name is, and how tall the box under it.",
    defaultValue: "As Printed",
    options: ["As Printed", "Tall Box", "Short Box", "Name On Top"],
  },
} as const satisfies TemplateSettingsConfig;

/** Every layout has these; a helper card prints neither. */
const unused = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

const RULES = {
  x: 410,
  y: 2775,
  width: 2444,
  height: 1190,
  fontSize: 94.6,
  color: "white",
};

/** A helper card in `frame`, drawn `y` px below where M15's is on the sheet. */
export const helperLayout = (frame: string, y = 0): LayoutConfig => ({
  boxes: movedBy(y, {
    // Down to the middle of the name bar: Scryfall's art stops above it.
    art: { x: 257, y: 257, width: 2750, height: 2333 },
    title: {
      x: 420,
      y: 2494,
      width: 2436,
      height: 238,
      fontSize: 100.4,
      fontFamily: "Beleren Small Caps",
      color: "white",
      textAlign: "center",
    },
    mana: unused,
    type: unused,
    setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
    rules: RULES,
  }),
  frameAssets: { base: inEveryColor(frame) },
  disabledFields: ["setSymbol"],
});

/** How much lower the bar is over a short box. */
const LOWER = 463;

/** How much higher it is at the top of the card. */
const HIGHER = 2137;

const tall = helperLayout("");

const shortHelperLayout: LayoutConfig = {
  ...tall,
  templateSettings: helperCardSettings,
  boxes: {
    ...tall.boxes,
    art: { ...tall.boxes.art, height: tall.boxes.art.height + LOWER },
    title: {
      ...tall.boxes.title,
      y: tall.boxes.title.y + LOWER,
      fontSize: 126,
    },
    rules: {
      ...RULES,
      y: RULES.y + LOWER,
      height: RULES.height - LOWER,
      fontSize: 111.8,
    },
  },
  frameAssets: { base: inEveryColor(short) },
};

const topHelperLayout: LayoutConfig = {
  ...tall,
  templateSettings: helperCardSettings,
  boxes: {
    ...tall.boxes,
    art: { ...tall.boxes.art, height: 3700 },
    title: {
      ...tall.boxes.title,
      y: tall.boxes.title.y - HIGHER,
      fontSize: 126,
    },
    // Centered on the dark at the foot of the art.
    rules: {
      ...RULES,
      x: 472,
      y: 2750,
      width: 2320,
      height: 1170,
      fontSize: 103,
      textAlign: "center",
    },
  },
  frameAssets: { base: inEveryColor(top) },
};

/**
 * By the names the setting has for them, and the sets all of whose helper cards
 * were printed so. Final Fantasy's Commander decks have one with a short box and
 * one with a tall one, so theirs are left as most cards are.
 */
export const alternateHelperLayouts = {
  "Short Box": shortHelperLayout,
  "Name On Top": topHelperLayout,
  tkhm: topHelperLayout,
  tmid: topHelperLayout,
  tvow: topHelperLayout,
  tmh3: topHelperLayout,
  tdrc: topHelperLayout,
  twoe: shortHelperLayout,
  totj: shortHelperLayout,
  tblc: shortHelperLayout,
  tdft: shortHelperLayout,
  tsoc: shortHelperLayout,
  thob: shortHelperLayout,
};

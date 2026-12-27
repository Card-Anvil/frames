import {
  type CardBoxes,
  type LayoutConfig,
  type TemplateSettingsConfig,
  type TextBox,
} from "@cardanvil/frame-kit";

import { inEveryColor } from "../sheet";
import jumpstart2020 from "./2020.webp";
import jumpstart2020Border from "./2020-border.png";
import jumpstart2020NoBorder from "./2020-no-border.png";
import plain from "./plain.webp";
import plainBorder from "./plain-border.png";
import plainNoBorder from "./plain-no-border.png";
import tagline from "./tagline.webp";
import taglineBorder from "./tagline-border.png";
import taglineNoBorder from "./tagline-no-border.png";

// The card in front of a Jumpstart pack or a themed deck: art down to the
// collector line, with the theme's name across it and the symbol of its color.
// Measured on 204 of them, whose names and symbols are all in the same places.
// The border, the fade and the band behind the name are drawn from the average of
// each look's cards, so none of them is part of a scan.

export const themeCardStyleSettings = {
  style: {
    type: "select",
    label: "Theme Card Style",
    helperText:
      "Plain has the color under the name. Tagline has it above, and room for a line or two below. 2020 is the first Jumpstart's.",
    defaultValue: "As Printed",
    options: ["As Printed", "Plain", "Tagline", "2020"],
  },
} as const satisfies TemplateSettingsConfig;

/** Every layout has these; a theme card prints neither. */
const unused = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

/** The middle of the card, which everything but 2020's symbol is centered on. */
const MIDDLE = 1632;

const NAME_HEIGHT = 260;

/** The name, with its capitals centered on `y`. */
const nameAt = (y: number): TextBox => ({
  x: MIDDLE - 1270,
  y: y - NAME_HEIGHT / 2,
  width: 2540,
  height: NAME_HEIGHT,
  fontSize: 192,
  fontFamily: "Gotham Bold",
  fontWeight: "normal",
  condense: 0.86,
  uppercase: true,
  color: "white",
  textAlign: "center",
});

/** The room for the theme's colors, whose symbols are 0.78 of its height. */
const colorsAt = (x: number, y: number, height: number): TextBox => ({
  x: x - 600,
  y: y - height / 2,
  width: 1200,
  height,
  fontSize: height,
  textAlign: "center",
  shadow: false,
});

/** Where the words under a name go, one line or two centered on `y`. */
const wordsAt = (y: number, height: number): TextBox => ({
  x: MIDDLE - 1270,
  y: y - height / 2,
  width: 2540,
  height,
  fontSize: 100,
  fontFamily: "Gotham Bold",
  color: "white",
  textAlign: "center",
});

const themeCard = (
  frame: string,
  masks: LayoutConfig["masks"],
  boxes: Pick<CardBoxes, "title" | "mana" | "rules"> & Partial<CardBoxes>,
): LayoutConfig => ({
  boxes: {
    // Two px under the border all round.
    art: { x: 282, y: 275, width: 2702, height: 3881 },
    type: unused,
    setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
    ...boxes,
  },
  frameAssets: { base: inEveryColor(frame) },
  masks,
  disabledFields: ["setSymbol"],
  templateSettings: themeCardStyleSettings,
});

export const themeCardLayoutConfig = themeCard(
  plain,
  { border: plainBorder, noBorder: plainNoBorder },
  {
    title: nameAt(3241),
    mana: colorsAt(MIDDLE, 3677, 250),
    // Printed with nothing here, so what a card does say goes under the symbol.
    rules: wordsAt(3880, 180),
  },
);

const taglineLayoutConfig = themeCard(
  tagline,
  { border: taglineBorder, noBorder: taglineNoBorder },
  {
    title: nameAt(2894),
    mana: colorsAt(MIDDLE, 2510, 204),
    rules: { ...wordsAt(3300, 460), uppercase: true },
  },
);

const jumpstart2020LayoutConfig = themeCard(
  jumpstart2020,
  { border: jumpstart2020Border, noBorder: jumpstart2020NoBorder },
  {
    art: { x: 286, y: 283, width: 2690, height: 3873 },
    title: nameAt(3165),
    mana: colorsAt(2809, 4008, 204),
    rules: wordsAt(3580, 460),
  },
);

/** By the names the setting has for them, and the sets they were printed in. */
export const alternateThemeCards = {
  Plain: { theme_card: themeCardLayoutConfig },
  Tagline: { theme_card: taglineLayoutConfig },
  "2020": { theme_card: jumpstart2020LayoutConfig },
  // Avatar's, its Jumpstart boosters', and those of 2026.
  ftla: { theme_card: taglineLayoutConfig },
  jtla: { theme_card: taglineLayoutConfig },
  ftmc: { theme_card: taglineLayoutConfig },
  fmsc: { theme_card: taglineLayoutConfig },
  fjmp: { theme_card: jumpstart2020LayoutConfig },
};

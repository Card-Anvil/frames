import {
  FRAME_COLORS,
  LayoutConfig,
  TemplateSettingsConfig,
  omit,
} from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import { tokenShortLayoutConfig } from "../token/config";
import symbol from "./symbol.png";
import window from "./window.png";

// An emblem is one silver frame whatever the planeswalker's colors, with a
// token's name bar and its short text box.

/**
 * What the art of an emblem shows through. Print shows it through the
 * Planeswalker symbol, with the character in front of the symbol's points.
 * Scryfall's art of an emblem is cut from the card with those points in it, so
 * by default the frame leaves a window the size of that art. "Planeswalker
 * symbol", looked up in the frame's `alternateLayouts` as "symbol", cuts the
 * symbol out of the frame instead, for art that has none.
 */
export const emblemStyleSettings = {
  artShape: {
    type: "select",
    label: "Emblem Art",
    helperText:
      "Scryfall's emblem art has the Planeswalker symbol around it already. Pick the symbol for art of your own.",
    defaultValue: "window",
    options: ["window", "symbol"],
  },
} as const satisfies TemplateSettingsConfig;

const { title, type, rules } = tokenShortLayoutConfig.boxes;

export const emblemLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes: {
    ...omit(tokenShortLayoutConfig.boxes, ["pt", "ptImage", "nicknameTitle"]),
    // Where Scryfall's art was cut from the card.
    art: { x: 436, y: 637, width: 2412, height: 2302 },
    // The bar is dark on every emblem.
    title: { ...title, color: "white", overrides: [] },
    type,
    ...(rules && { rules }),
  },
  frameAssets: {
    base: Object.fromEntries(FRAME_COLORS.map((color) => [color, window])),
  },
  masks: {
    border: regularLayoutConfig.masks?.border,
    borderFull: regularLayoutConfig.masks?.borderFull,
    noBorder: regularLayoutConfig.masks?.noBorder,
  },
};

export const emblemSymbolLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  ...emblemLayoutConfig,
  // Art of your own has nothing to line up with, so it starts where the symbol
  // first shows it, right under the name bar.
  boxes: {
    ...emblemLayoutConfig.boxes,
    art: { x: 436, y: 601, width: 2412, height: 2338 },
  },
  frameAssets: {
    base: Object.fromEntries(FRAME_COLORS.map((color) => [color, symbol])),
  },
};

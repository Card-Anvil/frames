import {
  CardBoxes,
  LayoutConfig,
  TemplateSettingsConfig,
  omit,
} from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as crowns from "./crowns";
import * as nameBar from "./nameBar";
import * as nameBarNyx from "./nameBar/nyx";
import * as nameBarPair from "./nameBar/pair";
import * as nameBarSnow from "./nameBar/snow";
import * as normalBase from "./normal/base";
import * as normalLand from "./normal/land";
import * as normalMasks from "./normal/masks";
import * as normalSnow from "./normal/snow";
import * as shortBase from "./short/base";
import * as shortLand from "./short/land";
import * as shortMasks from "./short/masks";
import * as shortSnow from "./short/snow";
import * as textlessBase from "./textless/base";
import * as textlessLand from "./textless/land";
import * as textlessMasks from "./textless/masks";
import * as textlessSnow from "./textless/snow";

// Tokens as printed since 2019: the art runs behind the whole frame, under a
// name bar whose color darkens toward the name. They come in three sizes, told
// apart by how low the type bar sits, and share everything else.

/** How far below the regular frame's type bar each smaller size has its own. */
const SHORT_DROP = 464;
const TEXTLESS_DROP = 1060;

/**
 * The size a token is drawn at. "Short", the one most tokens are printed at,
 * is the default; the others are looked up in the frame's `alternateLayouts`.
 */
export const tokenSizeSettings = {
  size: {
    type: "select",
    label: "Token Size",
    defaultValue: "short",
    options: ["normal", "short", "textless"],
  },
} as const satisfies TemplateSettingsConfig;

const barBoxes = {
  type: { x: 390, y: 2532, width: 2500, height: 144, fontSize: 101 },
  setSymbol: { x: 2590, y: 2505, width: 300, height: 175 },
  rules: { x: 390, y: 2766, width: 2471, height: 1180, fontSize: 113 },
} as const satisfies Partial<CardBoxes>;

const normalBoxes: CardBoxes = {
  ...regularLayoutConfig.boxes,
  ...barBoxes,
  art: seeThroughArt,
  title: {
    x: 390,
    y: 373,
    width: 2484,
    height: 172,
    fontSize: 129,
    textAlign: "center",
    fontFamily: "Beleren Small Caps",
    color: "white",
    overrides: [
      { when: { frameColor: "w" }, style: { color: "black" } },
      // A snow token's bar is as light as its type bar. One with no color has
      // the ordinary dark bar: there is no colorless snow token to draw it from.
      {
        when: {
          snow: true,
          frameColor: ["w", "u", "b", "r", "g", "m", "a", "v"],
        },
        style: { color: "black" },
      },
      // A land with a color has that color's snow bar.
      {
        when: {
          snow: true,
          frameColor: "l",
          pinlines: { 0: ["w", "u", "b", "r", "g", "m"] },
        },
        style: { color: "black" },
      },
    ],
  },
};

const shortBoxes: CardBoxes = {
  ...normalBoxes,
  type: { ...barBoxes.type, y: barBoxes.type.y + SHORT_DROP },
  setSymbol: { ...barBoxes.setSymbol, y: barBoxes.setSymbol.y + SHORT_DROP },
  rules: {
    ...barBoxes.rules,
    y: barBoxes.rules.y + SHORT_DROP,
    height: barBoxes.rules.height - SHORT_DROP,
  },
};

const textlessBoxes: CardBoxes = {
  ...omit(normalBoxes, ["rules"]),
  type: { ...barBoxes.type, y: barBoxes.type.y + TEXTLESS_DROP },
  setSymbol: { ...barBoxes.setSymbol, y: barBoxes.setSymbol.y + TEXTLESS_DROP },
};

export const tokenLayoutConfig: LayoutConfig = {
  ...omit(regularLayoutConfig, ["colorArtOverrides"]),
  boxes: normalBoxes,
  frameAssets: {
    ...omit(regularLayoutConfig.frameAssets, ["nyx"]),
    base: normalBase,
    land: normalLand,
    snow: normalSnow,
    // A crown with a curved lower edge and no sides, as there are no pinlines
    // down the art for them to follow.
    crown: { base: crowns },
    tokenTitle: nameBar,
    tokenTitlePair: nameBarPair,
    tokenTitleNyx: nameBarNyx,
    snowTokenTitle: nameBarSnow,
  },
  crownConfig: { x: 227, y: 217 },
  // `titleAndType` covers the type bar alone. A two-color token is drawn as a
  // hybrid: its name bar fades from one color to the other, and only its type
  // bar is gray.
  masks: normalMasks,
  sectionColors: [
    // A colored artifact shows its colors in the pinlines and P/T plate only.
    {
      sections: ["base", "rules", "titleAndType"],
      color: { from: "background" },
      when: { frameColor: ["a", "v"] },
    },
    {
      sections: ["pt"],
      color: "a",
      when: { frameColor: "a", pinlines: { 1: ["w", "u", "b", "r", "g"] } },
    },
    {
      sections: ["base"],
      color: { from: "pinlines" },
      when: { frameColor: "l" },
    },
  ],
};

export const tokenShortLayoutConfig: LayoutConfig = {
  ...tokenLayoutConfig,
  boxes: shortBoxes,
  frameAssets: {
    ...tokenLayoutConfig.frameAssets,
    base: shortBase,
    land: shortLand,
    snow: shortSnow,
  },
  masks: shortMasks,
};

export const tokenTextlessLayoutConfig: LayoutConfig = {
  ...tokenLayoutConfig,
  boxes: textlessBoxes,
  frameAssets: {
    ...tokenLayoutConfig.frameAssets,
    base: textlessBase,
    land: textlessLand,
    snow: textlessSnow,
  },
  masks: textlessMasks,
};

import { LayoutConfig, omit } from "@cardanvil/frame-kit";

import {
  printedColorIndicator,
  regularLayoutConfig,
  seeThroughArt,
} from "../regular/config";
import * as base from "./base";
import * as masks from "./masks";
import strap from "./strap.webp";

const { boxes, frameAssets } = regularLayoutConfig;

const sheetWidth = 3264;
/** Where the rules stop, short of the edge the card is laid over a host by. */
const rules = { x: 404, width: 2598, fontSize: 92 };
/** Where the trigger ends: level with the line a host's effect starts on. */
const triggerBottom = 3342;
/** The most the trigger grows up to: under the text that goes above it. */
const triggerTop = 3090;
/** Where the text above the trigger starts: a keyword, or a longer sentence. */
const aboveTop = { keyword: 2872, sentence: 2797 };

/**
 * The half of a creature that goes over a host: the frame, the art and the strap
 * run off its right edge, where its name and its trigger read on into the host's.
 */
export const augmentLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes: {
    ...omit(boxes, ["nicknameTitle"]),
    art: { ...boxes.art, width: sheetWidth - boxes.art.x },
    title: { ...boxes.title, width: 2684, textAlign: "right" },
    type: { ...boxes.type, width: 2664, textAlign: "right" },
    setSymbol: {
      x: 384,
      y: 2505,
      width: 300,
      height: 175,
      align: "left",
      beforeType: true,
    },
    rules: { ...rules, y: 3472, height: 474, verticalAlign: "top" },
  },
  rulesParts: [
    {
      rules: {
        ...rules,
        y: triggerTop,
        height: triggerBottom - triggerTop,
        textAlign: "right",
      },
      fromBottom: true,
    },
    {
      rules: {
        ...rules,
        y: aboveTop.keyword,
        height: triggerTop - aboveTop.keyword,
        textAlign: "right",
        verticalAlign: "top",
      },
    },
    {
      rules: {
        ...rules,
        y: aboveTop.sentence,
        height: triggerTop - aboveTop.sentence,
        verticalAlign: "top",
      },
    },
  ],
  frameAssets: {
    ...omit(frameAssets, [
      "nyx",
      "land",
      "crown",
      // What goes behind a crown.
      "black",
      "nickname",
      "titleNyx",
    ]),
    base,
  },
  masks,
  colorArtOverrides: {
    c: { ...seeThroughArt, width: sheetWidth - seeThroughArt.x },
  },
  colorIndicator: { ...printedColorIndicator, x: -12 },
  tintedImages: [
    { src: strap, x: 2844, y: 610, color: "#000000", keepColors: true },
  ],
};

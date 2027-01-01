import { CardBoxes, ColorIndicator, LayoutConfig } from "@cardanvil/frame-kit";

import conspiracySeal from "../conspiracy/seal.webp";
import * as base from "./base";
import * as basicMark from "./basicMark";
import * as basicMarkSnow from "./basicMark/snow";
import * as crowns from "./crowns";
import * as crownCompanionInsert from "./crowns/companionInsert";
import * as crownNickname from "./crowns/nickname";
import * as crownNyxInsert from "./crowns/nyxInsert";
import * as devoid from "./devoid";
import * as land from "./land";
import * as masks from "./masks";
import black from "./misc/black.png";
import titleNyx from "./misc/nyxTitle.png";
import * as nickname from "./nickname";
import * as nyx from "./nyx";
import * as pt from "./pt";
import * as draft from "./draft";
import * as miracle from "./miracle";
import * as spree from "./spree";
import * as snow from "./snow";
import * as snowLand from "./snow/land";

// Text box boundaries for normal M15 frame (3264x4440 canvas)
const boxes: CardBoxes = {
  art: {
    x: 376,
    y: 610,
    width: 2512,
    height: 1839,
  },
  mana: {
    x: 370,
    y: 370,
    width: 2536,
    height: 177,
    fontSize: 55,
  },
  title: {
    x: 396,
    y: 383,
    width: 2534,
    height: 172,
    fontSize: 120,
  },
  type: {
    x: 396,
    y: 2523.5,
    width: 2494,
    height: 144,
    // Print's type line is 8 pt.
    fontSize: 101,
  },
  setSymbol: {
    x: 2590,
    y: 2505,
    width: 300,
    height: 175,
  },
  // Print's rules text: 9 pt at its largest, the block centered 3325 px down
  // the sheet and no taller than 1190 px, its lines from x 405 to 2881.
  rules: {
    x: 405,
    y: 2749,
    width: 2476,
    height: 1190,
    fontSize: 112.5,
  },
  pt: {
    x: 2440,
    y: 3822,
    width: 530,
    height: 260,
    fontSize: 118,
    // The vehicle plate is dark, so a vehicle's P/T is white.
    overrides: [{ when: { frameColor: "v" }, style: { color: "white" } }],
  },
  ptImage: {
    x: 2429,
    y: 3826,
  },
  nicknameTitle: {
    x: 580,
    y: 606,
    width: 2106,
    height: 140,
    fontSize: 70,
    color: "white",
  },
};

/** Everything inside the border, for a frame the art shows through. */
export const seeThroughArt = { x: 238, y: 240, width: 2784, height: 3800 };

/**
 * The color indicator as printed: 108 px across. Given, because the default
 * takes its size from the type box's `fontSize`, and print's 8 pt type line
 * would make it 103.
 */
export const printedColorIndicator: ColorIndicator = { size: 108 };

export const regularLayoutConfig: LayoutConfig = {
  boxes,
  colorIndicator: printedColorIndicator,
  frameAssets: {
    base,
    land,
    nyx,
    pt,
    crown: {
      base: crowns,
      // The crown of a card with a nickname, as cards printed in 2026 have
      // it: the banner's outline is the crown's own material, in one piece
      // with the bar under the name. It is the crown above with the `nickname`
      // banner under it, so it only fits a layout that puts both where this
      // one does. The `useNicknameCrown` setting turns it off.
      nickname: crownNickname,
      nyxInsert: crownNyxInsert,
      companionInsert: crownCompanionInsert,
    },
    nickname,
    black,
    titleNyx,
  },
  masks,
  colorArtOverrides: { c: seeThroughArt },
  crownConfig: {
    x: 217,
    y: 221,
  },
  nicknameConfig: {
    x: 377,
    y: 575,
  },
};

/**
 * The `normal` layout. Its devoid and snow frames, its miracle, spree and draft art and its basic
 * lands' mana symbols are kept out of `regularLayoutConfig`, which frames of
 * other shapes are built from.
 */
export const normalLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  frameAssets: {
    ...regularLayoutConfig.frameAssets,
    devoid,
    snow,
    snowLand,
    miracle,
    spree,
    draft,
    basicLandMark: basicMark,
    snowBasicLandMark: basicMarkSnow,
  },
  devoidArt: seeThroughArt,
  // Pressed in wax, as on the conspiracies, on cards that watch the draft.
  watermarkConfig: {
    images: { conspiracy: { src: conspiracySeal, x: 1214, y: 2891 } },
  },
};

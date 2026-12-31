import {
  CardBoxes,
  LayoutConfig,
  StationRenderConfig,
  omit,
} from "@cardanvil/frame-kit";

import * as base from "../regular/base";
import {
  borderlessNormalBoxes,
  borderlessNormalLayoutConfig,
} from "../regular/config";
import * as badges from "./badges";
import * as pt from "./pt";

// A station card on the regular frame, as Edge of Eternities prints it
// (Inspirit, Flagship Vessel): the rules in the text box as usual, then a
// tinted band for each charge counter threshold, its threshold in a badge on
// the box's left border. A Spacecraft's power and toughness sit in a plate of
// their own over the box's right border, beside the threshold it becomes a
// creature at, whose text wraps around it.

/**
 * The P/T plate, over the box's right border. Where it is drawn down the box,
 * the card's text decides: centered on the badge of the threshold the card
 * becomes a creature at, the last one on all but a few cards.
 */
const ptPlate = { x: 2500, y: 3650, width: 450, height: 214 } as const;

const boxes: CardBoxes = omit(
  {
    ...borderlessNormalBoxes,
    // A printed station card's name sits 4 px above an ordinary card's.
    title: { ...borderlessNormalBoxes.title, y: 379.5 },
    // The text box inside its borders, shared by the rules and the bands, as
    // measured off the printed borderless station cards (Hearthhull,
    // Inspirit and Starship Enterprise): Card Anvil sets station text in it
    // as printed station cards are set, whatever the frame.
    abilities: {
      x: 405,
      y: 2744,
      width: 2476,
      height: 1221,
      fontSize: 110,
      color: "white",
    },
    pt: { ...ptPlate, fontSize: 95, color: "white" },
    ptImage: { x: ptPlate.x, y: ptPlate.y },
  },
  // The abilities take the place of the rules box.
  ["rules"],
);

/**
 * Each badge is centered on the text box's border, 55px left of the text's
 * edge, and its band's text starts just past it. The bands are tinted in the
 * card's P/T color, stronger from the second threshold on, as measured off
 * Hearthhull, the Worldseed and Inspirit, Flagship Vessel (gold) and Starship
 * Enterprise (artifact). No mono-colored borderless station card is printed
 * yet; theirs are the same deep, saturated take on the frame's trim color.
 */
const stationConfig = {
  textPaddingX: 100,
  staticTextPaddingX: 0,
  badgeOffsetX: -55,
  bandBacking: {
    colors: {
      w: "rgb(215, 205, 160)",
      u: "rgb(40, 115, 190)",
      b: "rgb(120, 110, 105)",
      r: "rgb(200, 65, 40)",
      g: "rgb(45, 145, 75)",
      m: "rgb(185, 150, 20)",
      a: "rgb(150, 160, 170)",
      c: "rgb(150, 160, 170)",
    },
    opacity: [0.3, 0.47],
  },
} as const satisfies StationRenderConfig;

export const borderlessStationLayoutConfig: LayoutConfig = {
  ...borderlessNormalLayoutConfig,
  boxes,
  frameAssets: {
    ...borderlessNormalLayoutConfig.frameAssets,
    // A land with Station (a Planet, say) is printed on the plain frame, its
    // text box without the glow the land frame rings it with: a land draws
    // its colors from the plain art. No `l`, so a colorless one takes the
    // plain `base.l` too, not the land frame's own.
    land: {
      w: base.w,
      u: base.u,
      b: base.b,
      r: base.r,
      g: base.g,
      m: base.m,
    },
    pt,
    station: { badge: badges },
  },
  stationConfig,
};

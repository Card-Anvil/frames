import {
  CardBoxes,
  LayoutConfig,
  StationRenderConfig,
  omit,
} from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as badges from "./badges";
import * as base from "./base";
import * as pt from "./pt";

// A station card, as Edge of Eternities prints it. The art runs behind the
// whole frame and shows through the text box, which holds the rules and then a
// tinted band for each charge counter threshold, its threshold in a badge on
// the box's left border. A Spacecraft's power and toughness sit in a black
// plate over the right border, beside the threshold it becomes a creature at.

/** Where the plate is down the box, the card's text decides. */
const ptPlate = { x: 2507, y: 3650, width: 450, height: 214 } as const;

const boxes: CardBoxes = omit(
  {
    ...regularLayoutConfig.boxes,
    art: seeThroughArt,
    // A printed station card's name sits 4 px above an ordinary card's.
    title: { ...regularLayoutConfig.boxes.title, y: 379.5 },
    // The text box inside its outline, shared by the rules and the bands.
    abilities: { x: 405, y: 2744, width: 2465, height: 1222, fontSize: 116 },
    pt: { ...ptPlate, fontSize: 95, color: "white" },
    ptImage: { x: ptPlate.x, y: ptPlate.y },
  },
  // The abilities take the place of the rules box.
  ["rules"],
);

/**
 * Each badge is centered on the text box's outline. A band is tinted in the
 * color of the outline, or a darker one where that is pale, and the second
 * more strongly than the first: measured off the Edge of Eternities cards.
 */
const stationConfig = {
  textPaddingX: 100,
  staticTextPaddingX: 0,
  badgeOffsetX: -52,
  bandBacking: {
    colors: {
      w: "rgb(91, 90, 90)",
      u: "rgb(0, 131, 193)",
      b: "rgb(44, 40, 33)",
      r: "rgb(237, 66, 31)",
      g: "rgb(5, 129, 64)",
      m: "rgb(146, 133, 62)",
      a: "rgb(85, 100, 115)",
      c: "rgb(85, 100, 115)",
    },
    opacity: [0.2, 0.36],
  },
} as const satisfies StationRenderConfig;

export const stationLayoutConfig: LayoutConfig = {
  ...regularLayoutConfig,
  boxes,
  frameAssets: {
    ...omit(regularLayoutConfig.frameAssets, ["nyx"]),
    base,
    // A Planet prints in the frame of the color it makes.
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

import {
  CardBoxes,
  LayoutConfig,
  StationRenderConfig,
  omit,
} from "@cardanvil/frame-kit";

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
// their own over the box's right border, inside the last band, which wraps
// around it.

/** The P/T plate, inside the last band and over the box's right border. */
const ptPlate = { x: 2500, y: 3650, width: 450, height: 214 } as const;

const boxes: CardBoxes = omit(
  {
    ...borderlessNormalBoxes,
    // The text box inside its borders, shared by the rules and the bands: a
    // printed station card sets its text closer to them than the regular
    // rules box does.
    abilities: {
      x: 400,
      y: 2750,
      width: 2470,
      height: 1195,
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
  // Spaced halfway on toward the box's bottom border, sized and wrapped to
  // the box above so a line that fits beside the P/T box in print does here.
  // The printings differ: Inspirit's text runs nearer the border than
  // Hearthhull's, and halfway keeps both within about 14px.
  spreadBottom: 3960,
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
    pt,
    station: { badge: badges },
  },
  stationConfig,
};

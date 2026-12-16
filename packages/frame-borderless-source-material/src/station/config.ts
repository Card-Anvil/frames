import {
  CardBoxes,
  LayoutConfig,
  StationRenderConfig,
  omit,
} from "@cardanvil/frame-kit";

import { borderlessSourceMaterialLayoutConfig } from "../regular/config";

const { boxes: regularBoxes } = borderlessSourceMaterialLayoutConfig;

// A station card's rules, then a band for each charge counter threshold, are a
// column of sections over the regular text column. This frame has no bands or
// threshold badges, so each threshold ("8+") is outlined text set across the
// column's left edge, where a printed card's badge sits on its text box's
// border, with the band's text just past it. A Spacecraft's power and
// toughness stay where the regular layout puts them, and the last band wraps
// around them.
const boxes: CardBoxes = omit(
  {
    ...regularBoxes,
    // The regular rules box's column, in the same outlined white text.
    abilities: {
      x: 402,
      y: 2748,
      width: 2500,
      height: 1180,
      fontSize: 100,
      color: "white",
      outlineColor: "black",
      outlineWidth: 41,
    },
  },
  // The abilities take the place of the rules box.
  ["rules"],
);

/**
 * A band's text starts `textPaddingX` in, and its threshold ends `markerGap`
 * before that: about half a threshold's width in from the column's edge at
 * full size, so a two-digit one ("12+") is centered on the edge and a
 * one-digit one sits mostly inside it. The rules above the first band have no
 * threshold and start at the column's edge.
 */
const stationConfig = {
  textPaddingX: 130,
  staticTextPaddingX: 0,
  markerGap: 60,
} as const satisfies StationRenderConfig;

export const borderlessSourceMaterialStationLayoutConfig: LayoutConfig = {
  ...borderlessSourceMaterialLayoutConfig,
  boxes,
  stationConfig,
};

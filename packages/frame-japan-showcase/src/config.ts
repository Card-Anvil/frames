import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import * as base from "./base";
import * as masks from "./masks";
import fullBorder from "./masks/fullBorder.png";
import * as pt from "./pt";

// Text box boundaries for the Japan Showcase frame (3264x4440 canvas). They
// start as M15's, with Extended Art's window, and are written out rather than
// spread so the studio edits them here and not in M15's source.
//
// Every text box takes Borderless Source Material's outline.
const boxes: CardBoxes = {
  art: {
    x: 0,
    y: 0,
    width: 3264,
    height: 3974,
  },
  mana: {
    x: 370,
    y: 370,
    width: 2536,
    height: 177,
    fontSize: 55,
    outlineColor: "black",
    outlineWidth: 38,
  },
  // The name, the mana cost and the power and toughness are where the M15
  // frame's are. The type line's baseline is at y 2832, as the printings
  // since 2025 have it (the first, in 2024, had it 14 px lower), and the
  // rules are 8 pt at the most, as every printing sets them.
  title: {
    x: 399,
    y: 383,
    width: 2531,
    height: 172,
    fontSize: 120,
    color: "white",
    outlineColor: "black",
    outlineWidth: 38,
  },
  type: {
    x: 397,
    y: 2723,
    width: 2493,
    height: 144,
    fontSize: 101,
    color: "white",
    outlineColor: "black",
    outlineWidth: 38,
  },
  setSymbol: {
    x: 2530,
    y: 2705,
    width: 300,
    height: 175,
    outlineColor: "black",
    outlineWidth: 38,
  },
  rules: {
    x: 405,
    y: 2966,
    width: 2475,
    height: 964,
    fontSize: 100,
    color: "white",
    outlineColor: "black",
    outlineWidth: 38,
  },
  pt: {
    x: 2440,
    y: 3822,
    width: 530,
    height: 260,
    fontSize: 118,
    color: "white",
    outlineColor: "black",
    outlineWidth: 38,
  },
  // Where the trimmed P/T images sit on the sheet, as `frame-kit trim
  // --shared` reported it. Re-trim and update this when the art changes.
  ptImage: {
    x: 2419,
    y: 3828,
  },
  nicknameTitle: {
    x: 380,
    y: 590,
    width: 2106,
    height: 140,
    fontSize: 70,
    color: "white",
    outlineColor: "black",
    outlineWidth: 30,
    textAlign: "left",
  },
};

// Only the art this package ships: base frames, P/T boxes and masks. Nothing is
// inherited from M15, so there is no nyx, land, crown or nickname art.
export const japanShowcaseLayoutConfig: LayoutConfig = {
  boxes,
  // Given, so the dot keeps its size whatever the type line is set at: the
  // default takes it from the type box's `fontSize`.
  colorIndicator: { size: 99 },
  frameAssets: {
    base,
    pt,
    // Art, not a mask, though it lives beside them: drawn under the base
    // frame while "Full Border" is on, and so left out of the masks barrel.
    fullBorder,
  },
  masks,
};

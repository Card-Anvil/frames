import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import * as crowns from "../regular/crowns";
import * as crownNyxInsert from "../regular/crowns/nyxInsert";
import blackOverlay from "../regular/misc/black.png";
import titleNyx from "../regular/misc/nyxTitle.png";
// Crowns + nicknames are shared with the regular layout.
import * as nickname from "../regular/nickname";
import * as abilities from "./abilities";
// Saga ability assets
import * as banner from "./abilities/banner";
import * as bannerMasks from "./abilities/banner/masks";
// The regular crown over the regular banner, set where this layout puts them.
import * as crownNickname from "./crowns/nickname";
import * as bannerTransform from "./abilities/banner/transform";
import * as bannerTransformMasks from "./abilities/banner/transform/masks";
// Base + nyx frames from the saga folder (nyx used for enchantments).
import { printedColorIndicator, seeThroughArt } from "../regular/config";
import * as base from "./regular";
import * as masks from "./regular/masks";
import * as nyx from "./regular/nyx";

// Text box boundaries for saga layout (3264x4440 canvas)
const boxes: CardBoxes = {
  art: {
    x: 1620,
    y: 600,
    width: 1270,
    height: 3030,
  },
  mana: {
    x: 370,
    y: 373,
    width: 2538,
    height: 177,
    fontSize: 55,
  },
  // As printed Sagas, Classes and Cases have them: the name's baseline at
  // y 508, 4 px above an ordinary card's, and the type line's at 3804, at the
  // 8 pt every type line is set at.
  title: {
    x: 397,
    y: 379.5,
    width: 2540,
    height: 172,
    fontSize: 120,
  },
  type: {
    x: 397,
    y: 3695,
    width: 2493,
    height: 144,
    fontSize: 101,
  },
  setSymbol: {
    x: 2590,
    y: 3705,
    width: 300,
    height: 144,
  },
  // Saga uses a large abilities area for text + badges + dividers (per user spec)
  // Note: The provided dimensions may need tuning to avoid overlap with type line
  abilities: {
    x: 390,
    y: 660,
    width: 1224,
    height: 2945,
    fontSize: 85,
  },

  // PT not typically used for sagas (enchantments), but kept for compatibility
  pt: {
    x: 2650,
    y: 4050,
    width: 350,
    height: 200,
    fontSize: 160,
    // White on a vehicle, as the regular layout's is.
    overrides: [{ when: { frameColor: "v" }, style: { color: "white" } }],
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

export const sagaLayoutConfig = {
  boxes,
  colorIndicator: printedColorIndicator,
  frameAssets: {
    // Base includes a gold-aliased colorless (`c`); nyx has no artifact/land
    // frames and falls back to the base color frames — both baked into the
    // respective barrels.
    base,
    nyx,
    // Saga ships no colorless crown or colorless nyx-insert crown.
    crown: {
      base: crowns,
      nickname: crownNickname,
      nyxInsert: crownNyxInsert,
    },
    nickname,
    black: blackOverlay,
    titleNyx,
    saga: {
      ...abilities,
      banner,
      bannerTransform,
      bannerMasks,
      bannerTransformMasks,
      // Every banner and mask is trimmed to this rectangle of the sheet
      // (`frame-kit trim --shared`), so they are drawn from its corner.
      bannerOrigin: { x: 237, y: 811 },
    },
  },
  masks,
  colorArtOverrides: { c: seeThroughArt },
  sagaConfig: {
    abilitySpacing: 0.01,
    dividerHeight: 0.015,
    textPaddingX: 40, // reduced to fill width before wrapping (badges centered left)
    badgeWidth: 180,
    badgeOffsetX: -20,
  },
  crownConfig: {
    x: 215,
    y: 221,
  },
  nicknameConfig: {
    x: 378,
    y: 577,
  },
} as const satisfies LayoutConfig;

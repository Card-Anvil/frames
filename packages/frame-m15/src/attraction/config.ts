import { LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import { inEveryColor } from "../sheet";
import frame from "./frame.webp";
import { lights } from "./lights";
import * as masks from "./masks";

const { boxes } = regularLayoutConfig;

/** Where the six lights are down the right of the text box. */
const lightsAt = [2774, 2974, 3175, 3375, 3576, 3776];

/**
 * An attraction, as Unfinity has them: the art behind all of it, a banner with
 * stars at its ends for a name, and the lights to roll for down the side.
 */
export const attractionLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes: {
    // An attraction has no power, and the frame no banner for a nickname.
    ...omit(boxes, ["pt", "ptImage", "nicknameTitle"]),
    art: { x: 0, y: 0, width: 3264, height: 3992 },
    // No attraction has a cost. One a card is given goes at the banner's end.
    mana: { ...boxes.mana, x: 640, y: 395, width: 1990 },
    title: {
      ...boxes.title,
      x: 640,
      y: 407,
      width: 1988,
      color: "white",
      textAlign: "center",
    },
    type: { ...boxes.type, color: "white" },
    // The regular box, narrower for the lights down the right.
    rules: { x: 405, y: 2749, width: 2425, height: 1190, fontSize: 112.5 },
  },
  frameAssets: { base: inEveryColor(frame) },
  masks,
  attractionLights: lights.map((src, i) => ({
    src,
    x: 2842,
    y: lightsAt[i] ?? 0,
  })),
};

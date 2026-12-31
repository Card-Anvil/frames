import { LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import { inEveryColor } from "../sheet";
import frame from "./frame.webp";

const { boxes } = regularLayoutConfig;

/** How much taller the art is than an ordinary card's. */
const lower = 199;

/**
 * A contraption, as Unstable has them: M15's artifact frame with no border, its
 * text box see-through, and a shield for the emblem of who built it.
 */
export const contraptionLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes: {
    // A contraption has no power, and the frame no banner for a nickname.
    ...omit(boxes, ["pt", "ptImage", "nicknameTitle"]),
    art: { x: 0, y: 0, width: 3264, height: 4440 },
    type: { ...boxes.type, y: boxes.type.y + lower },
    setSymbol: { ...boxes.setSymbol, y: boxes.setSymbol.y + lower },
    // The regular box, starting lower.
    rules: {
      x: 405,
      y: 2749 + lower,
      width: 2476,
      height: 1190 - lower,
      fontSize: 112.5,
    },
    rulesCutout: { x: 2587, y: 3590, width: 394, height: 500 },
  },
  frameAssets: { base: inEveryColor(frame) },
  watermarkConfig: {
    box: { x: 2602, y: 3592, width: 396, height: 422 },
    color: "#354549",
    opacity: 1,
  },
};

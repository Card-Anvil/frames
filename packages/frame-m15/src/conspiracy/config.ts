import { LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./base";
import seal from "./seal.webp";

const { boxes, masks } = regularLayoutConfig;

/**
 * A conspiracy, as Conspiracy: Take the Crown has them: a scroll for each bar,
 * and the crown of its watermark pressed in wax. The gray frame is for one with
 * no color identity, which is most of them.
 */
export const conspiracyLayoutConfig: LayoutConfig = {
  colorIndicator: regularLayoutConfig.colorIndicator,
  boxes: {
    // A conspiracy has no power, and the frame no banner for a nickname.
    ...omit(boxes, ["pt", "ptImage", "nicknameTitle"]),
    // Both bars end in the rolled-up end of the scroll.
    mana: { ...boxes.mana, width: 2430 },
    title: { ...boxes.title, width: 2410 },
    type: { ...boxes.type, width: 2410 },
    // In the middle of the ribbon round the scroll.
    setSymbol: { x: 2585, y: 2518, width: 240, height: 156, align: "center" },
  },
  frameAssets: { base },
  masks,
  watermarkConfig: {
    images: { conspiracy: { src: seal, x: 1214, y: 2891 } },
  },
};

import { omit, withCollectorInfoDefaults } from "@cardanvil/frame-kit";
import {
  defaultCollectorInfoBounds,
  dungeonLayout,
  helperLayout,
} from "@cardanvil/frame-m15/extend";

import helperFrame from "../helper/frame.webp";
import frame from "./frame.webp";

/**
 * How far below M15's a dungeon is on the sheet, and the card on its back: the
 * oversized card is lower on it than an ordinary one.
 */
const OFFSET_Y = 29;

const { y, ...bounds } = omit(defaultCollectorInfoBounds, ["overrides"]);
const collectorInfo = { ...bounds, y: y + OFFSET_Y };

export const dungeonLayoutConfig = withCollectorInfoDefaults(
  dungeonLayout(frame, OFFSET_Y),
  collectorInfo,
);

export const helperLayoutConfig = withCollectorInfoDefaults(
  helperLayout(helperFrame, OFFSET_Y),
  collectorInfo,
);

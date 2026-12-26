import { vanguardLayouts } from "@cardanvil/frame-m15/extend";

import frame from "./frame.png";
import magicOnlineFrame from "./magicOnline/frame.png";
import * as magicOnlineMasks from "./magicOnline/masks";
import * as masks from "./masks";

/**
 * How far below M15's a vanguard is on the sheet: the oversized card is lower on
 * it than an ordinary one.
 */
const OFFSET_Y = 29;

export const {
  vanguard: vanguardLayoutConfig,
  magicOnline: magicOnlineVanguardLayoutConfig,
} = vanguardLayouts(
  {
    printed: { frame, masks },
    magicOnline: { frame: magicOnlineFrame, masks: magicOnlineMasks },
  },
  OFFSET_Y,
);

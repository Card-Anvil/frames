import frame from "./frame.png";
import { vanguardLayouts } from "./layouts";
import magicOnlineFrame from "./magicOnline/frame.png";
import * as magicOnlineMasks from "./magicOnline/masks";
import * as masks from "./masks";

export const {
  vanguard: vanguardLayoutConfig,
  magicOnline: magicOnlineVanguardLayoutConfig,
} = vanguardLayouts({
  printed: { frame, masks },
  magicOnline: { frame: magicOnlineFrame, masks: magicOnlineMasks },
});

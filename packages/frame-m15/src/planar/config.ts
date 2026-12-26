import frame from "./frame.png";
import { planarLayouts } from "./layouts";
import * as masks from "./masks";
import universesBeyondFrame from "./universesBeyond/frame.png";
import * as universesBeyondMasks from "./universesBeyond/masks";

export const {
  planar: planarLayoutConfig,
  useUniversesBeyondPlanes: universesBeyondPlanarLayoutConfig,
} = planarLayouts({
  original: { frame, masks },
  universesBeyond: { frame: universesBeyondFrame, masks: universesBeyondMasks },
});

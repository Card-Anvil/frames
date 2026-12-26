import { planarLayouts } from "@cardanvil/frame-m15/extend";

import frame from "./frame.png";
import * as masks from "./masks";
import universesBeyondFrame from "./universesBeyond/frame.png";
import * as universesBeyondMasks from "./universesBeyond/masks";

/**
 * How far right of M15's a plane is on the turned sheet: the oversized card is
 * lower on the sheet than an ordinary one.
 */
const OFFSET_X = -29;

export const {
  planar: planarLayoutConfig,
  useUniversesBeyondPlanes: universesBeyondPlanarLayoutConfig,
} = planarLayouts(
  {
    original: { frame, masks },
    universesBeyond: {
      frame: universesBeyondFrame,
      masks: universesBeyondMasks,
    },
  },
  OFFSET_X,
);

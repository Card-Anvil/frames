import { schemeLayouts } from "@cardanvil/frame-m15/extend";

import duskmournFrame from "./duskmourn/frame.png";
import * as duskmournMasks from "./duskmourn/masks";
import frame from "./frame.png";
import * as masks from "./masks";
import nicolBolasFrame from "./nicolBolas/frame.png";
import * as nicolBolasMasks from "./nicolBolas/masks";

/**
 * How far below M15's a scheme is on the sheet: the oversized card is lower on
 * it than an ordinary one.
 */
const OFFSET_Y = 29;

export const {
  scheme: schemeLayoutConfig,
  nicolBolas: nicolBolasSchemeLayoutConfig,
  duskmourn: duskmournSchemeLayoutConfig,
} = schemeLayouts(
  {
    archenemy: { frame, masks },
    nicolBolas: { frame: nicolBolasFrame, masks: nicolBolasMasks },
    duskmourn: { frame: duskmournFrame, masks: duskmournMasks },
  },
  OFFSET_Y,
);

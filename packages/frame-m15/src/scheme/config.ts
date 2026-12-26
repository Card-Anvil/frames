import duskmournFrame from "./duskmourn/frame.png";
import * as duskmournMasks from "./duskmourn/masks";
import frame from "./frame.png";
import { schemeLayouts } from "./layouts";
import * as masks from "./masks";
import nicolBolasFrame from "./nicolBolas/frame.png";
import * as nicolBolasMasks from "./nicolBolas/masks";

export const {
  scheme: schemeLayoutConfig,
  nicolBolas: nicolBolasSchemeLayoutConfig,
  duskmourn: duskmournSchemeLayoutConfig,
} = schemeLayouts({
  archenemy: { frame, masks },
  nicolBolas: { frame: nicolBolasFrame, masks: nicolBolasMasks },
  duskmourn: { frame: duskmournFrame, masks: duskmournMasks },
});

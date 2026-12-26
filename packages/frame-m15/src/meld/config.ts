import {
  CardBoxes,
  LayoutConfig,
  omit,
  TemplateSettingsConfig,
} from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as pt from "../regular/pt";
import * as darkPt from "../regular/pt/dark";
import * as resultCrowns from "../token/crowns";
import { darkBoxes, transformLayoutConfig } from "../transform/config";
import meldIcon from "../transform/icons/front/meld.png";
import * as resultBase from "./result";
import * as resultMasks from "./result/masks";

// The parts of a meld card are the front of a double-faced card, with an icon of
// their own. The card they make is drawn whole here, as its own Scryfall image
// is: a token's frame, with the art behind it and no line down its sides, and the
// dark bars of a back. Printed across both parts' backs it is this same card,
// larger, so Card Anvil cuts each back's half out of it.

const regular = regularLayoutConfig;

// A colorless result has light bars and a light plate, and black on them. A land
// with no color has the same bars, and the dark plate every other result has.
const blackOnColorless = {
  when: { frameColor: "c" },
  style: { color: "black" },
} as const;
const blackOnColorlessLand = {
  when: { frameColor: "l", pinlines: "l" },
  style: { color: "black" },
} as const;
const blackOnLightBars = [blackOnColorless, blackOnColorlessLand];

const resultBoxes: CardBoxes = {
  ...regular.boxes,
  art: seeThroughArt,
  title: { ...darkBoxes.title, overrides: blackOnLightBars },
  type: { ...darkBoxes.type, overrides: blackOnLightBars },
  ...(darkBoxes.pt && {
    pt: { ...darkBoxes.pt, overrides: [blackOnColorless] },
  }),
};

/**
 * What a part has on its back: half of the card it makes, as printed, or with
 * this on the whole of it, at the size of any other card.
 */
export const meldBackSettings = {
  useFullMeldBack: {
    type: "boolean",
    label: "Full Melded Card On Backs",
    helperText:
      "Puts the whole melded card on the back of each part, at normal size, in place of the half printed there.",
    defaultValue: false,
  },
} as const satisfies TemplateSettingsConfig;

export const meldLayoutConfig: LayoutConfig = {
  ...omit(transformLayoutConfig, [
    "compositeFrameAssets",
    "compositeMasks",
    "backBoxes",
    "backFrameAssets",
    "backMasks",
  ]),
  frameAssets: {
    ...omit(transformLayoutConfig.frameAssets, ["lessonIcon"]),
    dfcIconSet: {
      // Eldritch Moon's have the moon every double-faced card there has.
      mooneldrazidfc:
        transformLayoutConfig.frameAssets.dfcIconSet?.mooneldrazidfc,
      convertdfc: meldIcon,
    },
  },
  backBoxes: resultBoxes,
  backFrameAssets: {
    ...omit(regular.frameAssets, ["nyx", "titleNyx"]),
    base: resultBase,
    land: resultBase,
    pt: { ...darkPt, c: pt.c },
    crown: { base: resultCrowns },
  },
  backMasks: resultMasks,
  backCrownConfig: { x: 227, y: 217 },
};

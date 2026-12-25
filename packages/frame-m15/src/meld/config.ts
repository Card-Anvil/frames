import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import { regularLayoutConfig, seeThroughArt } from "../regular/config";
import * as pt from "../regular/pt";
import * as darkPt from "../regular/pt/dark";
import * as resultCrowns from "../token/crowns";
import { darkBoxes, transformLayoutConfig } from "../transform/config";
import meldIcon from "../transform/icons/front/meld.png";
import * as resultBase from "./result";
import * as resultMasks from "./result/masks";

// The parts of a meld card are the front of a double-faced card, with an icon of
// their own. The card they make, printed across both their backs, is drawn whole
// here, as its own Scryfall image is: a token's frame, with the art behind it and
// no line down its sides, and the dark bars of a back.

const regular = regularLayoutConfig;

// A colorless result has light bars and a light plate, and black on them.
const blackOnColorless = {
  when: { frameColor: "c" },
  style: { color: "black" },
} as const;

const resultBoxes: CardBoxes = {
  ...regular.boxes,
  art: seeThroughArt,
  title: { ...darkBoxes.title, overrides: [blackOnColorless] },
  type: { ...darkBoxes.type, overrides: [blackOnColorless] },
  ...(darkBoxes.pt && {
    pt: { ...darkBoxes.pt, overrides: [blackOnColorless] },
  }),
};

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
    ...omit(regular.frameAssets, ["land", "nyx", "titleNyx"]),
    base: resultBase,
    pt: { ...darkPt, c: pt.c },
    crown: { base: resultCrowns },
  },
  backMasks: resultMasks,
  backCrownConfig: { x: 227, y: 217 },
};

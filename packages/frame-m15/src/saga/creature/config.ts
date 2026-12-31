import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../../regular/config";
import { sagaLayoutConfig } from "../config";
import * as base from "./";
import * as banner from "./banner";
import * as bannerMasks from "./banner/masks";
import * as masks from "./masks";
import * as nyx from "./nyx";

const regular = regularLayoutConfig.boxes;
const saga = sagaLayoutConfig;

// A Saga whose type bar is moved up to make room for a creature's text box,
// with its reminder across the whole card above the art.
const boxes = {
  ...saga.boxes,
  art: { x: 1626, y: 1000, width: 1270, height: 2288 },
  reminder: { x: 407, y: 658, width: 2450, height: 292, fontSize: 95 },
  // From the divider under the reminder to the type bar.
  abilities: { x: 402, y: 992, width: 1222, height: 2270, fontSize: 86 },
  // Its baseline at y 3467, as printed.
  type: { ...saga.boxes.type, y: 3358.5, height: 144 },
  setSymbol: { x: 2590, y: 3336, width: 300, height: 175 },
  // Its keywords or flavor text.
  keyword: {
    x: 382,
    y: 3590,
    width: 2500,
    height: 290,
    fontSize: 97,
    textAlign: "center",
  },
  ...(regular.pt && { pt: regular.pt }),
  ...(regular.ptImage && { ptImage: regular.ptImage }),
} satisfies CardBoxes;

export const sagaCreatureLayoutConfig = {
  ...saga,
  boxes,
  frameAssets: {
    ...saga.frameAssets,
    base,
    nyx,
    pt: regularLayoutConfig.frameAssets.pt,
    saga: {
      ...saga.frameAssets.saga,
      // Its banner is a Saga's, moved up and a little shorter. Its top, all
      // gold, is part of the frame, where a legend crown covers it.
      banner,
      bannerMasks,
      bannerTransform: banner,
      bannerTransformMasks: bannerMasks,
      bannerOrigin: { x: 237, y: 645 },
    },
  },
  masks,
  // Up to the art, as printed.
  sagaConfig: { ...saga.sagaConfig, dividerSpan: { x: 452, width: 1174 } },
} as const satisfies LayoutConfig;

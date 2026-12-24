import { CardBoxes, LayoutConfig, omit } from "@cardanvil/frame-kit";

import sectionDivider from "../saga/abilities/divider.png";
import { sagaLayoutConfig } from "../saga/config";
import * as base from "./base";
import sectionHeading from "./levelBar.png";
import * as masks from "./masks";
import * as nyx from "./nyx";

// A Class or a Case is a Saga turned about: its art on the left (x 378–1626)
// and its text in a column on the right (x 1638–2886, y 616–3624), with the
// same bars, crowns and nickname banner.
const boxes: CardBoxes = omit(
  {
    ...sagaLayoutConfig.boxes,
    art: {
      ...sagaLayoutConfig.boxes.art,
      x: 370,
    },
    // As wide as printed ones set it. The space around each section is kept
    // inside the box, which is the whole column's height.
    abilities: {
      x: 1660,
      y: 616,
      width: 1172,
      height: 3008,
      fontSize: 106,
    },
  },
  ["pt"],
);

/** A Case's steps, ruled off as a Saga's chapters are. */
export const caseLayoutConfig = {
  ...omit(sagaLayoutConfig, ["sagaConfig"]),
  boxes,
  frameAssets: {
    ...omit(sagaLayoutConfig.frameAssets, ["saga"]),
    base,
    nyx,
    sectionDivider,
  },
  masks,
  // As printed: over half a line clear of the dividers, with any spare room
  // shared out between the sections.
  sectionConfig: { spacing: { section: { above: 0.62, below: 0.62 } } },
} as const satisfies LayoutConfig;

/**
 * A Class's levels: a divider under its reminder, then a bar above each level
 * from the second, with the level's cost and number in it. Printed Classes set
 * the bars and the reminder at one size, however large the levels' text is.
 */
export const classLayoutConfig = {
  ...caseLayoutConfig,
  frameAssets: { ...caseLayoutConfig.frameAssets, sectionHeading },
  sectionConfig: {
    ...caseLayoutConfig.sectionConfig,
    reminderFontSize: 82,
    heading: { x: 1638, baseline: 152, fontSize: 85 },
  },
} as const satisfies LayoutConfig;

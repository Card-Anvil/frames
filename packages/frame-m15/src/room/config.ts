import { CardBoxes, LayoutConfig, SecondFaceBoxes } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import * as base from "./";
import glassDark from "./glass/dark.png";
import glassLight from "./glass/light.png";
import * as masks from "./masks";

const { mana, title, type } = regularLayoutConfig.boxes;

// Both doors are read with the card turned a quarter turn clockwise, as a
// split card's halves are, so these are measured on the sheet lying on its
// side: 4440 wide and 3264 tall, with the collector line at its left. Each door
// has a name bar and a text box of its own, the second 1902px right of the
// first. The art, the type line and the reminder run across both.
const DOOR = 1902;

// The art goes on behind the type line and the reminder, down to the text.
const art = { x: 550, y: 544, width: 3524, height: 1660 };
/** Where the two doors meet, for a Room given a second art. */
const MIDDLE = 2312;

const rules = { x: 582, y: 2243, width: 1558, height: 712, fontSize: 104 };

const boxes: CardBoxes = {
  rotation: 90,
  art,
  firstArt: { ...art, width: MIDDLE - art.x },
  mana: { ...mana, x: 580, y: 325, width: 1588, height: 158 },
  title: { ...title, x: 582, y: 317, width: 1586, fontSize: 112 },
  type: {
    ...type,
    x: 576,
    y: 1763,
    width: 3494,
    height: 118,
    fontSize: 77,
    color: "white",
  },
  setSymbol: { x: 3870, y: 1772, width: 200, height: 102 },
  reminder: {
    x: 712,
    y: 1940,
    width: 3200,
    height: 252,
    fontSize: 77,
    color: "white",
    textAlign: "center",
  },
  rules,
};

const secondFaceBoxes: SecondFaceBoxes = {
  rotation: 90,
  art: { ...art, x: MIDDLE, width: art.x + art.width - MIDDLE },
  mana: { ...boxes.mana, x: boxes.mana.x + DOOR },
  title: { ...boxes.title, x: boxes.title.x + DOOR },
  rules: { ...rules, x: rules.x + DOOR },
};

/** A Room, each door in its own colors. */
export const roomLayoutConfig: LayoutConfig = {
  boxes,
  secondFaceBoxes,
  frameAssets: { base },
  masks,
  // What dims the art behind the type line and the reminder, and the light on
  // the edges of both.
  tintedImages: [
    { src: glassDark, x: 0, y: 0, color: "#000000" },
    { src: glassLight, x: 0, y: 0, color: "#ffffff" },
  ],
};

import { type DungeonConfig, type LayoutConfig } from "@cardanvil/frame-kit";

import { inEveryColor, movedBy } from "../sheet";
import floor from "./floor.webp";
import mist from "./mist.webp";
import plate from "./plate.webp";
import stone from "./stone.webp";

/** A plate light at its top, in `light`, over most of it `middle`, and dark at its foot. */
const shaded = (light: string, middle: string, dark: string) => [
  { at: 0, color: light },
  { at: 0.09, color: light },
  { at: 0.3, color: middle },
  { at: 0.82, color: middle },
  { at: 0.95, color: dark },
];

const mistColor = "rgb(200, 190, 193)";

/** Brown to gray are measured on the printed dungeons, in that order. */
const stones: DungeonConfig["stones"] = {
  brown: {
    plate: shaded("rgb(204, 194, 193)", "rgb(124, 109, 99)", "rgb(72, 60, 49)"),
    wall: "rgb(66, 58, 49)",
    floor: "rgb(196, 188, 185)",
    mist: mistColor,
  },
  blue: {
    plate: shaded(
      "rgb(181, 191, 214)",
      "rgb(103, 113, 130)",
      "rgb(59, 66, 73)",
    ),
    wall: "rgb(54, 60, 66)",
    floor: "rgb(184, 181, 180)",
    mist: mistColor,
  },
  green: {
    plate: shaded(
      "rgb(193, 194, 197)",
      "rgb(103, 109, 103)",
      "rgb(54, 71, 56)",
    ),
    wall: "rgb(43, 62, 45)",
    floor: "rgb(190, 185, 197)",
    mist: mistColor,
  },
  purple: {
    plate: shaded("rgb(187, 178, 199)", "rgb(92, 79, 102)", "rgb(62, 53, 68)"),
    wall: "rgb(50, 42, 58)",
    floor: "rgb(188, 182, 185)",
    mist: mistColor,
  },
  gray: {
    plate: shaded(
      "rgb(191, 188, 199)",
      "rgb(121, 114, 130)",
      "rgb(79, 73, 86)",
    ),
    wall: "rgb(66, 62, 75)",
    floor: "rgb(196, 198, 192)",
    mist: mistColor,
  },
  red: {
    plate: shaded("rgb(210, 190, 184)", "rgb(128, 90, 80)", "rgb(82, 46, 38)"),
    wall: "rgb(84, 44, 36)",
    floor: "rgb(196, 186, 181)",
    mist: mistColor,
  },
  white: {
    plate: shaded(
      "rgb(222, 219, 208)",
      "rgb(168, 163, 146)",
      "rgb(118, 112, 95)",
    ),
    wall: "rgb(122, 116, 98)",
    floor: "rgb(206, 202, 192)",
    mist: mistColor,
  },
};

/** Every layout has these; a dungeon's words are all in its rooms. */
const unused = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

/**
 * A dungeon in `frame`, drawn `y` px below where M15's is on the sheet. Wizards
 * has printed none oversized: there it is an ordinary one enlarged.
 */
export const dungeonLayout = (frame: string, y = 0): LayoutConfig => ({
  boxes: movedBy(y, {
    art: { x: 263, y: 263, width: 2738, height: 3746 },
    title: {
      x: 440,
      y: 330,
      width: 2384,
      height: 262,
      fontSize: 131.7,
      fontFamily: "Beleren Small Caps",
      color: "white",
      textAlign: "center",
    },
    mana: unused,
    type: unused,
    setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
  }),
  frameAssets: { base: inEveryColor(frame) },
  dungeonConfig: {
    map: { x: 373.5, y: 727.3 + y, cell: 158.3 },
    plate: { src: plate, gray: 0.8235, x: 255, y: 255 + y },
    textures: {
      // Under its own gray, for the shadows round its edges.
      wall: { src: stone, gray: 0.44 },
      floor: { src: floor, gray: 0.8, across: 8, down: 4 },
      mist: { src: mist, gray: 0.8 },
    },
    stones,
    name: { fontSize: 98.9, lineHeight: 1.153 },
    effect: { fontSize: 88.3, lineHeight: 1.011 },
    intro: { x: 700, y: 626 + y, width: 1864, height: 280, fontSize: 85 },
  },
  disabledFields: ["setSymbol"],
});

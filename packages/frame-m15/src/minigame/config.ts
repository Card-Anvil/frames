import {
  type CardBoxes,
  type LayoutConfig,
  type TemplateSettingsConfig,
} from "@cardanvil/frame-kit";

import { inEveryColor } from "../sheet";
import band from "./band.webp";
import card from "./card.webp";
import die from "./die.webp";
import end from "./end.webp";
import more from "./more.webp";
import other from "./other.webp";
import pack1 from "./pack1.webp";
import pack2 from "./pack2.webp";
import pack3 from "./pack3.webp";
import player1 from "./player1.webp";
import player2 from "./player2.webp";
import player3 from "./player3.webp";
import time from "./time.webp";

// The games to play with boosters that came with most sets from 2020 to 2024,
// measured on their scans: a black card with a band and headings in its set's
// color. Their words are set in a narrow Gotham, for which DIN Next stands in.

/** Each set's color and its panels', by the name the setting has for it. */
const COLORS = {
  White: { color: "#dedcde", panel: "rgb(76, 74, 76)", sets: ["macr", "mone"] },
  "Pale Blue": { color: "#dafafa", panel: "rgb(54, 46, 50)", sets: ["mkhm"] },
  Blue: { color: "#1d9cf9", panel: "rgb(48, 50, 47)", sets: ["mneo"] },
  Indigo: { color: "#2540a6", panel: "rgb(24, 24, 22)", sets: ["mclb"] },
  Teal: { color: "#3c98a0", panel: "rgb(42, 43, 46)", sets: ["msnc"] },
  Olive: { color: "#778535", panel: "rgb(94, 94, 101)", sets: ["mbro"] },
  Gold: { color: "#e2a640", panel: "rgb(98, 95, 104)", sets: ["mdmu", "mltr"] },
  Orange: {
    color: "#d47236",
    panel: "rgb(48, 46, 50)",
    sets: ["mmid", "mstx"],
  },
  Red: {
    color: "#e6321a",
    panel: "rgb(48, 46, 47)",
    sets: ["mafr", "mvow", "mznr"],
  },
  Violet: { color: "#8b65b7", panel: "rgb(34, 35, 29)", sets: ["mmh2"] },
} as const;

export const minigameSettings = {
  color: {
    type: "select",
    label: "Minigame Color",
    helperText: "The color of the band, the name and the headings.",
    defaultValue: "As Printed",
    options: [
      "As Printed",
      "White",
      "Pale Blue",
      "Blue",
      "Indigo",
      "Teal",
      "Olive",
      "Gold",
      "Orange",
      "Red",
      "Violet",
    ],
  },
} as const satisfies TemplateSettingsConfig;

/** Every layout has these; a minigame prints none of them. */
const unused = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

// The largest the words are set. Print sets them taller and narrower; the most
// words a side has shrink to about 88.
const WORDS = { fontFamily: "DIN Next", fontSize: 96, color: "white" };

const minigame = ({
  color,
  panel,
}: {
  color: string;
  panel: string;
}): LayoutConfig => {
  const boxes: CardBoxes = {
    // Nothing shows through the card.
    art: { x: 257, y: 257, width: 2750, height: 3700 },
    title: {
      x: 330,
      y: 540,
      width: 2604,
      height: 260,
      fontSize: 128,
      fontFamily: "Gotham",
      fontWeight: "normal",
      letterSpacing: 14,
      color,
      textAlign: "center",
      uppercase: true,
    },
    mana: unused,
    type: unused,
    setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
    abilities: { ...WORDS, x: 428, y: 1066, width: 2420, height: 2670 },
    rules: { ...WORDS, x: 428, y: 1066, width: 2420, height: 2670 },
  };
  return {
    boxes,
    // A back goes on where its front stopped, under no band and no name.
    backBoxes: {
      ...boxes,
      abilities: { ...WORDS, x: 428, y: 320, width: 2420, height: 3440 },
      rules: { ...WORDS, x: 428, y: 320, width: 2420, height: 3440 },
    },
    frameAssets: { base: inEveryColor(card) },
    backFrameAssets: { base: inEveryColor(card) },
    tintedImages: [{ src: band, x: 284, y: 277, color, when: { back: false } }],
    sectionConfig: {
      spacing: { section: { above: 0.62, below: 0.36 } },
    },
    minigameConfig: {
      headingColor: color,
      panel: { x: 284, width: 2697, color: panel },
      row: {
        x: 330,
        y: 824,
        width: 2604,
        height: 236,
        fontSize: 64,
        fontFamily: "DIN Next",
        fontWeight: "normal",
        color: "white",
      },
      icons: {
        players: [player1, player2, player3],
        packs: [pack1, pack2, pack3],
        time,
        die,
        other,
      },
      foot: { more, end, x: 1632, y: 3945 },
    },
    disabledFields: ["setSymbol"],
    templateSettings: minigameSettings,
  };
};

export const minigameLayoutConfig = minigame(COLORS.White);

/** By the names the setting has for them, and the sets they were printed in. */
export const alternateMinigames: Record<string, LayoutConfig> =
  Object.fromEntries(
    Object.entries(COLORS).flatMap(([name, { sets, ...colors }]) => {
      const layout = minigame(colors);
      return [name, ...sets].map((key) => [key, layout] as const);
    }),
  );

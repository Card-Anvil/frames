import {
  CollectorInfoLine,
  LayoutConfig,
  StickerConfig,
  TemplateSettingsConfig,
  withCollectorInfoDefaults,
} from "@cardanvil/frame-kit";

import { inEveryColor } from "../sheet";
import { stickerLibrary } from "./library";
import { stickerWords } from "./words";

// Sticker sheets, measured from the 48 of Unfinity, Secret Lair's five, and the
// one of Theros's Hero's Path. A sheet has whatever stickers it is given,
// so what differs here is only what is under them and where they start.

/** The names the setting has for the sheets other than the card's own. */
export const STICKER_SHEETS = [
  "Unfinity",
  "Secret Lair",
  "Theros",
  "Open Sky",
  "White",
] as const;

export const stickerSheetSettings = {
  sheet: {
    type: "select",
    label: "Sheet",
    helperText:
      "What the stickers are on. As Printed is the card's own sheet, or Unfinity's.",
    defaultValue: "As Printed",
    options: ["As Printed", ...STICKER_SHEETS],
  },
  showCutLines: {
    type: "boolean",
    label: "Show Cut Lines",
    helperText:
      "The crease printed sheets have round each sticker. Turn it off for a sheet you'll really cut.",
    defaultValue: true,
  },
  cutFile: {
    type: "select",
    label: "Save Cut Outlines",
    helperText:
      "Saves the lines to cut along beside the image, for a cutting machine. DXF opens in the free Silhouette Studio, SVG in most others.",
    defaultValue: "Off",
    options: ["Off", "SVG", "DXF", "SVG and DXF"],
  },
} as const satisfies TemplateSettingsConfig;

/** Art's white border and the cut inside it, as Unfinity prints them. */
const ART = { border: 70, cut: 42 } as const;

const TILE = { fill: "#ded9e2", radius: 22 } as const;

/** Every layout has these; a sticker sheet draws its words from its stickers. */
const UNUSED = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

const sheet = (
  frame: string,
  config: Omit<StickerConfig, "library" | "words" | "art" | "tile"> &
    Partial<Pick<StickerConfig, "tile">> & {
      spots?: StickerConfig["art"]["spots"];
    },
  collectorInfo: {
    color: string;
    x: number;
    y: number;
    lines?: readonly CollectorInfoLine[];
  },
): LayoutConfig => {
  const { spots = [], tile = TILE, ...places } = config;
  return {
    ...withCollectorInfoDefaults(
      {
        boxes: {
          art: { x: 0, y: 0, width: 3264, height: 4440 },
          title: UNUSED,
          mana: UNUSED,
          type: UNUSED,
          setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
        },
        frameAssets: { base: inEveryColor(frame) },
      },
      { width: 1050, height: 140, fontSize: 42, ...collectorInfo },
    ),
    stickerConfig: {
      library: stickerLibrary,
      words: stickerWords,
      art: { ...ART, spots },
      tile,
      ...places,
    },
    templateSettings: stickerSheetSettings,
    disabledFields: ["setSymbol"],
  };
};

const spot = (x: number, y: number) => ({
  x: x - 420,
  y: y - 420,
  width: 840,
  height: 840,
});

/**
 * Unfinity's credits have a corner to themselves, left of the first price: the
 * artist goes on a line of their own, as print has each of theirs.
 */
const UNFINITY_CREDITS: readonly CollectorInfoLine[] = [
  {
    elements: [
      { type: "cardNumber", spacingAfter: 34, letterSpacing: 8 },
      { type: "setCode", spacingAfter: 34, letterSpacing: 6 },
      { type: "language", letterSpacing: 4 },
    ],
  },
  {
    elements: [
      {
        type: "artistSymbol",
        useManaFont: true,
        manaSymbol: "a",
        spacingAfter: 10,
      },
      { type: "artist", letterSpacing: 0 },
    ],
  },
  { elements: [{ type: "creatorName" }] },
];

/** Unfinity's: name, art, abilities and power and toughness, and what each costs. */
export const unfinitySheet = (frame: string) =>
  sheet(
    frame,
    {
      spots: [spot(866, 1908), spot(1716, 1100), spot(2408, 1908)],
      names: {
        row: {
          x: 400,
          y: 355,
          width: 2480,
          height: 214,
          fontSize: 97.5,
          fontFamily: "Beleren",
        },
        gap: 40,
        cutHeight: 194,
      },
      abilities: {
        box: { x: 652, y: 2512, width: 2236, height: 1236, fontSize: 87 },
        costs: { x: 467, left: 366, right: 574, divider: "#efeaf4" },
      },
      powerToughness: [1865, 2711].map((x, i) => ({
        box: {
          x: x - 236,
          y: 3850,
          width: 472,
          height: 264,
          fontSize: 122,
          fontFamily: "Beleren",
        },
        cut: { x: x - 312, y: 3776, width: 624, height: 396, radius: 130 },
        cost: { x: 1466 + i * 844, y: 3916 },
        label: { x: 1462 + i * 844, y: 4092 },
      })),
    },
    { x: 262, y: 3880, color: "white", lines: UNFINITY_CREDITS },
  );

/** Secret Lair's: art on a pattern, and whatever words it is given, loose. */
export const secretLairSheet = (frame: string) =>
  sheet(
    frame,
    {
      spots: [
        spot(900, 1000),
        spot(2300, 1000),
        spot(900, 2700),
        spot(2300, 2700),
      ],
    },
    { x: 330, y: 4010, color: "black" },
  );

/** Theros's: seven abilities, each a whole row. */
export const therosSheet = (white: string) =>
  sheet(
    white,
    {
      tile: { fill: "#f1f1f1", radius: 14 },
      abilities: {
        box: { x: 434, y: 173, width: 2396, height: 3900, fontSize: 100 },
        rows: { gap: 40, inset: 24 },
      },
    },
    // Clear of the card's bottom edge, at 4296.
    { x: 330, y: 4098, color: "black" },
  );

/** A sheet of nothing but a background, for stickers put anywhere. */
export const openSheet = (frame: string, color: string) =>
  sheet(
    frame,
    { spots: [spot(1632, 1000), spot(900, 2000), spot(2364, 2000)] },
    { x: 330, y: 4010, color },
  );

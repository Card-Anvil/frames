/**
 * The layouts a new frame can start with, each a working starting point: its boxes, measured on
 * the built-in frames (M15's normal, saga and planeswalker; Borderless's station), and what art it
 * needs beyond the base colours. Positions are on the 3264 × 4440 sheet, bleed included.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { NewFrameLayout } from "../../src/sidecarProtocol.ts";

/** A text or image box, as `boxes.ts` writes it. */
export type BoxSource = Readonly<Record<string, number | string>>;

export interface LayoutTemplate {
  readonly key: NewFrameLayout;
  /** The frame's folder for this layout's files. */
  readonly folder: string;
  /** The export that holds the layout's config, in its folder's `layout.ts`. */
  readonly exportName: string;
  readonly label: string;
  readonly description: string;
  readonly boxes: Readonly<Record<string, BoxSource>>;
  /** Art this layout needs beyond its base colours. */
  readonly extras: "saga" | "planeswalker" | "station" | null;
}

const title = { x: 390, y: 385, width: 2540, height: 172, fontSize: 120 };
const mana = { x: 370, y: 373, width: 2536, height: 177, fontSize: 55 };
/** The artist line and set information along the bottom, on the black border. */
const collectorInfo = {
  x: 333,
  y: 4019,
  width: 2200,
  height: 200,
  fontSize: 53,
  color: "white",
};

const normalBoxes = {
  art: { x: 376, y: 610, width: 2512, height: 1839 },
  mana,
  title,
  type: { x: 390, y: 2532, width: 2500, height: 144, fontSize: 106 },
  setSymbol: { x: 2590, y: 2505, width: 300, height: 175 },
  rules: { x: 390, y: 2766, width: 2471, height: 1180, fontSize: 116 },
  pt: { x: 2466, y: 3846, width: 490, height: 230, fontSize: 116 },
  collectorInfo,
};

export const LAYOUTS: readonly LayoutTemplate[] = [
  {
    key: "normal",
    folder: "normal",
    exportName: "normal",
    label: "Normal",
    description: "Creatures, spells, artifacts and lands: most cards.",
    boxes: normalBoxes,
    extras: null,
  },
  {
    key: "token",
    folder: "token",
    exportName: "token",
    label: "Token",
    description: "Tokens, with a taller art window and the name centred.",
    boxes: {
      ...normalBoxes,
      art: { x: 376, y: 610, width: 2512, height: 2330 },
      title: { ...title, textAlign: "center" },
      type: { x: 390, y: 2990, width: 2500, height: 144, fontSize: 106 },
      setSymbol: { x: 2590, y: 2963, width: 300, height: 175 },
      rules: { x: 390, y: 3200, width: 2471, height: 746, fontSize: 116 },
    },
    extras: null,
  },
  {
    key: "saga",
    folder: "saga",
    exportName: "saga",
    label: "Saga",
    description: "Sagas: chapters down the left, the art down the right.",
    boxes: {
      art: { x: 1620, y: 600, width: 1270, height: 3030 },
      mana: { ...mana, width: 2538 },
      title,
      type: { x: 390, y: 3710, width: 2500, height: 144, fontSize: 110 },
      setSymbol: { x: 2590, y: 3705, width: 300, height: 144 },
      abilities: { x: 390, y: 660, width: 1224, height: 2945, fontSize: 85 },
      pt: { x: 2650, y: 4050, width: 350, height: 200, fontSize: 160 },
      collectorInfo,
    },
    extras: "saga",
  },
  {
    key: "normal_planeswalker",
    folder: "planeswalker",
    exportName: "planeswalker",
    label: "Planeswalker",
    description: "Planeswalkers: loyalty abilities, and a starting loyalty.",
    boxes: {
      art: { x: 340, y: 550, width: 2585, height: 3420 },
      mana: { x: 370, y: 310, width: 2539, height: 172, fontSize: 45 },
      title: { x: 370, y: 320, width: 2540, height: 172, fontSize: 120 },
      type: { x: 370, y: 2537, width: 2500, height: 144, fontSize: 110 },
      setSymbol: { x: 2506, y: 2510, width: 374, height: 170 },
      abilities: {
        x: 490,
        y: 2755,
        width: 2415,
        height: 1210,
        fontSize: 109.375,
      },
      startingLoyalty: {
        x: 2540,
        y: 3820,
        width: 450,
        height: 293,
        fontSize: 150,
      },
      collectorInfo: { ...collectorInfo, y: 4039 },
    },
    extras: "planeswalker",
  },
  {
    key: "normal_station",
    folder: "station",
    exportName: "station",
    label: "Station",
    description: "Spacecraft and Planets: a band for each charge threshold.",
    boxes: {
      ...Object.fromEntries(
        Object.entries(normalBoxes).filter(([name]) => name !== "rules"),
      ),
      abilities: { x: 400, y: 2744, width: 2470, height: 1221, fontSize: 110 },
    },
    extras: "station",
  },
];

/**
 * The layouts `root`'s own frame-kit knows: its layout module names each kind (`"station"`), so a
 * frame-kit from before one has no mention of it. Unreadable, every layout is offered, and
 * validation says what is wrong.
 */
export async function supportedLayouts(
  root: string,
): Promise<ReadonlySet<NewFrameLayout>> {
  const kit = path.join(root, "node_modules/@cardanvil/frame-kit");
  for (const file of ["dist/schema/layout.js", "src/schema/layout.ts"]) {
    const text = await readFile(path.join(kit, file), "utf8").catch(
      () => undefined,
    );
    if (text !== undefined) {
      return new Set(
        LAYOUTS.filter((layout) => {
          const kind = layout.key.split("_").at(-1) ?? layout.key;
          return text.includes(`"${kind}"`);
        }).map((layout) => layout.key),
      );
    }
  }
  return new Set(LAYOUTS.map((layout) => layout.key));
}

export function layoutTemplate(key: NewFrameLayout): LayoutTemplate {
  const found = LAYOUTS.find((layout) => layout.key === key);
  if (found === undefined) {
    throw new Error(`Frame Studio has no ${key} layout to start from`);
  }
  return found;
}

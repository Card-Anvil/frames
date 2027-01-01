import { CardBoxes } from "@cardanvil/frame-kit";

import { planeswalkerLayoutConfig } from "./config";

/** A planeswalker's three box sets: `boxes`, two abilities, four or more. */
export interface PlaneswalkerBoxSets {
  boxes: CardBoxes;
  twoAbilityBoxes: CardBoxes;
  tallBoxes: CardBoxes;
}

const { boxes, twoAbilityBoxes, tallBoxes } = planeswalkerLayoutConfig;

const ordinary: PlaneswalkerBoxSets = {
  boxes,
  twoAbilityBoxes: twoAbilityBoxes ?? boxes,
  tallBoxes: tallBoxes ?? boxes,
};

/** Each of a planeswalker's box sets with the same change made to it. */
export function mapBoxSets(
  change: (boxes: CardBoxes) => CardBoxes,
  from: PlaneswalkerBoxSets = ordinary,
): PlaneswalkerBoxSets {
  return {
    boxes: change(from.boxes),
    twoAbilityBoxes: change(from.twoAbilityBoxes),
    tallBoxes: change(from.tallBoxes),
  };
}

/** The name starts past the circle at the left end of its bar. */
export const leftCircleTitle = (set: CardBoxes): CardBoxes => ({
  ...set,
  title: { ...set.title, x: 634, width: 2276 },
});

/** The name and the mana cost end before the circle at the right end. */
export const rightCircleTitle = (set: CardBoxes): CardBoxes => ({
  ...set,
  // Both end at x 2660: the name starts 26 px right of the mana cost's box.
  title: { ...set.title, width: 2264 },
  mana: { ...set.mana, width: 2290 },
});

/** The bars are dark, so what is on them is white. */
export const whiteOnBars = (set: CardBoxes): CardBoxes => ({
  ...set,
  title: { ...set.title, color: "white" },
  type: { ...set.type, color: "white" },
});

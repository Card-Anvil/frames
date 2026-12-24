import { borderlessPlaneswalkerLayoutConfig } from "@cardanvil/frame-borderless/extend";
import { CardBoxes, LayoutConfig } from "@cardanvil/frame-kit";

// Regular frames (3-ability) + tall frames (4-ability)
import * as base from "./regular";
import * as masks from "./regular/masks";
import * as tall from "./tall";
import * as tallMasks from "./tall/masks";

const borderless = borderlessPlaneswalkerLayoutConfig;

/**
 * Borderless's boxes, with the art kept to the card's face. The name bar is
 * light in every color here, black included, and the type bar is dark.
 */
export const planeswalkerBoxes = (boxes: CardBoxes): CardBoxes => ({
  ...boxes,
  art: { x: 0, y: 240, width: 3264, height: 3800 },
  title: { ...boxes.title, overrides: [] },
  type: { ...boxes.type, color: "white", overrides: [] },
});

/**
 * As printed on Ultimate Masters' Liliana of the Veil and Karn Liberated:
 * Borderless's see-through text box and name bar inside a black border, which
 * is cut away beside the art. The dark type bar is in the frames themselves,
 * since it sits higher on the tall ones than one `extendedOverlay` could.
 */
export const extendedPlaneswalkerLayoutConfig: LayoutConfig = {
  ...borderless,
  boxes: planeswalkerBoxes(borderless.boxes),
  ...(borderless.tallBoxes && {
    tallBoxes: planeswalkerBoxes(borderless.tallBoxes),
  }),
  ...(borderless.twoAbilityBoxes && {
    twoAbilityBoxes: planeswalkerBoxes(borderless.twoAbilityBoxes),
  }),
  ...(borderless.planeswalkerConfig && {
    planeswalkerConfig: {
      ...borderless.planeswalkerConfig,
      // The bands fade into each other rather than meeting at a torn edge.
      bandFade: 100,
    },
  }),
  frameAssets: { ...borderless.frameAssets, base, tall },
  masks: { ...borderless.masks, ...masks },
  tallMasks: { ...borderless.tallMasks, ...tallMasks },
};

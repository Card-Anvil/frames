/**
 * How the new-frame form names the example's layouts and variants, in the order it offers them,
 * by family. `catalog.test.ts` keeps this in step with the example: a layout added to it needs
 * a line here.
 */
import type {
  LayoutChoice,
  VariantChoice,
} from "../../../src/sidecarProtocol.ts";

export const LAYOUT_CHOICES: readonly LayoutChoice[] = [
  {
    key: "normal",
    group: "Regular",
    label: "Normal",
    description: "Creatures, spells, artifacts and lands.",
  },
  {
    key: "token",
    group: "Regular",
    label: "Token",
    description: "Tokens, and each face of a double-faced token.",
  },
  {
    key: "normal_station",
    group: "Regular",
    label: "Station",
    description: "A Spacecraft's or Planet's rules, then a band per threshold.",
  },
  {
    key: "normal_planeswalker",
    group: "Planeswalkers",
    label: "Planeswalker",
    description: "Loyalty abilities down the text box, the art behind them.",
  },
  {
    key: "transform_planeswalker",
    group: "Planeswalkers",
    label: "Transforming planeswalker",
    description: "A planeswalker with a face to transform to.",
  },
  {
    key: "modal_dfc_planeswalker",
    group: "Planeswalkers",
    label: "Modal planeswalker",
    description: "A planeswalker on a modal double-faced card.",
  },
  {
    key: "transform",
    group: "Double-faced",
    label: "Transform",
    description: "Two faces, the second transformed to.",
  },
  {
    key: "modal_dfc",
    group: "Double-faced",
    label: "Modal double-faced",
    description: "Two faces, either one cast.",
  },
  {
    key: "saga",
    group: "Sagas",
    label: "Saga",
    description: "Chapters down the left, the art on the right.",
  },
  {
    key: "saga_creature",
    group: "Sagas",
    label: "Saga creature",
    description: "A Saga with power and toughness.",
  },
  {
    key: "saga_transform",
    group: "Sagas",
    label: "Transforming Saga",
    description: "A Saga that transforms after its last chapter.",
  },
  {
    key: "saga_transform_creature",
    group: "Sagas",
    label: "Transforming Saga creature",
    description: "A transforming Saga with power and toughness.",
  },
  {
    key: "class",
    group: "Sections",
    label: "Class",
    description: "Levels down a column beside the art.",
  },
  {
    key: "case",
    group: "Sections",
    label: "Case",
    description: "A Case's steps down a column beside the art.",
  },
  {
    key: "adventure",
    group: "Two spells",
    label: "Adventure",
    description: "The Adventure in a storybook, or inset on the normal frame.",
  },
  {
    key: "omen",
    group: "Two spells",
    label: "Omen",
    description: "The Omen inset beside the card's rules.",
  },
  {
    key: "prepare",
    group: "Two spells",
    label: "Prepare",
    description: "The spell inset on the right, beside the card's rules.",
  },
  {
    key: "battle",
    group: "Turned",
    label: "Battle",
    description: "Read sideways, with its defense in a shield.",
  },
  {
    key: "split",
    group: "Turned",
    label: "Split",
    description: "Two halves side by side, read sideways.",
  },
  {
    key: "aftermath",
    group: "Turned",
    label: "Aftermath",
    description: "A half across the top, and one up the bottom.",
  },
  {
    key: "flip",
    group: "Turned",
    label: "Flip",
    description: "A second face printed upside down below the art.",
  },
];

/** The "Frame variant" setting's values, besides `normal`, as the form offers them. */
export const VARIANT_CHOICES: readonly Omit<VariantChoice, "layouts">[] = [
  {
    key: "textless",
    label: "Textless",
    description: "No text box: the art runs down the card.",
  },
  {
    key: "showcase",
    label: "Showcase",
    description:
      "Floating text over full art, a symbol font of its own, extended art and more.",
  },
];

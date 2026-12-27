import type {
  BorderState,
  PinlinesCondition,
  RenderCondition,
} from "../schema/condition.js";
import type { CardBoxes, SecondFaceBoxes, TextBox } from "../schema/frame.js";
import type { FrameColor } from "../schema/frameAssets.js";

/** What text boxes' `overrides` are matched against, for one render. */
export interface OverrideState {
  /** The border as it is about to be drawn; see `BorderStateSchema`. */
  border: BorderState;
  /** The template settings in effect for the layout, defaults included. */
  settings: Readonly<Record<string, unknown>>;
  /**
   * The card's frame color, when there is a card. A condition on it never
   * matches without one.
   */
  frameColor?: FrameColor;
  /**
   * The card's pinline colors, left to right (see `pinlineColors`), when
   * there is a card. A condition on them never matches without one.
   */
  pinlines?: readonly FrameColor[];
  /**
   * Whether the card is a hybrid (`FrameDetails.isHybrid`), when there is a
   * card. A condition on it never matches without one.
   */
  hybrid?: boolean;
  /**
   * Whether the face is drawn in its snow frames (see `usesSnowFrames`), when
   * there is a card. A condition on it never matches without one.
   */
  snow?: boolean;
  /**
   * Whether the face is drawn as a back, when there is a card. A condition on
   * it never matches without one.
   */
  back?: boolean;
}

/** Whether a card's pinline colors satisfy a `pinlines` condition. */
function pinlinesMatch(
  when: PinlinesCondition,
  pinlines: readonly FrameColor[],
): boolean {
  if (typeof when === "string") {
    return pinlines.join("") === when;
  }
  if (isPinlinesValueList(when)) {
    return when.includes(pinlines.join(""));
  }
  return Object.entries(when).every(([index, wanted]) => {
    const color = pinlines[Number(index)];
    if (color === undefined) {
      return false;
    }
    return typeof wanted === "string"
      ? color === wanted
      : wanted.includes(color);
  });
}

function isPinlinesValueList(
  when: PinlinesCondition,
): when is readonly string[] {
  return Array.isArray(when);
}

/**
 * The `CardBoxes` members that are text boxes, and so can carry `overrides`.
 * `boxOverrides.test.ts` fails if the contract gains one this does not list.
 */
const TEXT_BOX_KEYS = [
  "mana",
  "title",
  "titleEnd",
  "type",
  "rules",
  "abilities",
  "reminder",
  "pt",
  "power",
  "toughness",
  "collectorInfo",
  "startingLoyalty",
  "nicknameTitle",
  "keyword",
  "flipsidePt",
  "flipsideType",
  "flipsideManaCost",
  "flipsideRules",
  "insetTitle",
  "insetMana",
  "insetType",
  "insetRules",
  "defense",
  "handModifier",
  "lifeModifier",
  "flavor",
  "fuse",
] as const satisfies readonly (keyof CardBoxes)[];

/**
 * The same for a second face's set. `boxOverrides.test.ts` holds this list to
 * the contract too.
 */
const SECOND_FACE_TEXT_BOX_KEYS = [
  "title",
  "mana",
  "type",
  "rules",
  "pt",
  "power",
  "toughness",
] as const satisfies readonly (keyof SecondFaceBoxes)[];

/**
 * Whether every condition a `RenderCondition` names holds for one render — a
 * text box override's, a gradient's or a tinted image's.
 */
export function overrideMatches(
  when: RenderCondition,
  state: OverrideState,
): boolean {
  if (when.border !== undefined) {
    const borders =
      typeof when.border === "string" ? [when.border] : when.border;
    if (!borders.includes(state.border)) {
      return false;
    }
  }
  if (when.frameColor !== undefined) {
    const colors =
      typeof when.frameColor === "string" ? [when.frameColor] : when.frameColor;
    if (state.frameColor === undefined || !colors.includes(state.frameColor)) {
      return false;
    }
  }
  if (
    when.pinlines !== undefined &&
    (state.pinlines === undefined ||
      !pinlinesMatch(when.pinlines, state.pinlines))
  ) {
    return false;
  }
  if (when.hybrid !== undefined && state.hybrid !== when.hybrid) {
    return false;
  }
  if (when.snow !== undefined && state.snow !== when.snow) {
    return false;
  }
  if (when.back !== undefined && state.back !== when.back) {
    return false;
  }
  return Object.entries(when.settings ?? {}).every(
    ([key, value]) => state.settings[key] === value,
  );
}

/** A text box as one render has it, with its matching `overrides` merged in. */
export function resolveTextBox(box: TextBox, state: OverrideState): TextBox {
  const { overrides = [], ...resolved } = box;
  for (const override of overrides) {
    if (overrideMatches(override.when, state)) {
      Object.assign(resolved, override.style);
    }
  }
  return resolved;
}

/**
 * A box set as the renderer draws it for one render: each text box with its
 * matching `overrides` merged over it in order, and the list itself dropped.
 * Bare bounds (`art`, `setSymbol`, `ptImage`) pass through untouched.
 */
export function resolveBoxOverrides(
  boxes: CardBoxes,
  state: OverrideState,
): CardBoxes {
  const resolved = { ...boxes };
  for (const key of TEXT_BOX_KEYS) {
    const box = boxes[key];
    if (box?.overrides) {
      resolved[key] = resolveTextBox(box, state);
    }
  }
  return resolved;
}

/** {@link resolveBoxOverrides} for the set a second face is drawn from. */
export function resolveSecondFaceBoxOverrides(
  boxes: SecondFaceBoxes,
  state: OverrideState,
): SecondFaceBoxes {
  const resolved = { ...boxes };
  for (const key of SECOND_FACE_TEXT_BOX_KEYS) {
    const box = boxes[key];
    if (box?.overrides) {
      resolved[key] = resolveTextBox(box, state);
    }
  }
  return resolved;
}

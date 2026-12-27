import type { FrameColor } from "../schema/frameAssets.js";

/** What says a card has a printed treatment: Scryfall's, and its own rules. */
export interface TreatmentSource {
  /** Scryfall's `frame_effects` for the card. */
  frameEffects?: readonly string[];
  /** The rules text of the face being drawn. */
  oracleText?: string;
}

/**
 * Whether a card is drawn with the miracle treatment (`frameAssets.miracle`):
 * Scryfall gives it the `miracle` frame effect, or its rules have a miracle
 * cost, a line that begins "Miracle". The rules cover a card typed in by hand.
 */
export function isMiracleCard({
  frameEffects,
  oracleText,
}: TreatmentSource): boolean {
  return (
    frameEffects?.includes("miracle") === true ||
    /^miracle\b/im.test(oracleText ?? "")
  );
}

/**
 * Whether a card is drawn with the spree treatment (`frameAssets.spree`):
 * Scryfall gives it the `spree` frame effect, or its rules begin a line with
 * "Spree".
 */
export function isSpreeCard({
  frameEffects,
  oracleText,
}: TreatmentSource): boolean {
  return (
    frameEffects?.includes("spree") === true ||
    /^spree\b/im.test(oracleText ?? "")
  );
}

/**
 * Whether a card is drawn with the draft treatment (`frameAssets.draft`):
 * Scryfall gives it the `draft` frame effect, or its rules begin with something
 * to do as it is drafted, or with what was before the game starts.
 */
export function isDraftCard({
  frameEffects,
  oracleText,
}: TreatmentSource): boolean {
  return (
    frameEffects?.includes("draft") === true ||
    /^(?:(?:draft|reveal) [^.\n]* (?:face up|as you draft it)|before you shuffle your deck to start the game)\b/i.test(
      oracleText ?? "",
    )
  );
}

/**
 * Whether a card is drawn with the companion crown
 * (`crown.companionInsert`): Scryfall gives it the `companion` frame effect,
 * or its rules begin a line with "Companion —".
 */
export function isCompanionCard({
  frameEffects,
  oracleText,
}: TreatmentSource): boolean {
  return (
    frameEffects?.includes("companion") === true ||
    /^companion\s*—/im.test(oracleText ?? "")
  );
}

/** What says a basic land prints a mana symbol in place of its rules. */
export interface BasicLandSource {
  /** The type line of the face being drawn. */
  typeLine: string;
  /** Its rules text, as it would be drawn. */
  oracleText?: string;
  /** Its flavor text. */
  flavorText?: string;
}

const BASIC_LAND_COLORS = {
  plains: "w",
  island: "u",
  swamp: "b",
  mountain: "r",
  forest: "g",
} as const;

/**
 * The rules of a land that taps for one mana, "({T}: Add {G}.)", in any
 * language, or the one symbol some old printings have on Scryfall for it. The
 * color is captured. Nothing but one sentence's words may be around the symbol:
 * another cost, or a second effect, is text of the land's own.
 */
const ONE_MANA =
  /^(?:\(?\{T\}\s*[:：][^(){}\d\n.,;。，；]*\{([WUBRGC])\}[^(){}\d\n.,;。，；]*[.。]?\)?|\{?([WUBRGC])\}?)$/i;

/** What parts a type line's subtypes from its types, however it was typed. */
const TYPE_DASH = /—|\s[–-]\s/;

const isManaColor = (
  color: string | undefined,
): color is "w" | "u" | "b" | "r" | "g" | "c" =>
  color !== undefined && "wubrgc".includes(color);

/**
 * Which of `frameAssets.basicLandMark` a card has in its text box: the color its
 * rules say it makes, or else its basic land type's, `c` for one with no
 * subtype (Wastes), or `undefined` for any other card. A basic land with rules
 * or flavor text of its own has none, as the text goes where the symbol would.
 */
export function basicLandMarkColor({
  typeLine,
  oracleText = "",
  flavorText = "",
}: BasicLandSource): FrameColor | undefined {
  const [supertypes = "", subtypes = ""] = typeLine.split(TYPE_DASH);
  if (!/\bbasic\b/i.test(supertypes) || !/\bland\b/i.test(supertypes)) {
    return undefined;
  }
  const rules = oracleText.trim();
  const oneMana = ONE_MANA.exec(rules);
  if ((rules !== "" && !oneMana) || flavorText.trim() !== "") {
    return undefined;
  }
  const made = (oneMana?.[1] ?? oneMana?.[2])?.toLowerCase();
  if (isManaColor(made)) {
    return made;
  }
  const colors = Object.entries(BASIC_LAND_COLORS).flatMap(([type, color]) =>
    new RegExp(`\\b${type}\\b`, "i").test(subtypes) ? [color] : [],
  );
  if (colors.length === 0) {
    return subtypes.trim() === "" ? "c" : undefined;
  }
  return colors.length > 1 ? undefined : colors[0];
}

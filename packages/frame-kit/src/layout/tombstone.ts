import { TOMBSTONE_OPTIONS } from "../authoring/tombstone.js";
import type { FrameAssets } from "../schema/frameAssets.js";
import type { TreatmentSource } from "./treatments.js";

/** Scryfall's frame effect for a card printed with the tombstone. */
export const TOMBSTONE_EFFECT = "tombstone";

/**
 * The keywords a card printed in the old frame since 2019 has the tombstone
 * for. Each is one printed with it there: every such card with one of these
 * has it, but for two Secret Lair cards. Other cards that work from the
 * graveyard have it too, for rules no keyword names (Gravecrawler, Arclight
 * Phoenix); those only a printing with the tombstone tells.
 */
export const TOMBSTONE_KEYWORDS = [
  "Flashback",
  "Disturb",
  "Unearth",
  "Dredge",
  "Eternalize",
] as const;

/**
 * A line of rules that is one of `TOMBSTONE_KEYWORDS`: the keyword, then what
 * a keyword has after it. That is a cost in braces, a number, a dash before a
 * cost in words, its reminder text, or nothing. A sentence that only begins
 * with the word (Catalyst Stone's "Flashback costs you pay cost {2} less.")
 * is not one.
 *
 * The dash may be a hyphen typed with a space on each side, as a type line's
 * may. One typed with none is `HYPHEN_COST_LINE`'s.
 *
 * The keyword has its capital, as one that begins an ability does. One a card
 * gives to others has none ("has unearth {2}{B}"), and may begin a line of
 * rules that are read a wrapped line at a time.
 */
const KEYWORD_LINE = new RegExp(
  `^(?:${TOMBSTONE_KEYWORDS.join("|")})(?:[ \\t]*(?:[—–{(]|$)|[ \\t]+(?:\\d|-[ \\t]))`,
  "m",
);

/**
 * A line of rules that is one of `TOMBSTONE_KEYWORDS` with a hyphen typed
 * where print has the dash, and no space either side: "Flashback-Sacrifice a
 * land." The cost begins with a capital letter, which is what tells it from a
 * word of its own ("Dredge-heavy"), so this reads the case as it is typed.
 */
const HYPHEN_COST_LINE = new RegExp(
  `^(?:${TOMBSTONE_KEYWORDS.join("|")})-[A-Z]`,
  "m",
);

/**
 * Whether a card is drawn with the tombstone (`frameAssets.tombstoneIcon`): as
 * the `tombstone` setting says, and left to the card when it says "Automatic"
 * or nothing the setting offers. A card has it that Scryfall gives the
 * `tombstone` frame effect, or whose rules have a line that is one of
 * `TOMBSTONE_KEYWORDS`. The rules cover a card typed in by hand, and one
 * imported from a printing in a frame with no tombstone.
 *
 * The rules are the face's, but Scryfall's effect is the whole card's: it is
 * on a disturb card's back too, which prints no tombstone. So this says the
 * card has one, not the face, and a face that prints none ships no art for it
 * (see `resolveTombstoneIcon`).
 *
 * @param chosen - The `tombstone` setting
 */
export function hasTombstone(
  { frameEffects, oracleText }: TreatmentSource,
  chosen?: unknown,
): boolean {
  if (chosen === TOMBSTONE_OPTIONS.on) {
    return true;
  }
  if (chosen === TOMBSTONE_OPTIONS.off) {
    return false;
  }
  return (
    frameEffects?.includes(TOMBSTONE_EFFECT) === true ||
    KEYWORD_LINE.test(oracleText ?? "") ||
    HYPHEN_COST_LINE.test(oracleText ?? "")
  );
}

/**
 * The tombstone to draw on a face with `assets`, if the card has one
 * (`hasTombstone`) and the face has the art. A face that prints none, as the
 * back of a transform card, has none in its assets: that, and nothing here,
 * is what keeps it off. It takes the place of the face's transform icon.
 *
 * @param chosen - The `tombstone` setting
 */
export function resolveTombstoneIcon(
  assets: Pick<FrameAssets, "tombstoneIcon">,
  source: TreatmentSource,
  chosen?: unknown,
): string | undefined {
  return hasTombstone(source, chosen) ? assets.tombstoneIcon : undefined;
}

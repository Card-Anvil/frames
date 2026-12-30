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

/** A line of rules that begins with one of `TOMBSTONE_KEYWORDS`. */
const KEYWORD_LINE = new RegExp(
  `^(?:${TOMBSTONE_KEYWORDS.join("|")})(?![\\w-])`,
  "im",
);

/**
 * Whether a card is drawn with the tombstone (`frameAssets.tombstoneIcon`): as
 * the `tombstone` setting says, and left to the card when it says "Automatic"
 * or nothing the setting offers. A card has it that Scryfall gives the
 * `tombstone` frame effect, or whose rules begin a line with one of
 * `TOMBSTONE_KEYWORDS`. The rules cover a card typed in by hand, and one
 * imported from a printing in a frame with no tombstone. They are the rules of
 * the face being drawn, so the back of a disturb card has none.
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
    KEYWORD_LINE.test(oracleText ?? "")
  );
}

/**
 * The tombstone to draw on a face with `assets`, if the card has one
 * (`hasTombstone`) and the face has the art. It takes the place of the face's
 * transform icon.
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

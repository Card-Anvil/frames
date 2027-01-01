import { TOMBSTONE_OPTIONS } from "../authoring/tombstone.js";
import type { FrameAssets } from "../schema/frameAssets.js";
import type { TreatmentSource } from "./treatments.js";

/** Scryfall's frame effect for a card printed with the tombstone. */
export const TOMBSTONE_EFFECT = "tombstone";

/**
 * What rules call the card they are on: "this card" where it is not on the
 * battlefield, and by what it is where it is, or where older rules have it so
 * (Genesis's "if this creature is in your graveyard", and "Cast this spell
 * only from your graveyard" in aftermath's reminder text).
 */
const ITSELF =
  "this\\s+(?:card|spell|creature|artifact|enchantment|land|permanent|planeswalker)";

/**
 * A character inside one clause of one ability: none that ends a clause, and
 * no line break, which ends an ability. A caller with rules wrapped over
 * lines, as a rich card's are, joins each ability's lines first.
 */
const WITHIN_CLAUSE = "[^.,;:\\n]";

/**
 * Rules that work while the card is in its owner's graveyard, which is what a
 * tombstone is printed for: they speak of the card as in your graveyard, or
 * as cast, returned or exiled from it. Measured against every printing with a
 * tombstone, these find all but a joke card, and of the cards printed beside
 * them without one, three in 1,899.
 *
 * Reminder text is read as the rules are, and is all that tells a keyword
 * that works from the graveyard: flashback's says "You may cast this card
 * from your graveyard", and so in their own words do unearth's, dredge's,
 * disturb's, escape's and the rest. So no keyword is named here, and a
 * keyword with its reminder text taken off has nothing to be told by.
 *
 * The second form is "this card" with more between: "if this card is the
 * only creature card in your graveyard" (Nether Spirit), "Return this card
 * and target land card from your graveyard" (Sandman). "A graveyard" is left
 * out, as Pardic Firecat, which says it, is printed without a tombstone. A
 * card named after "named" is another copy, whatever the app has made of the
 * name ("cards named this card").
 *
 * What is between stays in one clause (`WITHIN_CLAUSE`): "Discard this card
 * and a land, then return a card from your graveyard" is of another card.
 *
 * The rules are read in English, as oracle text is. A card worded in another
 * language is told by Scryfall's frame effect, or by the setting.
 */
const WORKS_FROM_GRAVEYARD = new RegExp(
  `(?<!named\\s)\\b${ITSELF}\\s+(?:is\\s+in|(?:only\\s+)?from)\\s+your\\s+graveyard` +
    `|(?<!named\\s)\\bthis\\s+card\\s+(?:is\\s+${WITHIN_CLAUSE}*?\\s+in|and\\s+${WITHIN_CLAUSE}*?\\s+from)\\s+your\\s+graveyard`,
  "i",
);

/** An ability in quotes: one the card gives to others, as Kethis does. */
const QUOTED = /["“][^"”]*["”]/g;

/**
 * Whether `oracleText` has an ability that works from its owner's graveyard
 * (see `WORKS_FROM_GRAVEYARD`). The text names the card "this card": a caller
 * with rules that use the card's name puts that in its place first.
 */
export function worksFromGraveyard(oracleText: string): boolean {
  return WORKS_FROM_GRAVEYARD.test(oracleText.replace(QUOTED, ""));
}

/**
 * Whether a card is drawn with the tombstone (`frameAssets.tombstoneIcon`): as
 * the `tombstone` setting says, and left to the card when it says "Automatic"
 * or nothing the setting offers. A card has it that Scryfall gives the
 * `tombstone` frame effect, or whose rules work from the graveyard
 * (`worksFromGraveyard`). The rules cover a card typed in by hand, and one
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
    worksFromGraveyard(oracleText ?? "")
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

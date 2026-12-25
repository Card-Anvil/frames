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

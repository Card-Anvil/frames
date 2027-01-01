import { describe, expect, it } from "vitest";

import { TOMBSTONE_OPTIONS } from "../authoring/tombstone.js";
import {
  hasTombstone,
  resolveTombstoneIcon,
  worksFromGraveyard,
} from "./tombstone.js";

const looting =
  "Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)";
const unearth =
  "Unearth {2}{U} ({2}{U}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)";

describe("worksFromGraveyard", () => {
  // No keyword is named: each one's reminder text says what it does.
  it("reads a keyword's reminder text", () => {
    expect(worksFromGraveyard(looting)).toBe(true);
    expect(worksFromGraveyard(unearth)).toBe(true);
    expect(
      worksFromGraveyard(
        "Dredge 5 (If you would draw a card, you may mill five cards instead. If you do, return this card from your graveyard to your hand.)",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "Disturb {3}{U} (You may cast this card from your graveyard transformed for its disturb cost.)",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "Escape—{3}{B}{B}, Exile four other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "Aftermath (Cast this spell only from your graveyard. Then exile it.)",
      ),
    ).toBe(true);
  });

  // Gravecrawler, Anger, Dauntless Cathar and Genesis, printed with one.
  it("reads rules that no keyword names", () => {
    expect(
      worksFromGraveyard(
        "You may cast this card from your graveyard as long as you control a Zombie.",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "As long as this card is in your graveyard and you control a Mountain, creatures you control have haste.",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "{1}{W}, Exile this card from your graveyard: Create a 1/1 white Spirit creature token with flying.",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "At the beginning of your upkeep, if this creature is in your graveyard, you may pay {2}{G}.",
      ),
    ).toBe(true);
  });

  // Nether Spirit, and Sandman, Shifting Scoundrel.
  it("reads rules with more between the card and the graveyard", () => {
    expect(
      worksFromGraveyard(
        "At the beginning of your upkeep, if this card is the only creature card in your graveyard, you may return this card to the battlefield.",
      ),
    ).toBe(true);
    expect(
      worksFromGraveyard(
        "{3}{G}{G}: Return this card and target land card from your graveyard to the battlefield tapped.",
      ),
    ).toBe(true);
  });

  // A rich card's rules have a line to each line drawn.
  it("reads rules wrapped over lines", () => {
    expect(
      worksFromGraveyard(
        "Flashback {2}{R} (You may cast this card from your\ngraveyard for its flashback cost. Then exile it.)",
      ),
    ).toBe(true);
  });

  it("does not read on into the next ability or clause", () => {
    expect(
      worksFromGraveyard(
        "Discard this card and draw a card\nReturn target creature card from your graveyard to your hand.",
      ),
    ).toBe(false);
    expect(
      worksFromGraveyard(
        "Discard this card and a land, then return a card from your graveyard to your hand.",
      ),
    ).toBe(false);
    expect(
      worksFromGraveyard(
        "If this card is revealed; otherwise exile a card in your graveyard.",
      ),
    ).toBe(false);
  });

  it("is not for a keyword with no reminder text to read", () => {
    expect(worksFromGraveyard("Flashback {2}{R}")).toBe(false);
  });

  it("is not for rules about other cards in a graveyard", () => {
    // Treasure Cruise is cast with cards from the graveyard, not from it.
    expect(worksFromGraveyard("Delve\nDraw three cards.")).toBe(false);
    expect(
      worksFromGraveyard(
        "Return target creature card from your graveyard to your hand.",
      ),
    ).toBe(false);
    // Snapcaster Mage gives another card flashback.
    expect(
      worksFromGraveyard(
        "Flash\nWhen this creature enters, target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost. (You may cast that card from your graveyard for its flashback cost.)",
      ),
    ).toBe(false);
    // Kethis, the Hidden Hand gives others an ability, in quotes.
    expect(
      worksFromGraveyard(
        'Exile two legendary cards from your graveyard: Until end of turn, each legendary card in your graveyard gains "You may play this card from your graveyard."',
      ),
    ).toBe(false);
    // Other copies: Ancestral Anger counts them, and a card may fetch them.
    expect(
      worksFromGraveyard(
        "X is 1 plus the number of cards named this card in your graveyard.",
      ),
    ).toBe(false);
    expect(
      worksFromGraveyard(
        "Return a card named this card from your graveyard to your hand.",
      ),
    ).toBe(false);
  });

  it("is not for rules that use the card from somewhere else", () => {
    // Channel is from the hand.
    expect(
      worksFromGraveyard(
        "Channel — {2}{G}, Discard this card: Return target card from your graveyard to your hand.",
      ),
    ).toBe(false);
    // Dragon's Approach is on the stack.
    expect(
      worksFromGraveyard(
        "You may exile this spell and four cards named Dragon's Approach from your graveyard.",
      ),
    ).toBe(false);
    // Narcomoeba is on its way there.
    expect(
      worksFromGraveyard(
        "When this card is put into your graveyard from your library, you may put it onto the battlefield.",
      ),
    ).toBe(false);
    // Pardic Firecat says "a graveyard", and is printed without a tombstone.
    expect(
      worksFromGraveyard(
        "If this card is in a graveyard, effects from spells named Flame Burst count it as a card named Flame Burst.",
      ),
    ).toBe(false);
  });
});

describe("hasTombstone", () => {
  it("is on a card printed with one", () => {
    expect(hasTombstone({ frameEffects: ["legendary", "tombstone"] })).toBe(
      true,
    );
  });

  // Faithless Looting, imported from a printing in a newer frame, which has
  // no tombstone to name. So is a card typed in by hand.
  it("is on a card whose rules work from the graveyard", () => {
    expect(hasTombstone({ oracleText: looting })).toBe(true);
    expect(hasTombstone({ frameEffects: [], oracleText: unearth })).toBe(true);
  });

  it("is not on a card with neither", () => {
    expect(hasTombstone({})).toBe(false);
    expect(
      hasTombstone({
        frameEffects: [],
        oracleText: "Delve\nDraw three cards.",
      }),
    ).toBe(false);
  });

  it("is as the setting says, whatever the card does", () => {
    expect(hasTombstone({}, TOMBSTONE_OPTIONS.on)).toBe(true);
    expect(
      hasTombstone({ frameEffects: ["tombstone"] }, TOMBSTONE_OPTIONS.off),
    ).toBe(false);
    expect(hasTombstone({ oracleText: looting }, TOMBSTONE_OPTIONS.off)).toBe(
      false,
    );
  });

  it("is left to the card by Automatic, and by a setting that names nothing", () => {
    const card = { oracleText: unearth };
    expect(hasTombstone(card, TOMBSTONE_OPTIONS.automatic)).toBe(true);
    expect(hasTombstone(card, undefined)).toBe(true);
    expect(hasTombstone(card, "Sometimes")).toBe(true);
    expect(hasTombstone({}, TOMBSTONE_OPTIONS.automatic)).toBe(false);
  });
});

describe("resolveTombstoneIcon", () => {
  const assets = { tombstoneIcon: "/tombstone.png" };

  it("is the face's art on a card with a tombstone", () => {
    expect(resolveTombstoneIcon(assets, { oracleText: looting })).toBe(
      "/tombstone.png",
    );
  });

  it("is nothing on a card without one", () => {
    expect(resolveTombstoneIcon(assets, {})).toBeUndefined();
  });

  // The back of a transform card, which prints its arrow alone.
  it("is nothing on a face with no art for it", () => {
    expect(
      resolveTombstoneIcon({}, { frameEffects: ["tombstone"] }),
    ).toBeUndefined();
    expect(resolveTombstoneIcon({}, {}, TOMBSTONE_OPTIONS.on)).toBeUndefined();
  });
});

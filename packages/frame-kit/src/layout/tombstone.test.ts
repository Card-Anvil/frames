import { describe, expect, it } from "vitest";

import { TOMBSTONE_OPTIONS } from "../authoring/tombstone.js";
import { hasTombstone, resolveTombstoneIcon } from "./tombstone.js";

const looting =
  "Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)";

describe("hasTombstone", () => {
  it("is on a card printed with one", () => {
    expect(hasTombstone({ frameEffects: ["legendary", "tombstone"] })).toBe(
      true,
    );
  });

  // Faithless Looting, imported from a printing in a newer frame, which has
  // no tombstone to name. So is a card typed in by hand.
  it("is on a card whose rules begin a line with a keyword printed with one", () => {
    expect(hasTombstone({ oracleText: looting })).toBe(true);
    expect(hasTombstone({ oracleText: "Dredge 3" })).toBe(true);
    expect(hasTombstone({ oracleText: "Flying\nUnearth {2}{U}" })).toBe(true);
    expect(hasTombstone({ oracleText: "Flashback—Sacrifice a land." })).toBe(
      true,
    );
    // A dash typed as a hyphen, with a space on each side or with none.
    expect(
      hasTombstone({ oracleText: "Flashback - Sacrifice three creatures." }),
    ).toBe(true);
    expect(hasTombstone({ oracleText: "Flashback-Sacrifice a land." })).toBe(
      true,
    );
    expect(hasTombstone({ oracleText: "Flashback" })).toBe(true);
    expect(
      hasTombstone({ oracleText: "Eternalize {4}{W}{W} (Exile this card.)" }),
    ).toBe(true);
    expect(
      hasTombstone({ oracleText: "Flying\nDisturb {3}{U}\nWard {1}" }),
    ).toBe(true);
  });

  it("is not on a card with neither", () => {
    expect(hasTombstone({})).toBe(false);
    // Treasure Cruise is cast with cards from the graveyard, not from it.
    expect(
      hasTombstone({
        frameEffects: [],
        oracleText: "Delve\nDraw three cards.",
      }),
    ).toBe(false);
  });

  // Snapcaster Mage gives another card flashback, and has no tombstone.
  it("is not on a card that only names a keyword", () => {
    expect(
      hasTombstone({
        oracleText:
          "Flash\nWhen this creature enters, target instant or sorcery card in your graveyard gains flashback until end of turn.",
      }),
    ).toBe(false);
    expect(hasTombstone({ oracleText: "Dredger's Insight" })).toBe(false);
  });

  // Catalyst Stone's lines begin with the word, and are about other cards'.
  it("is not on a card whose rules begin a sentence with a keyword", () => {
    expect(
      hasTombstone({
        oracleText:
          "Flashback costs you pay cost {2} less.\nFlashback costs your opponents pay cost {2} more.",
      }),
    ).toBe(false);
    expect(hasTombstone({ oracleText: "Unearth abilities cost more." })).toBe(
      false,
    );
    // Sedris, the Traitor King gives the keyword, here on a wrapped line.
    expect(
      hasTombstone({
        oracleText: "Each creature card in your graveyard has\nunearth {2}{B}.",
      }),
    ).toBe(false);
    expect(hasTombstone({ oracleText: "Dredge-heavy decks beware." })).toBe(
      false,
    );
  });

  it("is as the setting says, whatever the card does", () => {
    expect(hasTombstone({}, TOMBSTONE_OPTIONS.on)).toBe(true);
    expect(
      hasTombstone({ frameEffects: ["tombstone"] }, TOMBSTONE_OPTIONS.off),
    ).toBe(false);
  });

  it("is left to the card by Automatic, and by a setting that names nothing", () => {
    const card = { oracleText: "Unearth {2}{U}" };
    expect(hasTombstone(card, TOMBSTONE_OPTIONS.automatic)).toBe(true);
    expect(hasTombstone(card, undefined)).toBe(true);
    expect(hasTombstone(card, "Sometimes")).toBe(true);
    expect(hasTombstone({}, TOMBSTONE_OPTIONS.automatic)).toBe(false);
  });
});

describe("resolveTombstoneIcon", () => {
  const assets = { tombstoneIcon: "/tombstone.png" };

  it("is the face's art on a card with a tombstone", () => {
    expect(resolveTombstoneIcon(assets, { oracleText: "Disturb {3}{U}" })).toBe(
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

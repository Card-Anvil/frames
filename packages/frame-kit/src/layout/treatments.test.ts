import { describe, expect, it } from "vitest";

import {
  basicLandMarkColor,
  isCompanionCard,
  isDraftCard,
  isMiracleCard,
  isSpreeCard,
} from "./treatments.js";

describe("isSpreeCard", () => {
  it("takes Scryfall's word for it", () => {
    expect(isSpreeCard({ frameEffects: ["spree"] })).toBe(true);
    expect(isSpreeCard({ frameEffects: ["miracle"] })).toBe(false);
  });

  it("takes the ability in the rules", () => {
    const oracleText =
      "Spree (Choose one or more additional costs.)\n+ {1} — Draw a card.";
    expect(isSpreeCard({ oracleText })).toBe(true);
    expect(isSpreeCard({ oracleText: "Go on a spree." })).toBe(false);
    expect(isSpreeCard({})).toBe(false);
  });
});

describe("isDraftCard", () => {
  it("takes Scryfall's word for it", () => {
    expect(isDraftCard({ frameEffects: ["draft"] })).toBe(true);
    expect(isDraftCard({ frameEffects: ["legendary"] })).toBe(false);
  });

  it.each([
    "Draft this card face up.\nFlying",
    "Reveal Cogwork Spy as you draft it. You may look at the next card drafted.",
    "Before you shuffle your deck to start the game, you may reveal this card.",
  ])("takes what is done in the draft: %s", (oracleText) => {
    expect(isDraftCard({ oracleText })).toBe(true);
  });

  it.each(["Draft a card from this card's spellbook.", "Flying", ""])(
    "takes nothing else: %s",
    (oracleText) => {
      expect(isDraftCard({ oracleText })).toBe(false);
    },
  );
});

describe("isMiracleCard", () => {
  it("takes Scryfall's frame effect", () => {
    expect(isMiracleCard({ frameEffects: ["miracle"] })).toBe(true);
    expect(isMiracleCard({ frameEffects: ["legendary"] })).toBe(false);
  });

  it("takes a miracle cost in the rules", () => {
    const oracleText =
      "Put all creatures on the bottom of their owners' libraries.\nMiracle {W} (You may cast this card for its miracle cost.)";
    expect(isMiracleCard({ oracleText })).toBe(true);
  });

  it("doesn't take rules that only mention one", () => {
    expect(isMiracleCard({ oracleText: "It was a miracle." })).toBe(false);
    expect(isMiracleCard({ oracleText: "Miracles happen." })).toBe(false);
    expect(isMiracleCard({})).toBe(false);
  });
});

describe("isCompanionCard", () => {
  it("takes Scryfall's frame effect", () => {
    expect(isCompanionCard({ frameEffects: ["legendary", "companion"] })).toBe(
      true,
    );
    expect(isCompanionCard({ frameEffects: ["legendary"] })).toBe(false);
  });

  it("takes a companion condition in the rules", () => {
    const oracleText =
      "Companion — Each permanent card in your starting deck has mana value 2 or less.\nLifelink";
    expect(isCompanionCard({ oracleText })).toBe(true);
  });

  it("doesn't take rules that only mention one", () => {
    const oracleText = "Reveal a companion from outside the game.";
    expect(isCompanionCard({ oracleText })).toBe(false);
    expect(isCompanionCard({})).toBe(false);
  });
});

describe("basicLandMarkColor", () => {
  it.each([
    ["Basic Land — Plains", "({T}: Add {W}.)", "w"],
    ["Basic Land — Island", "({T}: Add {U}.)", "u"],
    ["Basic Land — Swamp", "", "b"],
    ["Basic Land — Mountain", "({T}: Добавьте {R}.)", "r"],
    ["Basic Snow Land — Forest", "G", "g"],
    ["Basic Land", "{T}: Add {C}.", "c"],
    ["Basic Land — Forest", "({T}：{G}を加える。)", "g"],
    ["Basic Land - Forest", "", "g"],
    ["Basic Land – Forest", "", "g"],
    ["Basic Land — Cave", "({T}: Add {G}.)", "g"],
  ])("gives %s with %j its symbol", (typeLine, oracleText, color) => {
    expect(basicLandMarkColor({ typeLine, oracleText })).toBe(color);
  });

  it("gives none to a card that isn't a basic land", () => {
    const oracleText = "({T}: Add {G} or {W}.)";
    expect(
      basicLandMarkColor({ typeLine: "Land — Forest Plains", oracleText }),
    ).toBeUndefined();
    expect(
      basicLandMarkColor({ typeLine: "Land", oracleText: "{T}: Add {C}." }),
    ).toBeUndefined();
  });

  it("gives none to a basic land with text of its own", () => {
    const typeLine = "Basic Land — Forest";
    expect(
      basicLandMarkColor({ typeLine, oracleText: "{T}: Add {G}{G}." }),
    ).toBeUndefined();
    expect(
      basicLandMarkColor({ typeLine, flavorText: "Quiet, but for the owls." }),
    ).toBeUndefined();
  });

  it.each([
    "{T}: Add {G}. You gain 1 life.",
    "{T}, Pay 1 life: Add {G}.",
    "{T}: Add {G}, then scry 1.",
  ])("gives none to a basic land that also says %j", (oracleText) => {
    expect(
      basicLandMarkColor({ typeLine: "Basic Land — Forest", oracleText }),
    ).toBeUndefined();
  });

  it("gives none to a basic land whose color it can't tell", () => {
    expect(
      basicLandMarkColor({ typeLine: "Basic Land — Cave" }),
    ).toBeUndefined();
  });

  it("gives none to a basic land of two types", () => {
    expect(
      basicLandMarkColor({ typeLine: "Basic Land — Forest Plains" }),
    ).toBeUndefined();
  });
});

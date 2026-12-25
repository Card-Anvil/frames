import { describe, expect, it } from "vitest";

import { isCompanionCard, isMiracleCard } from "./treatments.js";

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

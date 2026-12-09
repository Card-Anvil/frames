import { describe, expect, it } from "vitest";

import { ManaSymbolStyleSchema } from "./frame.js";

const font = {
  family: "Pixel Mana",
  symbols: {
    "{W}": [
      { text: "o", color: "#f4ecbe" },
      { text: "w", color: "#16140c" },
    ],
  },
};

describe("manaSymbols.font", () => {
  it("takes layers per symbol, beside the style's own colors", () => {
    expect(
      ManaSymbolStyleSchema.parse({ colors: { W: "#ffffff" }, font }),
    ).toEqual({ colors: { W: "#ffffff" }, font });
  });

  it("refuses a key that is not a symbol as written", () => {
    expect(
      ManaSymbolStyleSchema.safeParse({
        font: { ...font, symbols: { W: font.symbols["{W}"] } },
      }).success,
    ).toBe(false);
  });

  it("refuses a symbol with no layers, or a layer with no text", () => {
    expect(
      ManaSymbolStyleSchema.safeParse({
        font: { ...font, symbols: { "{W}": [] } },
      }).success,
    ).toBe(false);
    expect(
      ManaSymbolStyleSchema.safeParse({
        font: { ...font, symbols: { "{W}": [{ text: "", color: "#000000" }] } },
      }).success,
    ).toBe(false);
  });

  it("refuses a color that is not hex", () => {
    expect(
      ManaSymbolStyleSchema.safeParse({
        font: { ...font, symbols: { "{W}": [{ text: "o", color: "white" }] } },
      }).success,
    ).toBe(false);
  });
});

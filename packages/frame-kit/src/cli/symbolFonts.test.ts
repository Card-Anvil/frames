import { describe, expect, it } from "vitest";

import { type SymbolFontFrame, unshippedSymbolFonts } from "./symbolFonts.js";

const coins = {
  font: {
    family: "Pixel Mana",
    symbols: { "{W}": [{ text: "o", color: "#f4ecbe" }] },
  },
};

/** A frame with `manaSymbols` in its normal layout and a `short` variant. */
function frame(
  fonts: { family: string }[],
  shortSymbols: typeof coins = coins,
): SymbolFontFrame {
  return {
    fonts: fonts.map(({ family }) => ({ family, src: "/mana.ttf" })),
    config: {
      layouts: { normal: { manaSymbols: coins } },
      alternateLayouts: { short: { normal: { manaSymbols: shortSymbols } } },
    },
  };
}

describe("unshippedSymbolFonts", () => {
  it("passes a symbol font the frame ships", () => {
    expect(unshippedSymbolFonts(frame([{ family: "Pixel Mana" }]))).toEqual([]);
  });

  it("names every layout whose symbol font the frame does not ship", () => {
    expect(
      unshippedSymbolFonts(
        frame([{ family: "Pixel Mana" }], {
          font: { ...coins.font, family: "Pixel Mana Typo" },
        }),
      ),
    ).toEqual([
      {
        path: "config.alternateLayouts.short.normal.manaSymbols.font.family",
        family: "Pixel Mana Typo",
      },
    ]);
    expect(unshippedSymbolFonts(frame([])).map(({ path }) => path)).toEqual([
      "config.layouts.normal.manaSymbols.font.family",
      "config.alternateLayouts.short.normal.manaSymbols.font.family",
    ]);
  });

  it("looks in the config of a variant that has one", () => {
    const { config } = frame([]);
    const variants = { oversized: { config }, short: {} };
    const plain = { config: { layouts: { normal: {} } }, variants };
    expect(unshippedSymbolFonts(plain).map(({ path }) => path)).toEqual([
      "variants.oversized.config.layouts.normal.manaSymbols.font.family",
      "variants.oversized.config.alternateLayouts.short.normal.manaSymbols.font.family",
    ]);
  });
});

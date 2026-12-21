import { describe, expect, it } from "vitest";

import { type FrameFace, faceStandIns } from "./faces.js";

const face = (overrides: Partial<FrameFace> = {}): FrameFace => ({
  family: "Pixel",
  src: "/pixel.otf",
  ...overrides,
});

describe("faceStandIns", () => {
  it("draws a font with one face as itself, bold and italic too", () => {
    expect(faceStandIns([face()])).toEqual([
      face(),
      face({ style: "italic" }),
      face({ weight: "bold" }),
      face({ style: "italic", weight: "bold" }),
    ]);
  });

  it("keeps a font's own bold and italic faces", () => {
    const fonts = [
      face(),
      face({ src: "/bold.otf", weight: "bold" }),
      face({ src: "/italic.otf", style: "italic" }),
      face({ src: "/bold-italic.otf", style: "italic", weight: "bold" }),
    ];
    expect(faceStandIns(fonts)).toEqual(fonts);
  });

  it("stands its own italic in for a bold italic it lacks", () => {
    const fonts = [
      face(),
      face({ src: "/bold.otf", weight: "bold" }),
      face({ src: "/italic.otf", style: "italic" }),
    ];
    expect(faceStandIns(fonts)).toEqual([
      ...fonts,
      face({ src: "/italic.otf", style: "italic", weight: "bold" }),
    ]);
  });

  it("leaves a family that asks for the slant to the browser's italic", () => {
    const slant = face({ italicFallback: "slant" });
    const coins = face({ family: "Coins", src: "/coins.ttf" });
    expect(faceStandIns([slant, coins])).toEqual([
      slant,
      coins,
      face({ family: "Coins", src: "/coins.ttf", style: "italic" }),
      face({ italicFallback: "slant", weight: "bold" }),
      face({ family: "Coins", src: "/coins.ttf", weight: "bold" }),
      face({
        family: "Coins",
        src: "/coins.ttf",
        style: "italic",
        weight: "bold",
      }),
    ]);
  });

  it("gives each family its own", () => {
    const fonts = [
      face({ family: "Pixel", style: "italic" }),
      face({ family: "Coins", src: "/coins.ttf", weight: "bold" }),
    ];
    expect(faceStandIns(fonts)).toEqual([
      ...fonts,
      face({
        family: "Coins",
        src: "/coins.ttf",
        style: "italic",
        weight: "bold",
      }),
      face({ family: "Pixel", style: "italic", weight: "bold" }),
    ]);
  });
});

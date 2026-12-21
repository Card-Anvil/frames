import { describe, expect, it } from "vitest";

import { type FrameFace, faceStandIns } from "./faces.js";

const face = (overrides: Partial<FrameFace> = {}): FrameFace => ({
  family: "Pixel",
  src: "/pixel.otf",
  ...overrides,
});

describe("faceStandIns", () => {
  it("draws a font with one face as itself in bold, leaving italic to the browser", () => {
    expect(faceStandIns([face()])).toEqual([face(), face({ weight: "bold" })]);
  });

  it("draws a font that asks to stay upright as itself, bold and italic too", () => {
    const upright = face({ italicFallback: "upright" });
    expect(faceStandIns([upright])).toEqual([
      upright,
      face({ italicFallback: "upright", style: "italic" }),
      face({ italicFallback: "upright", weight: "bold" }),
      face({ italicFallback: "upright", style: "italic", weight: "bold" }),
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

  it("keeps a family upright when any one of its entries asks", () => {
    const fonts = [
      face(),
      face({ src: "/bold.otf", weight: "bold", italicFallback: "upright" }),
    ];
    expect(faceStandIns(fonts)).toEqual([
      ...fonts,
      face({ style: "italic" }),
      face({
        src: "/bold.otf",
        weight: "bold",
        italicFallback: "upright",
        style: "italic",
      }),
    ]);
  });

  it("gives each family its own", () => {
    const fonts = [
      face({ family: "Pixel", style: "italic" }),
      face({
        family: "Coins",
        src: "/coins.ttf",
        weight: "bold",
        italicFallback: "upright",
      }),
    ];
    expect(faceStandIns(fonts)).toEqual([
      ...fonts,
      face({
        family: "Coins",
        src: "/coins.ttf",
        weight: "bold",
        italicFallback: "upright",
        style: "italic",
      }),
      face({ family: "Pixel", style: "italic", weight: "bold" }),
    ]);
  });
});

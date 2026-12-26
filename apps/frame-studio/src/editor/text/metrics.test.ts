import { describe, expect, it } from "vitest";

import {
  PREVIEWABLE,
  PT_TO_PX,
  asDrawnIn,
  boxFont,
  isPreviewable,
  ptToPx,
  pxToPt,
  stretchOf,
} from "./metrics.js";

describe("pt to px", () => {
  // The contract states font sizes in points; Konva draws in pixels. If this
  // ever stops matching Card Anvil's `konva/measure.ts`, every previewed box
  // is drawn at the wrong size and nothing else would say so.
  it("matches the renderer's conversion", () => {
    expect(PT_TO_PX).toBe(96 / 72);
    expect(ptToPx(72)).toBe(96);
    expect(ptToPx(120)).toBe(160);
  });

  it("round-trips", () => {
    expect(pxToPt(ptToPx(82))).toBeCloseTo(82);
  });
});

describe("previewable boxes", () => {
  // Everything here must be a single line in the real renderer: no wrapping,
  // no symbols, no auto-shrink. `pt` qualifies because it renders as one
  // "power/toughness" string, and a battle's `defense` and a
  // vanguard's modifiers are each one number.
  it("covers exactly the boxes buildOutlinedText draws", () => {
    expect([...PREVIEWABLE]).toEqual([
      "title",
      "type",
      "nicknameTitle",
      "pt",
      "defense",
      "handModifier",
      "lifeModifier",
    ]);
  });

  // `keyword` looks single-line but wraps, with its own overlap handling
  // around the PT box — previewing it as one line would overstate fidelity.
  it("excludes the boxes the renderer wraps or lays out itself", () => {
    for (const key of [
      "rules",
      "abilities",
      "keyword",
      "fuse",
      "mana",
      "collectorInfo",
    ]) {
      expect(isPreviewable(key)).toBe(false);
    }
  });

  it("narrows a matching key", () => {
    expect(isPreviewable("title")).toBe(true);
    expect(isPreviewable("nope")).toBe(false);
  });
});

describe("stretchOf", () => {
  const box = { width: 1000, stretch: 1.4 };

  it("gives up a line's stretch where there is no room for it", () => {
    expect(stretchOf("title", box, 500)).toBe(1.4);
    expect(stretchOf("title", box, 800)).toBe(1.25);
    expect(stretchOf("type", box, 1200)).toBe(1);
  });

  it("stretches only names and type lines", () => {
    expect(stretchOf("pt", box, 500)).toBe(1);
    expect(stretchOf("title", { width: 1000 }, 500)).toBe(1);
  });
});

describe("boxFont", () => {
  // Card Anvil draws every single-line box in its own `fontFamily` when it
  // names one (`drawCardToStage`), not only the title.
  it("takes each box's own font", () => {
    for (const key of PREVIEWABLE) {
      expect(boxFont(key, { fontFamily: "Pixel" }).family).toBe("Pixel");
    }
  });

  it("falls back to the renderer's font for the box", () => {
    expect(boxFont("title", {})).toEqual({
      family: "Beleren",
      fontStyle: "bold",
      align: "left",
      letterSpacing: 0,
    });
    expect(boxFont("pt", {}).family).toBe("Beleren Small Caps");
    expect(boxFont("nicknameTitle", {})).toMatchObject({
      family: "Plantin MT Pro",
      fontStyle: "italic",
      align: "center",
    });
  });

  it("takes the box's alignment and letter spacing", () => {
    expect(
      boxFont("type", { textAlign: "center", letterSpacing: 7 }),
    ).toMatchObject({ align: "center", letterSpacing: 7 });
  });
});

describe("a box with its own weight or capitals", () => {
  it("swaps the weight and keeps a nickname's slant", () => {
    expect(boxFont("type", {}).fontStyle).toBe("bold");
    expect(boxFont("type", { fontWeight: "normal" }).fontStyle).toBe("normal");
    expect(boxFont("nicknameTitle", { fontWeight: "bold" }).fontStyle).toBe(
      "italic bold",
    );
    expect(boxFont("nicknameTitle", { fontWeight: "normal" }).fontStyle).toBe(
      "italic",
    );
  });

  it("draws capitals only when asked", () => {
    expect(asDrawnIn({}, "Time Lord")).toBe("Time Lord");
    expect(asDrawnIn({ uppercase: true }, "Time Lord")).toBe("TIME LORD");
  });
});

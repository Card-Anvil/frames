import { describe, expect, it } from "vitest";

import { BorderStateSchema, FrameSchema, omit } from "@cardanvil/frame-kit";
import {
  type CardShape,
  colorToken,
  familyFor,
  frameDetailsFor,
  pinlineColors,
  resolveBaseFrame,
  resolveBoxOverrides,
  sectionColorsFor,
  selectFrameLayers,
} from "@cardanvil/frame-kit/layout";

import { defaultCollectorInfoBounds, retroFrame } from "./index";

/** The frame a card is drawn on: one color, or two for a halved one. */
function frameFor(shape: CardShape, settings: Record<string, string>): string {
  const { frameAssets, masks, sectionColors } =
    retroFrame.config.layouts.normal;
  const details = frameDetailsFor(shape);
  const { baseFrame, overlays } = selectFrameLayers(details, {
    family: familyFor(shape, false),
    hasPinlineMask: masks?.pinlines !== undefined,
    sectionColors: sectionColorsFor(
      details,
      sectionColors,
      {
        border: "default",
        settings,
        frameColor: colorToken(details.background),
        pinlines: pinlineColors(details.pinlines),
        hybrid: details.isHybrid,
      },
      shape,
    ),
  });
  const base = resolveBaseFrame(frameAssets, baseFrame);
  // A stand-in base drops the overlays made for the one that is missing.
  const right = base?.usedFallback
    ? undefined
    : overlays?.find((overlay) => overlay.mask === "rightHalf");
  return `${base?.ref.color ?? ""}${right?.frame.color ?? ""}`;
}

describe("Retro frame", () => {
  it("validates against FrameSchema", () => {
    const result = FrameSchema.safeParse(retroFrame);
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("declares at least one layout", () => {
    expect(Object.keys(retroFrame.config.layouts).length).toBeGreaterThan(0);
  });

  it.each<[string, CardShape, string, string, string]>([
    ["one color", { colors: ["r"] }, "r", "r", "r"],
    ["colorless", { isColorless: true }, "c", "c", "c"],
    ["two colors", { colors: ["w", "u"] }, "m", "wu", "m"],
    ["a hybrid", { colors: ["w", "u"], isHybrid: true }, "wu", "wu", "m"],
    ["an artifact", { colors: ["w", "u"], isArtifact: true }, "wu", "wu", "m"],
    ["a vehicle", { colors: ["w", "u"], isVehicle: true }, "m", "wu", "m"],
    ["a devoid card", { colors: ["w", "u"], isDevoid: true }, "m", "wu", "m"],
    ["a land", { colors: ["w", "u"], isLand: true }, "m", "wu", "m"],
    ["three colors", { colors: ["w", "u", "b"] }, "m", "m", "m"],
  ])(
    "frames %s as the Multicolor Frame setting says",
    (_, shape, byDefault, split, gold) => {
      expect(frameFor(shape, { multicolorFrame: "Default" })).toBe(byDefault);
      expect(frameFor(shape, { multicolorFrame: "Split Frame" })).toBe(split);
      expect(frameFor(shape, { multicolorFrame: "Gold Frame" })).toBe(gold);
      // As a card saved before the setting.
      expect(frameFor(shape, {})).toBe(byDefault);
    },
  );

  // The collector line sits on the frame body, not the border ring, so it
  // keeps its own white-with-shadow look whatever the border settings do.
  it("never restyles collector info for the border", () => {
    const { boxes } = retroFrame.config.layouts.normal;
    const authored = omit(defaultCollectorInfoBounds, ["overrides"]);
    for (const border of BorderStateSchema.options) {
      const { collectorInfo } = resolveBoxOverrides(boxes, {
        border,
        settings: {},
      });
      expect(collectorInfo, border).toEqual(authored);
    }
  });
});

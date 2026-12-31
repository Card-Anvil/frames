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
  resolveTombstoneIcon,
  resolveTransformIcon,
  sectionColorsFor,
  selectFrameLayers,
} from "@cardanvil/frame-kit/layout";

import { regularLayoutConfig } from "./regular/config";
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

  // Innistrad Remastered's: one frame on both faces, the arrow up beside the
  // front's name and down where the back's mana cost would be.
  it("draws a transform card's arrow on each face", () => {
    const { frameAssets, backFrameAssets, boxes, backBoxes } =
      retroFrame.config.layouts.transform;
    const front = resolveTransformIcon(frameAssets, ["sunmoondfc"]);
    const back = resolveTransformIcon(backFrameAssets ?? {}, undefined);
    expect(front).toBeDefined();
    expect(back).toBeDefined();
    expect(back).not.toBe(front);
    expect(backFrameAssets?.base).toBe(frameAssets.base);
    // The back's name stops short of its arrow, with no cost to stop it, and
    // so does a cost given to a back made by hand.
    expect(backBoxes?.title.width).toBeLessThan(boxes.title.width);
    const arrowLeft = 2820;
    for (const box of [backBoxes?.title, backBoxes?.mana]) {
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(arrowLeft);
    }
  });

  // A modal back has a mana cost where a transform back has its arrow, so its
  // icon is on the left too: both arrows, as a newer frame's has two triangles.
  it("keeps a modal card's back arrows clear of its mana cost", () => {
    const { transform, modal_dfc: modal } = retroFrame.config.layouts;
    expect(modal.frameAssets.dfcIconSet).toEqual(
      transform.frameAssets.dfcIconSet,
    );
    const backArrows = modal.backFrameAssets?.dfcIconSet?.convertdfc;
    expect(backArrows).toBeDefined();
    expect(backArrows).not.toBe(modal.frameAssets.dfcIconSet?.convertdfc);
    expect(backArrows).not.toBe(
      transform.backFrameAssets?.dfcIconSet?.convertdfc,
    );
    expect(modal.backBoxes?.title).toEqual(modal.boxes.title);
    // The back is cast in its own right, so it has a tombstone of its own,
    // with both arrows in the picture. A transform card's back has none.
    const backTombstone = modal.backFrameAssets?.tombstoneIcon;
    expect(backTombstone).toBeDefined();
    expect(backTombstone).not.toBe(modal.frameAssets.tombstoneIcon);
    expect(transform.backFrameAssets?.tombstoneIcon).toBeUndefined();
  });

  // No card prints one in this frame, so the plate that names the other face
  // is the modal layout's own setting, and off until it is asked for.
  it("names a modal card's other face under its rules when asked to", () => {
    const modal = retroFrame.config.layouts.modal_dfc;
    expect(modal.frameAssets.flipside).toBeUndefined();
    expect(modal.boxes.flipsideType).toBeUndefined();
    expect(modal.boxes.rules).toEqual(
      retroFrame.config.layouts.normal.boxes.rules,
    );
    expect(modal.templateSettings?.showOtherFaceBadge).toMatchObject({
      type: "boolean",
      defaultValue: false,
    });

    const badged =
      retroFrame.config.alternateLayouts.showOtherFaceBadge.modal_dfc;
    const { boxes, backBoxes, frameAssets, backFrameAssets } = badged;
    const front = Object.values(frameAssets.flipside ?? {});
    const back = Object.values(backFrameAssets?.flipside ?? {});
    // One plate whatever the other face's color, with that face's arrow.
    expect(new Set(front).size).toBe(1);
    expect(new Set(back).size).toBe(1);
    expect(front).toHaveLength(9);
    expect(back[0]).not.toBe(front[0]);
    // The rules end above the plate, on both faces.
    const rules = boxes.rules ?? { y: 0, height: 0 };
    expect(rules.y + rules.height).toBeLessThan(boxes.flipsideType?.y ?? 0);
    expect(rules.height).toBeLessThan(modal.boxes.rules?.height ?? 0);
    expect(backBoxes?.rules).toEqual(boxes.rules);
    expect(backBoxes?.flipsideType).toEqual(boxes.flipsideType);
    // The arrows are the plain layout's.
    expect(frameAssets.dfcIconSet).toEqual(modal.frameAssets.dfcIconSet);
    expect(backFrameAssets?.dfcIconSet).toEqual(
      modal.backFrameAssets?.dfcIconSet,
    );
  });

  // A frame that derives from Retro spreads `regularLayoutConfig` over art of
  // its own, and has no `tombstone` setting to leave Retro's tombstone out.
  it("keeps the tombstone out of the layout other frames derive from", () => {
    expect(regularLayoutConfig.frameAssets.tombstoneIcon).toBeUndefined();
    expect(
      retroFrame.config.layouts.normal.frameAssets.tombstoneIcon,
    ).toBeDefined();
  });

  it("draws the tombstone on a card that works from the graveyard", () => {
    const { normal, transform } = retroFrame.config.layouts;
    const flashback = {
      oracleText:
        "Flashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
    };
    expect(resolveTombstoneIcon(normal.frameAssets, flashback)).toBe(
      normal.frameAssets.tombstoneIcon,
    );
    expect(resolveTombstoneIcon(normal.frameAssets, {})).toBeUndefined();
    expect(
      resolveTombstoneIcon(normal.frameAssets, flashback, "Off"),
    ).toBeUndefined();
    // A disturb card's front has its arrow and tombstone in one picture, and
    // its back the arrow alone.
    const disturb = { frameEffects: ["tombstone"] };
    const stacked = resolveTombstoneIcon(transform.frameAssets, disturb);
    expect(stacked).toBeDefined();
    expect(stacked).not.toBe(normal.frameAssets.tombstoneIcon);
    expect(
      resolveTombstoneIcon(transform.backFrameAssets ?? {}, disturb),
    ).toBeUndefined();
    expect(retroFrame.templateSettings.tombstone.options).toEqual([
      "Automatic",
      "On",
      "Off",
    ]);
  });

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

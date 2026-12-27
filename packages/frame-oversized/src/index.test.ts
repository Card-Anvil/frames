import { describe, expect, it } from "vitest";

import { FrameMetaSchema, FrameSchema } from "@cardanvil/frame-kit";
import { m15Frame } from "@cardanvil/frame-m15";

import frameMeta from "../frame.meta.json";
import * as exported from "./index";
import { oversizedFrame } from "./index";

describe("Oversized frame", () => {
  it("validates against FrameSchema", () => {
    const result = FrameSchema.safeParse(oversizedFrame);
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("draws every layout M15 does, with those in frames of their own where its own card is", () => {
    const { planar, scheme, vanguard, dungeon, helper, ...rest } =
      oversizedFrame.config.layouts;
    const {
      planar: ordinary,
      scheme: ordinaryScheme,
      vanguard: ordinaryVanguard,
      dungeon: ordinaryDungeon,
      helper: ordinaryHelper,
      ...m15
    } = m15Frame.config.layouts;
    expect(rest).toEqual(m15);
    expect(planar.boxes.rotation).toBe(90);
    // Moved, but the same size: only where the card is on the sheet differs.
    expect(planar.boxes.title).toEqual({
      ...ordinary.boxes.title,
      x: ordinary.boxes.title.x - 29,
    });
    expect(scheme.boxes.title).toEqual({
      ...ordinaryScheme.boxes.title,
      y: ordinaryScheme.boxes.title.y + 29,
    });
    expect(vanguard.boxes.flavor).toEqual({
      ...ordinaryVanguard.boxes.flavor,
      y: (ordinaryVanguard.boxes.flavor?.y ?? 0) + 29,
    });
    expect(vanguard.tintedImages?.[0]?.y).toBe(
      (ordinaryVanguard.tintedImages?.[0]?.y ?? 0) + 29,
    );
    for (const [moved, from] of [
      [dungeon.dungeonConfig?.map, ordinaryDungeon.dungeonConfig?.map],
      [dungeon.dungeonConfig?.plate, ordinaryDungeon.dungeonConfig?.plate],
      [dungeon.boxes.title, ordinaryDungeon.boxes.title],
      [helper.boxes.rules, ordinaryHelper.boxes.rules],
      [helper.boxes.collectorInfo, ordinaryHelper.boxes.collectorInfo],
    ]) {
      expect(moved).toEqual({ ...from, y: (from?.y ?? 0) + 29 });
    }
  });

  it("draws every helper card in its own frame", () => {
    const styles = Object.values(oversizedFrame.config.alternateLayouts);
    expect(styles.filter((layouts) => "helper" in layouts)).toEqual([]);
  });

  // The setting's key is what the app looks the alternate up by.
  it("has a setting that names the Universes Beyond planes", () => {
    const { layouts, alternateLayouts } = oversizedFrame.config;
    const [key, setting] = Object.entries(
      layouts.planar.templateSettings ?? {},
    )[0] ?? ["", undefined];
    expect(setting?.defaultValue).toBe(false);
    const universesBeyond = Object.entries(alternateLayouts).find(
      ([name]) => name === key,
    )?.[1];
    expect(universesBeyond).toHaveProperty("planar");
  });

  // Each option but the first is the name the app looks its layout up by.
  it("has a scheme for each style the setting offers", () => {
    const { layouts, alternateLayouts } = oversizedFrame.config;
    const style = layouts.scheme.templateSettings?.schemeStyle;
    if (style?.type !== "select") {
      throw new Error("a scheme has no style to pick");
    }
    expect(style.defaultValue).toBe(style.options[0]);
    const named = new Map<string, object>(Object.entries(alternateLayouts));
    for (const option of style.options.slice(1)) {
      expect(named.get(option)).toHaveProperty("scheme");
    }
    // Changing the style leaves the art where it is.
    for (const alternate of [
      alternateLayouts["Nicol Bolas"],
      alternateLayouts.Duskmourn,
    ]) {
      expect(alternate.scheme.boxes.art).toEqual(layouts.scheme.boxes.art);
    }
  });

  it("has a vanguard for each style and a jewel for each color offered", () => {
    const { layouts, alternateLayouts } = oversizedFrame.config;
    const { vanguardStyle, gemColor } = layouts.vanguard.templateSettings ?? {};
    if (vanguardStyle?.type !== "select" || gemColor?.type !== "select") {
      throw new Error("a vanguard has no style or jewel to pick");
    }
    const named = new Map<string, object>(Object.entries(alternateLayouts));
    for (const option of vanguardStyle.options.slice(1)) {
      expect(named.get(option)).toHaveProperty("vanguard");
    }
    // The first is in the frame's own art.
    expect(
      layouts.vanguard.tintedImages?.map(
        ({ when }) => when?.settings?.gemColor,
      ),
    ).toEqual(gemColor.options.slice(1));
  });

  // Every box is measured on the sheet lying on its side.
  it("keeps a plane's boxes on the turned sheet", () => {
    const { layouts, alternateLayouts } = oversizedFrame.config;
    for (const { boxes } of [
      layouts.planar,
      alternateLayouts.useUniversesBeyondPlanes.planar,
    ]) {
      expect(boxes.collectorInfo?.turned).toBe(true);
      for (const box of [
        boxes.art,
        boxes.title,
        boxes.type,
        boxes.setSymbol,
        boxes.abilities,
        boxes.collectorInfo,
      ]) {
        expect(box).toBeDefined();
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(4440);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(3264);
      }
    }
  });

  it("is an 88 by 126 mm card, with the bleed a printer needs around it", () => {
    const { widthMm, heightMm, dpi, bleedTopMm } =
      oversizedFrame.config.printSize;
    expect([widthMm, heightMm]).toEqual([88, 126]);
    // M15's canvas, which this frame has no size of its own in place of.
    const sheet = { width: (3264 / dpi) * 25.4, height: (4440 / dpi) * 25.4 };
    const bleedMm = 0.12 * 25.4;
    expect((sheet.width - widthMm) / 2).toBeGreaterThan(bleedMm);
    expect(bleedTopMm).toBeGreaterThan(bleedMm);
    expect(sheet.height - heightMm - bleedTopMm).toBeGreaterThan(bleedMm);
  });

  it("leaves out the setting for full melded cards, which it always draws", () => {
    expect(oversizedFrame.templateSettings).not.toHaveProperty(
      "useFullMeldBack",
    );
    expect(m15Frame.templateSettings).toHaveProperty("useFullMeldBack");
  });
});

describe("frame.meta.json", () => {
  it("is a valid descriptor, for an export of this package", () => {
    const meta = FrameMetaSchema.parse(frameMeta);
    expect(exported).toHaveProperty(meta.export);
  });
});

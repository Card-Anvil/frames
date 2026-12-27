import { describe, expect, it } from "vitest";

import { borderlessPlaneswalkerLayoutConfig } from "@cardanvil/frame-borderless/extend";
import {
  FrameMetaSchema,
  FrameSchema,
  type LayoutConfig,
} from "@cardanvil/frame-kit";
import { resolveBoxOverrides } from "@cardanvil/frame-kit/layout";
import { m15Frame } from "@cardanvil/frame-m15";

import frameMeta from "../frame.meta.json";
import * as exported from "./index";
import { extendedFrame } from "./index";

describe("Extended Art frame", () => {
  // The schemas are the contract every frame — built-in or third-party — is
  // held to. Typing a config as `Frame` is not enough: excess keys on a
  // namespace object, for one, type-check but are not valid frame data.
  it("validates against FrameSchema", () => {
    const result = FrameSchema.safeParse(extendedFrame);
    // Assert on issues first: a bare success check reports only `false` and
    // hides which field drifted.
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("declares at least one layout", () => {
    expect(Object.keys(extendedFrame.config.layouts).length).toBeGreaterThan(0);
  });

  // Inherited, not copied: the layout spreads `regularLayoutConfig.masks`, and
  // the toggle rides along in M15's `defaultSettings`. Both halves have to be
  // present or the control renders and does nothing — so assert them together.
  it("inherits both border masks and the toggle that selects them", () => {
    const masks = FrameSchema.parse(extendedFrame).config.layouts.normal?.masks;
    expect(masks?.border).toBeDefined();
    expect(masks?.borderFull).toBeDefined();
    expect(masks?.borderFull).not.toBe(masks?.border);
    expect(extendedFrame.templateSettings.useFullBorder.defaultValue).toBe(
      false,
    );
  });

  // The collector rule rides along with M15's bounds, and has to: it is
  // written for the partial `border` mask this layout inherits.
  it("adapts collector text only once the whole ring is colored", () => {
    const { boxes } = extendedFrame.config.layouts.normal;
    const color = (useFullBorder: boolean) =>
      resolveBoxOverrides(boxes, {
        border: "light",
        settings: { useFullBorder },
      }).collectorInfo?.color;
    expect(color(false)).toBe("white");
    expect(color(true)).toBe("black");
  });

  // Most of them come along with M15's masks. A face that can color its border
  // and has none would keep it.
  it("can cut the border off every face that has one", () => {
    const missing: string[] = [];
    const check = (value: unknown, path: string) => {
      if (!value || typeof value !== "object") {
        return;
      }
      const names = Object.keys(value);
      if (
        /masks$/i.test(path) &&
        names.includes("border") &&
        !names.includes("noBorder")
      ) {
        missing.push(path);
      }
      for (const [key, child] of Object.entries(value)) {
        check(child, `${path}.${key}`);
      }
    };
    check(extendedFrame.config.layouts, "layouts");
    check(extendedFrame.config.alternateLayouts, "alternateLayouts");
    expect(missing).toEqual([]);
    expect(extendedFrame.templateSettings.useNoBorder.defaultValue).toBe(false);
  });

  // Printed in Extended Art too, cut as its other cards are.
  it("draws snow cards in M15's snow frames", () => {
    const { frameAssets } = extendedFrame.config.layouts.normal;
    const m15 = m15Frame.config.layouts.normal.frameAssets;
    expect(m15.snow).toBeDefined();
    expect(frameAssets.snow).toBe(m15.snow);
    expect(frameAssets.snowLand).toBe(m15.snowLand);
    expect(extendedFrame.templateSettings.useSnowFrame.defaultValue).toBe(true);
  });

  // Miracle cards are printed in Extended Art too, their rays cut with the
  // frame beside the art.
  it("lays M15's miracle art over its frame", () => {
    const { frameAssets } = extendedFrame.config.layouts.normal;
    expect(frameAssets.miracle).toBeDefined();
    expect(frameAssets.miracle).toBe(
      m15Frame.config.layouts.normal.frameAssets.miracle,
    );
    expect(extendedFrame.templateSettings.useMiracleFrame.defaultValue).toBe(
      true,
    );
  });

  // The type bar is dark on every Extended Art card, a snow card's back too.
  it("draws double-faced snow cards in M15's, the type still in white", () => {
    const { transform, modal_dfc } = extendedFrame.config.layouts;
    const m15 = m15Frame.config.layouts;
    expect(transform.frameAssets.snow).toBe(m15.transform.frameAssets.snow);
    expect(transform.backFrameAssets?.snow).toBe(
      m15.transform.backFrameAssets?.snow,
    );
    expect(modal_dfc.backFrameAssets?.snow).toBe(
      m15.modal_dfc.backFrameAssets?.snow,
    );
    for (const layout of [transform, modal_dfc]) {
      const back = resolveBoxOverrides(layout.backBoxes ?? layout.boxes, {
        border: "default",
        settings: {},
        frameColor: "u",
        snow: true,
      });
      expect(back.title.color).toBe("black");
      expect(back.type.color).toBe("white");
    }
  });

  // Its crowns are Borderless's, which come in both styles.
  it("ships the crowns its Universes Beyond setting names", () => {
    const { normal, transform, modal_dfc } =
      FrameSchema.parse(extendedFrame).config.layouts;
    for (const layout of [normal, transform, modal_dfc]) {
      expect(layout?.frameAssets.crown?.ub).toBeDefined();
    }
    expect(transform?.backFrameAssets?.crown?.ub).toBeDefined();
    expect(extendedFrame.templateSettings.useUBCrowns.defaultValue).toBe(false);
  });

  it("draws second spells, rules in parts, planeswalkers and two faces", () => {
    expect(Object.keys(extendedFrame.config.layouts).sort()).toEqual([
      "adventure",
      "leveler",
      "modal_dfc",
      "modal_dfc_planeswalker",
      "mutate",
      "normal",
      "normal_planeswalker",
      "normal_station",
      "omen",
      "prepare",
      "prototype",
      "transform",
      "transform_planeswalker",
    ]);
  });

  it.each(["normal_station", "mutate", "prototype", "leveler"] as const)(
    "cuts %s as it does a regular card, keeping M15's text box",
    (layout) => {
      const { normal, [layout]: config } = extendedFrame.config.layouts;
      const m15 = m15Frame.config.layouts[layout];
      expect(config.masks?.extended).toBeDefined();
      expect(config.masks?.extended).toBe(normal.masks?.extended);
      expect(config.boxes.rules).toEqual(m15.boxes.rules);
      expect(config.frameAssets.base).toBe(m15.frameAssets.base);
    },
  );

  // Print cuts an Adventure or a Prepare card as it does any other card.
  it("cuts a card with a second spell as it does a regular one", () => {
    const { normal, adventure, omen, prepare } =
      FrameSchema.parse(extendedFrame).config.layouts;
    for (const layout of [adventure, omen, prepare]) {
      expect(layout?.masks?.extended).toBe(normal?.masks?.extended);
      expect(layout?.frameAssets.extendedOverlay).toBe(
        normal?.frameAssets.extendedOverlay,
      );
      expect(layout?.boxes.art).toEqual(normal?.boxes.art);
      expect(layout?.boxes.type.color).toBe("white");
      expect(layout?.boxes.insetTitle).toBeDefined();
    }
  });

  it("draws a second spell in every style its setting offers", () => {
    const { layouts, alternateLayouts } = extendedFrame.config;
    const own = { adventure: "storybook", omen: "omen", prepare: "prepare" };
    for (const key of ["adventure", "omen", "prepare"] as const) {
      const { options, defaultValue } = layouts[key].templateSettings.style;
      expect(defaultValue).toBe(own[key]);
      for (const style of options) {
        if (style !== defaultValue) {
          expect(alternateLayouts[style]).toHaveProperty(key);
        }
      }
    }
  });

  // Every face of a double-faced planeswalker ends its name bar in its own way,
  // and a tall one's type bar sits higher.
  it("cuts each face of a double-faced planeswalker with a mask of its own", () => {
    const { layouts, alternateLayouts } =
      FrameSchema.parse(extendedFrame).config;
    const regular = layouts.normal_planeswalker;
    const transform = layouts.transform_planeswalker;
    const origin = alternateLayouts?.originpwdfc?.transform_planeswalker;
    const modal = layouts.modal_dfc_planeswalker;
    const cuts = [
      regular?.masks,
      regular?.tallMasks,
      transform?.masks,
      transform?.tallMasks,
      transform?.backMasks,
      transform?.backTallMasks,
      origin?.backMasks,
      origin?.backTallMasks,
      modal?.masks,
      modal?.tallMasks,
    ].map((masks) => masks?.extended);
    expect(cuts).not.toContain(undefined);
    expect(new Set(cuts).size).toBe(cuts.length);
    // Both modal faces have the point at the left.
    expect(modal?.backMasks).toEqual(modal?.masks);
    expect(modal?.backTallMasks).toEqual(modal?.tallMasks);
  });

  it("sets a double-faced planeswalker's name to suit its bar", () => {
    const { layouts, alternateLayouts } = extendedFrame.config;
    const colors = ({ boxes, backBoxes }: LayoutConfig) =>
      [boxes, backBoxes].map((set) => set?.title.color ?? "black");
    expect(colors(layouts.transform_planeswalker)).toEqual(["black", "white"]);
    expect(colors(layouts.modal_dfc_planeswalker)).toEqual(["black", "white"]);
    // Magic Origins' backs are light.
    expect(colors(alternateLayouts.originpwdfc.transform_planeswalker)).toEqual(
      ["black", "black"],
    );
  });

  it("keeps a modal planeswalker's abilities clear of its badge", () => {
    const { modal_dfc_planeswalker: modal } = extendedFrame.config.layouts;
    expect(modal.frameAssets.flipside).toBeDefined();
    expect(modal.planeswalkerConfig?.loyaltyReserve).toBeGreaterThan(0);
    expect(modal.planeswalkerConfig?.bandFade).toBe(100);
  });

  // The cut and the shadow follow the name bar, which has the circle at one
  // end or the other. A face left on another's mask would lose its circle.
  it("cuts and shades each face round its own name bar", () => {
    const { normal, transform, modal_dfc } =
      FrameSchema.parse(extendedFrame).config.layouts;
    const masks = [
      normal?.masks?.extended,
      transform?.masks?.extended,
      transform?.backMasks?.extended,
      modal_dfc?.masks?.extended,
    ];
    const overlays = [
      normal?.frameAssets.extendedOverlay,
      transform?.frameAssets.extendedOverlay,
      transform?.backFrameAssets?.extendedOverlay,
      modal_dfc?.frameAssets.extendedOverlay,
    ];
    for (const set of [masks, overlays]) {
      expect(set).not.toContain(undefined);
      expect(new Set(set).size).toBe(4);
    }
    // Both modal faces have the point at the left.
    expect(modal_dfc?.backMasks?.extended).toBe(modal_dfc?.masks?.extended);
    expect(modal_dfc?.backFrameAssets?.extendedOverlay).toBe(
      modal_dfc?.frameAssets.extendedOverlay,
    );
  });

  // Print shows clean art under a crown's ends, and the frame's sides there on
  // any other card.
  it("cuts what a crown leaves of the frame's sides", () => {
    const { layouts } = FrameSchema.parse(extendedFrame).config;
    for (const [name, layout] of Object.entries(layouts)) {
      if (!name.endsWith("planeswalker")) {
        expect(layout.masks?.legendary, name).toBeDefined();
      }
    }
    expect(layouts.transform?.backMasks?.legendary).toBeDefined();
    expect(layouts.modal_dfc?.backMasks?.legendary).toBeDefined();
  });

  // The type bar is dark in every color and the name bar light, so neither
  // follows Borderless's rule for black.
  it("sets a planeswalker's type in white and its name in black", () => {
    const config = extendedFrame.config.layouts.normal_planeswalker;
    const boxSets = [
      config.boxes,
      config.tallBoxes,
      config.twoAbilityBoxes,
    ].filter((boxes) => boxes !== undefined);
    expect(boxSets).toHaveLength(3);
    for (const boxes of boxSets) {
      for (const frameColor of ["w", "b", "m"] as const) {
        const resolved = resolveBoxOverrides(boxes, {
          border: "default",
          settings: {},
          frameColor,
        });
        expect(resolved.type.color).toBe("white");
        expect(resolved.title.color ?? "black").toBe("black");
      }
    }
  });

  it("fades a planeswalker's bands, where Borderless tears them", () => {
    const { planeswalkerConfig } =
      extendedFrame.config.layouts.normal_planeswalker;
    expect(planeswalkerConfig).toEqual({
      ...borderlessPlaneswalkerLayoutConfig.planeswalkerConfig,
      bandFade: 100,
    });
    expect(
      borderlessPlaneswalkerLayoutConfig.planeswalkerConfig?.bandFade,
    ).toBeUndefined();
  });

  it("cuts the tall planeswalker frame with a mask of its own", () => {
    const config = extendedFrame.config.layouts.normal_planeswalker;
    expect(config.masks?.extended).toBeDefined();
    expect(config.tallMasks?.extended).toBeDefined();
    expect(config.tallMasks?.extended).not.toBe(config.masks?.extended);
  });

  // No transform card has devoid, so M15 has no devoid frames for one.
  it("runs the art behind the see-through colorless and devoid frames", () => {
    const { normal, transform, modal_dfc } = extendedFrame.config.layouts;
    for (const layout of [normal, transform, modal_dfc]) {
      expect(layout.colorArtOverrides?.c?.height).toBeGreaterThan(
        layout.boxes.art.height,
      );
    }
    for (const layout of [normal, modal_dfc]) {
      expect(layout.frameAssets.devoid).toBeDefined();
      expect(layout.devoidArt).toEqual(layout.colorArtOverrides?.c);
    }
  });
});

describe("frame.meta.json", () => {
  it("describes this package", () => {
    const meta = FrameMetaSchema.parse(frameMeta);
    expect(meta.export).toBe("extendedFrame");
  });

  // Catches a typo in `export` here rather than at packaging time.
  it("names an export that exists", () => {
    const parsed = FrameMetaSchema.parse(frameMeta);
    expect(exported).toHaveProperty(parsed.export);
  });
});

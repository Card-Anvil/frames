import { describe, expect, it } from "vitest";

import type { Frame, LayoutConfig } from "../schema/frame.js";
import { splitVariants, variantFrameId } from "./frameVariants.js";

const box = { x: 0, y: 0, width: 10, height: 10 };

/** A layout told from others by where its art starts. */
const layout = (x: number): LayoutConfig => ({
  boxes: {
    art: { ...box, x },
    mana: { ...box, fontSize: 1 },
    title: { ...box, fontSize: 1 },
    type: { ...box, fontSize: 1 },
    setSymbol: box,
  },
  frameAssets: { base: {} },
});

const frame: Frame = {
  name: "Crimson Fang",
  description: "The showcase frame.",
  previewImage: "/fang.jpg",
  tags: ["Showcase"],
  fonts: [{ family: "Fang", src: "/fang.ttf" }],
  config: {
    layouts: { normal: layout(1), token: layout(2) },
    alternateLayouts: {
      extended: { normal: layout(3) },
      textless: { normal: layout(4) },
    },
  },
  templateSettings: {
    useNoBorder: { type: "boolean", label: "No Border", defaultValue: false },
    frameVariant: {
      type: "select",
      label: "Style",
      defaultValue: "normal",
      options: ["normal", "extended", "textless"],
    },
  },
  variants: {
    extended: { name: "Crimson Fang Extended", previewImage: "/extended.jpg" },
  },
};

describe("variantFrameId", () => {
  it("is an id no bundle can have", () => {
    expect(variantFrameId("com.example.fang", "extended")).toBe(
      "com.example.fang/extended",
    );
  });
});

describe("splitVariants", () => {
  it("gives a variant's layouts the settings of the frame's own", () => {
    const toggle = (label: string) => ({
      type: "boolean" as const,
      label,
      defaultValue: true,
    });
    const { config } = frame;
    const { extended } = splitVariants({
      ...frame,
      config: {
        layouts: {
          normal: { ...layout(1), templateSettings: { dots: toggle("Dots") } },
        },
        alternateLayouts: {
          ...config.alternateLayouts,
          extended: {
            normal: { ...layout(3), templateSettings: { rim: toggle("Rim") } },
            token: layout(5),
          },
        },
      },
    }).variants;
    expect(extended?.config.layouts.normal?.templateSettings).toEqual({
      dots: toggle("Dots"),
      rim: toggle("Rim"),
    });
    expect(extended?.config.layouts.token).toEqual(layout(5));
  });

  // The style came before these where both named a layout, and brought none of
  // its own for the rest.
  it("gives a variant none of the alternates for a set or a frame effect", () => {
    const { variants, frame: base } = splitVariants({
      ...frame,
      config: {
        ...frame.config,
        alternateLayouts: {
          ...frame.config.alternateLayouts,
          mh3: { normal: layout(6), saga: layout(7) },
        },
      },
    });
    expect(variants.extended?.config.alternateLayouts).toBeUndefined();
    expect(base.config.alternateLayouts?.mh3?.saga).toEqual(layout(7));
  });

  it("leaves out a variant with no layout this build knows", () => {
    const { variants } = splitVariants({
      ...frame,
      config: { ...frame.config, alternateLayouts: { extended: {} } },
    });
    expect(variants).toEqual({});
  });

  describe("with a config of its own", () => {
    const printSize = { widthMm: 88, heightMm: 126, dpi: 839 };
    const oversized = {
      name: "Crimson Fang Oversized",
      previewImage: "/oversized.jpg",
      config: {
        layouts: { normal: layout(8), saga: layout(9) },
        alternateLayouts: { inset: { normal: layout(10) } },
        printSize,
      },
    };
    const withOversized: Frame = {
      ...frame,
      variants: { ...frame.variants, oversized },
    };

    it("is drawn with that, styles and size and all", () => {
      const { variants } = splitVariants(withOversized);
      expect(Object.keys(variants)).toEqual(["extended", "oversized"]);
      expect(variants.oversized?.config).toEqual(oversized.config);
      // The size is its alone.
      expect(variants.extended?.config.printSize).toBeUndefined();
      expect(splitVariants(withOversized).frame.config.printSize).toBe(
        undefined,
      );
    });

    it("has the frame's settings unless it has its own", () => {
      const settings = { useNoBorder: frame.templateSettings?.useNoBorder };
      const own = splitVariants({
        ...frame,
        variants: {
          oversized: {
            ...oversized,
            templateSettings: settings as Frame["templateSettings"],
          },
        },
      });
      expect(own.variants.oversized?.templateSettings).toEqual(settings);
      const inherited =
        splitVariants(withOversized).variants.oversized?.templateSettings;
      expect(Object.keys(inherited ?? {})).toEqual(
        Object.keys(frame.templateSettings ?? {}),
      );
    });

    it("offers only the styles of the frame's that it has", () => {
      const stylesWith = (
        alternateLayouts: Frame["config"]["alternateLayouts"],
      ) => {
        const style = splitVariants({
          ...frame,
          variants: {
            oversized: {
              ...oversized,
              config: { ...oversized.config, alternateLayouts },
            },
          },
        }).variants.oversized?.templateSettings?.frameVariant;
        return style?.type === "select" ? style.options : undefined;
      };
      expect(stylesWith(undefined)).toEqual(["normal"]);
      const [style] = Object.keys(frame.config.alternateLayouts ?? {});
      expect(
        style && stylesWith({ [style]: oversized.config.layouts }),
      ).toEqual(["normal", style]);
    });
  });

  it("leaves a frame without variants as it is", () => {
    const { variants, ...plain } = frame;
    expect(variants).toBeDefined();
    expect(splitVariants(plain)).toEqual({ frame: plain, variants: {} });
    expect(splitVariants(plain).frame).toBe(plain);
  });

  it("makes a variant a frame with only the layouts drawn for it", () => {
    const { extended } = splitVariants(frame).variants;
    expect(extended).toMatchObject({
      name: "Crimson Fang Extended",
      // Its own where it has them, and the frame's where it doesn't.
      description: "The showcase frame.",
      previewImage: "/extended.jpg",
      tags: ["Showcase"],
      fonts: frame.fonts,
    });
    expect(extended?.config.layouts).toEqual({ normal: layout(3) });
    expect(extended?.variants).toBeUndefined();
  });

  it("keeps each in its own style, and the frame's other styles on the frame", () => {
    const { frame: base, variants } = splitVariants(frame);
    expect(base.config.layouts).toEqual(frame.config.layouts);
    expect(Object.keys(base.config.alternateLayouts ?? {})).toEqual([
      "textless",
    ]);
    expect(base.templateSettings?.frameVariant).toMatchObject({
      defaultValue: "normal",
      options: ["normal", "textless"],
    });
    expect(variants.extended?.templateSettings).toMatchObject({
      useNoBorder: { defaultValue: false },
      frameVariant: { defaultValue: "extended", options: ["extended"] },
    });
  });
});

import { describe, expect, it } from "vitest";

import { variantProblems, variantSlug } from "./variants.js";

const frame = {
  name: "Ninja",
  config: {
    layouts: {
      adventure: {
        templateSettings: {
          book: {
            type: "select" as const,
            label: "Adventure",
            defaultValue: "book",
            options: ["book", "inset"],
          },
        },
      },
    },
    alternateLayouts: {
      glitch: { normal: {} },
      "Full Art": { normal: {} },
      "full-art": { normal: {} },
      inset: { adventure: {} },
      mh3: { normal: {} },
      empty: {},
    },
  },
  templateSettings: {
    frameVariant: {
      type: "select" as const,
      label: "Style",
      defaultValue: "normal",
      options: ["normal", "glitch", "Full Art", "full-art", "inset", "empty"],
    },
  },
};
const variant = (name: string) => ({ name, previewImage: "/preview.jpg" });

describe("variantProblems", () => {
  it("passes a frame with none, and one whose variants have layouts", () => {
    expect(variantProblems(frame)).toEqual([]);
    expect(
      variantProblems({ ...frame, variants: { glitch: variant("Glitch") } }),
    ).toEqual([]);
  });

  it("names a variant with no layouts of its own", () => {
    const problems = variantProblems({
      ...frame,
      variants: { empty: variant("Empty"), glitch: variant("Glitch") },
    });
    expect(problems.map(({ path }) => path)).toEqual(["variants.empty"]);
  });

  it("names one the style setting doesn't offer, as an older app can't", () => {
    const variants = { mh3: variant("Horizons") };
    expect(variantProblems({ ...frame, variants })).toHaveLength(1);
    expect(
      variantProblems({
        ...frame,
        templateSettings: undefined,
        variants: { glitch: variant("Glitch") },
      }),
    ).toHaveLength(1);
  });

  it("names one a layout's own setting picks", () => {
    expect(
      variantProblems({ ...frame, variants: { inset: variant("Inset") } }),
    ).toHaveLength(1);
  });

  describe("with a config of its own", () => {
    const own = (name: string, layouts: object) => ({
      ...variant(name),
      config: { layouts },
    });

    it("passes one the style setting doesn't offer", () => {
      const variants = { oversized: own("Oversized", { normal: {} }) };
      expect(variantProblems({ ...frame, variants })).toEqual([]);
    });

    it("names one with no layouts, or with the name of a style", () => {
      const variants = {
        oversized: own("Oversized", {}),
        glitch: own("Glitch", { normal: {} }),
      };
      const problems = variantProblems({ ...frame, variants });
      expect(problems.map(({ path }) => path)).toEqual([
        "variants.oversized",
        "variants.glitch",
      ]);
    });
  });

  it("names one that draws cards by itself, for a frame effect", () => {
    const { frameVariant } = frame.templateSettings;
    const problems = variantProblems({
      ...frame,
      config: {
        ...frame.config,
        alternateLayouts: { originpwdfc: { normal: {} } },
      },
      templateSettings: {
        frameVariant: { ...frameVariant, options: ["normal", "originpwdfc"] },
      },
      variants: { originpwdfc: variant("Origins") },
    });
    expect(problems).toHaveLength(1);
  });

  it("names a style with settings that would never show", () => {
    const glitch = { ...variant("Glitch"), templateSettings: {} };
    expect(variantProblems({ ...frame, variants: { glitch } })).toHaveLength(1);
  });

  it("names two whose files would have one name", () => {
    expect(variantSlug("Full Art")).toBe("full-art");
    expect(
      variantProblems({
        ...frame,
        variants: { "Full Art": variant("One"), "full-art": variant("Two") },
      }),
    ).toHaveLength(1);
  });

  it("names one that is the frame's own style, or has a name in use", () => {
    const problems = variantProblems({
      ...frame,
      templateSettings: {
        frameVariant: {
          ...frame.templateSettings.frameVariant,
          defaultValue: "glitch",
        },
      },
      variants: { glitch: variant("Ninja") },
    });
    expect(problems).toHaveLength(2);
  });
});

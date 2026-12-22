import { describe, expect, it } from "vitest";

import { SectionColorsSchema } from "../schema/sectionColors.js";
import type { OverrideState } from "./boxOverrides.js";
import {
  type CardShape,
  colorToken,
  familyFor,
  frameDetailsFor,
  pinlineColors,
  selectFrameLayers,
} from "./frameLayers.js";
import { sectionColorsFor, singleSectionColor } from "./sectionColors.js";

/** The render state for a card, as the app and the studio build it. */
const stateFor = (shape: CardShape, settings = {}): OverrideState => {
  const details = frameDetailsFor(shape);
  return {
    border: "default",
    settings,
    frameColor: colorToken(details.background),
    pinlines: pinlineColors(details.pinlines),
  };
};

const resolve = (
  shape: CardShape,
  rules: Parameters<typeof sectionColorsFor>[1],
  settings = {},
) =>
  sectionColorsFor(
    frameDetailsFor(shape),
    rules,
    stateFor(shape, settings),
    shape,
  );

/** The etched frame's rules: artifact body, crown and banner; plate but on a vehicle. */
const etched = SectionColorsSchema.parse([
  {
    sections: ["pinlines", "crown", "nickname"],
    color: "a",
    when: { frameColor: ["a", "v"] },
  },
  { sections: ["pt"], color: "a", when: { frameColor: "a" } },
]);

describe("SectionColorsSchema", () => {
  it("accepts a fixed color or a source, with or without a condition", () => {
    expect(
      SectionColorsSchema.safeParse([
        { sections: ["crown"], color: "a" },
        { sections: ["pt"], color: { from: "background" }, when: {} },
      ]).success,
    ).toBe(true);
  });

  it("refuses a rule naming no sections, or an unknown one", () => {
    expect(
      SectionColorsSchema.safeParse([{ sections: [], color: "a" }]).success,
    ).toBe(false);
    expect(
      SectionColorsSchema.safeParse([{ sections: ["border"], color: "a" }])
        .success,
    ).toBe(false);
    expect(
      SectionColorsSchema.safeParse([
        { sections: ["pt"], color: { from: "frame" } },
      ]).success,
    ).toBe(false);
  });
});

describe("sectionColorsFor", () => {
  it("decides nothing without rules", () => {
    expect(resolve({ colors: ["u"], isArtifact: true }, undefined)).toEqual({});
    expect(resolve({ colors: ["u"], isArtifact: true }, [])).toEqual({});
  });

  it("applies a rule whose condition holds", () => {
    expect(resolve({ colors: ["u"], isArtifact: true }, etched)).toEqual({
      pinlines: "a",
      crown: "a",
      nickname: "a",
      pt: "a",
    });
    // A vehicle keeps its own plate.
    expect(
      resolve({ colors: ["r"], isArtifact: true, isVehicle: true }, etched),
    ).toEqual({ pinlines: "a", crown: "a", nickname: "a" });
  });

  it("skips a rule whose condition does not hold", () => {
    expect(resolve({ colors: ["u"] }, etched)).toEqual({});
    // An artifact land's frame color is the land's, so it keeps its colors.
    expect(
      resolve({ colors: ["u"], isArtifact: true, isLand: true }, etched),
    ).toEqual({});
  });

  it("lets the first rule that holds decide each section", () => {
    const rules = SectionColorsSchema.parse([
      { sections: ["crown"], color: "c", when: { frameColor: "g" } },
      { sections: ["crown", "pt"], color: "a" },
      { sections: ["crown", "pt", "nickname"], color: "l" },
    ]);
    expect(resolve({ colors: ["u"] }, rules)).toEqual({
      crown: "a",
      pt: "a",
      nickname: "l",
    });
    expect(resolve({ colors: ["g"] }, rules)).toMatchObject({ crown: "c" });
  });

  it("matches a rule's condition on template settings", () => {
    const rules = SectionColorsSchema.parse([
      { sections: ["pt"], color: "a", when: { settings: { silverPt: true } } },
    ]);
    expect(resolve({ colors: ["u"] }, rules)).toEqual({});
    expect(resolve({ colors: ["u"] }, rules, { silverPt: true })).toEqual({
      pt: "a",
    });
  });

  it("takes a color from the card's details", () => {
    const from = (source: "background" | "pinlines" | "twins" | "identity") =>
      SectionColorsSchema.parse([
        { sections: ["crown"], color: { from: source } },
      ]);
    const wuArtifact = { colors: ["w", "u"], isArtifact: true } as const;
    expect(resolve(wuArtifact, from("background")).crown).toBe("a");
    expect(resolve(wuArtifact, from("pinlines")).crown).toEqual(["w", "u"]);
    expect(resolve(wuArtifact, from("twins")).crown).toBe("m");
    expect(resolve(wuArtifact, from("identity")).crown).toEqual(["w", "u"]);
    // A colorless artifact's identity is the artifact color, as its banners'.
    expect(resolve({ isArtifact: true }, from("identity")).crown).toBe("a");
  });
});

describe("sectionColorsFor on a two-color hybrid", () => {
  const hybrid = { colors: ["w", "u"], isHybrid: true } as const;

  it("leaves its halves alone unless the rule is for hybrids", () => {
    const rules = (hybrids?: boolean) =>
      SectionColorsSchema.parse([
        {
          sections: ["base", "pinlines", "rules", "titleAndType", "crown"],
          color: "m",
          hybrids,
        },
      ]);
    // The crown follows a rule either way.
    expect(resolve(hybrid, rules())).toEqual({ crown: "m" });
    expect(resolve(hybrid, rules(true))).toEqual({
      base: "m",
      pinlines: "m",
      rules: "m",
      titleAndType: "m",
      crown: "m",
    });
  });

  it("lets a later rule for hybrids decide what an earlier one skipped", () => {
    const rules = SectionColorsSchema.parse([
      { sections: ["base"], color: "a" },
      { sections: ["base"], color: "m", hybrids: true },
    ]);
    expect(resolve(hybrid, rules)).toEqual({ base: "m" });
    expect(resolve({ colors: ["w", "u"] }, rules)).toEqual({ base: "a" });
  });
});

describe("singleSectionColor", () => {
  it("keeps one color and makes a pair gold", () => {
    expect(singleSectionColor("u")).toBe("u");
    expect(singleSectionColor(["w", "u"])).toBe("m");
  });
});

describe("selectFrameLayers with section colors", () => {
  const layers = (shape: CardShape, rules: typeof etched) =>
    selectFrameLayers(frameDetailsFor(shape), {
      family: familyFor(shape),
      sectionColors: resolve(shape, rules),
    });
  const summary = (shape: CardShape, rules: typeof etched) => {
    const l = layers(shape, rules);
    return [
      l.baseFrame.color,
      ...(l.overlays ?? []).map(
        (o) => `${o.frame.color}:${o.mask}${o.secondaryMask ? "/R" : ""}`,
      ),
    ];
  };

  it("changes nothing for rules that do not apply", () => {
    for (const shape of [
      { colors: ["r"] },
      { colors: ["w", "u"] },
      { colors: ["w", "u", "b"] },
      { colors: ["b", "g"], isHybrid: true },
      { colors: ["g"], isLand: true },
      { colors: ["w", "u"], isLand: true },
      { isColorless: true },
    ] satisfies CardShape[]) {
      const plain = selectFrameLayers(frameDetailsFor(shape), {
        family: familyFor(shape),
      });
      expect(layers(shape, etched)).toEqual(plain);
    }
  });

  it("keeps a colored artifact's body the artifact color under the etched rule", () => {
    // Only the text box and bars take the card's color.
    expect(summary({ colors: ["u"], isArtifact: true }, etched)).toEqual([
      "a",
      "u:rules",
      "u:titleAndType",
    ]);
    // Without the rule, the pinlines take it too.
    expect(summary({ colors: ["u"], isArtifact: true }, [])).toEqual([
      "a",
      "u:pinlines",
      "u:rules",
      "u:titleAndType",
    ]);
  });

  it("splits only the text box of a two-color artifact under the etched rule", () => {
    expect(summary({ colors: ["w", "u"], isArtifact: true }, etched)).toEqual([
      "a",
      "w:rules",
      "u:rules/R",
      "m:titleAndType",
    ]);
  });

  it("recolors the base frame and bars, splitting a pair across a masked section", () => {
    const rules = SectionColorsSchema.parse([
      { sections: ["base"], color: { from: "pinlines" } },
      { sections: ["titleAndType"], color: { from: "pinlines" } },
    ]);
    // A pair cannot be one base frame, so the base is gold.
    expect(summary({ colors: ["w", "u"] }, rules)).toEqual([
      "m",
      "w:pinlines",
      "u:pinlines/R",
      "w:rules",
      "u:rules/R",
      "w:titleAndType",
      "u:titleAndType/R",
    ]);
  });

  it("halves the base between a pair for a rule with halves", () => {
    const rules = SectionColorsSchema.parse([
      { sections: ["base"], color: { from: "pinlines" }, halves: true },
    ]);
    expect(summary({ colors: ["w", "u"] }, rules)).toEqual([
      "w",
      "u:rightHalf",
      "w:pinlines",
      "u:pinlines/R",
      "w:rules",
      "u:rules/R",
      "m:titleAndType",
    ]);
    // Not a pair, so one base frame.
    expect(summary({ colors: ["r"] }, rules)).toEqual(["r"]);
    expect(summary({ colors: ["w", "u", "b"] }, rules)).toEqual(["m"]);
  });

  const hybrid = { colors: ["w", "u"], isHybrid: true } satisfies CardShape;
  const pair = { colors: ["w", "u"] } satisfies CardShape;

  it("draws a hybrid on a base decided for hybrids as any two-color card", () => {
    const gold = SectionColorsSchema.parse([
      { sections: ["base"], color: "m", hybrids: true },
    ]);
    // Its bars gold, as the base is: not the land color of a hybrid's twins.
    expect(summary(hybrid, gold)).toEqual([
      "m",
      "w:pinlines",
      "u:pinlines/R",
      "w:rules",
      "u:rules/R",
    ]);
    expect(layers(hybrid, gold)).toEqual(layers(pair, gold));

    const halved = SectionColorsSchema.parse([
      {
        sections: ["base"],
        color: { from: "pinlines" },
        halves: true,
        hybrids: true,
      },
    ]);
    expect(summary(hybrid, halved)).toContain("m:titleAndType");
    expect(layers(hybrid, halved)).toEqual(layers(pair, halved));
  });

  it("recolors a hybrid's sections over its halves when no rule decides its base", () => {
    const bars = SectionColorsSchema.parse([
      {
        sections: ["titleAndType"],
        color: { from: "pinlines" },
        hybrids: true,
      },
    ]);
    // In place of the colorless wash.
    expect(summary(hybrid, bars)).toEqual([
      "w",
      "u:rightHalf",
      "w:titleAndType",
      "u:titleAndType/R",
    ]);

    const body = SectionColorsSchema.parse([
      { sections: ["pinlines", "rules"], color: "a", hybrids: true },
    ]);
    expect(summary(hybrid, body)).toEqual([
      "w",
      "u:rightHalf",
      "a:pinlines",
      "a:rules",
      "c2:titleAndType",
    ]);

    // Not for hybrids: its halves and wash, as with no rules.
    const others = SectionColorsSchema.parse([
      { sections: ["pinlines", "rules", "titleAndType"], color: "a" },
    ]);
    expect(layers(hybrid, others)).toEqual(layers(hybrid, []));
    expect(summary(hybrid, [])).toEqual([
      "w",
      "u:rightHalf",
      "c2:titleAndType",
    ]);
  });
});

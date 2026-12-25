import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  type CardBoxes,
  CardBoxesSchema,
  type SecondFaceBoxes,
  SecondFaceBoxesSchema,
  type TextBox,
  TextBoxSchema,
} from "../schema/frame.js";
import type { FrameColor } from "../schema/frameAssets.js";
import {
  type OverrideState,
  resolveBoxOverrides,
  resolveSecondFaceBoxOverrides,
} from "./boxOverrides.js";

const bounds = { x: 0, y: 0, width: 10, height: 10 };
const text = { ...bounds, fontSize: 12, color: "white" } satisfies TextBox;

const onBorder = {
  ...text,
  overrides: [
    {
      when: { border: "none" },
      style: { outlineColor: "black", outlineWidth: 19 },
    },
    { when: { border: "light" }, style: { color: "black" } },
  ],
} satisfies TextBox;

function boxesWith(collectorInfo: TextBox): CardBoxes {
  return {
    art: bounds,
    mana: text,
    title: text,
    type: text,
    setSymbol: bounds,
    collectorInfo,
  };
}

/** `box` resolved as the collector info of a render in `state`. */
function collector(
  box: TextBox,
  state: Partial<OverrideState> = {},
): TextBox | undefined {
  return resolveBoxOverrides(boxesWith(box), {
    border: "default",
    settings: {},
    ...state,
  }).collectorInfo;
}

describe("resolveBoxOverrides", () => {
  const byFrameColor = {
    ...text,
    overrides: [
      { when: { frameColor: "l" }, style: { color: "orange" } },
      { when: { frameColor: ["a", "c", "v"] }, style: { color: "cyan" } },
    ],
  } satisfies TextBox;

  it("merges an override whose frame color matches", () => {
    expect(collector(byFrameColor, { frameColor: "l" })?.color).toBe("orange");
    expect(collector(byFrameColor, { frameColor: "v" })?.color).toBe("cyan");
    expect(collector(byFrameColor, { frameColor: "w" })?.color).toBe("white");
  });

  it("never matches a frame color without a card", () => {
    expect(collector(byFrameColor)?.color).toBe("white");
  });

  it("matches whether the card is a hybrid, and never without a card", () => {
    const byHybrid = (hybrid: boolean) =>
      ({
        ...text,
        overrides: [{ when: { hybrid }, style: { color: "orange" } }],
      }) satisfies TextBox;
    expect(collector(byHybrid(true), { hybrid: true })?.color).toBe("orange");
    expect(collector(byHybrid(true), { hybrid: false })?.color).toBe("white");
    expect(collector(byHybrid(false), { hybrid: false })?.color).toBe("orange");
    expect(collector(byHybrid(false), { hybrid: true })?.color).toBe("white");
    // Not even `hybrid: false`: with no card, nothing is known about it.
    expect(collector(byHybrid(true))?.color).toBe("white");
    expect(collector(byHybrid(false))?.color).toBe("white");
  });

  it("matches whether the face is in its snow frames, and never without a card", () => {
    const bySnow = (snow: boolean) =>
      ({
        ...text,
        overrides: [{ when: { snow }, style: { color: "orange" } }],
      }) satisfies TextBox;
    expect(collector(bySnow(true), { snow: true })?.color).toBe("orange");
    expect(collector(bySnow(true), { snow: false })?.color).toBe("white");
    expect(collector(bySnow(false), { snow: false })?.color).toBe("orange");
    expect(collector(bySnow(true))?.color).toBe("white");
    expect(collector(bySnow(false))?.color).toBe("white");
  });

  it("matches the pinlines as a whole, exactly and in order", () => {
    const byWhole = {
      ...text,
      overrides: [
        { when: { pinlines: "br" }, style: { color: "orange" } },
        { when: { pinlines: ["wu", "m"] }, style: { color: "cyan" } },
      ],
    } satisfies TextBox;
    const at = (pinlines: readonly FrameColor[]) =>
      collector(byWhole, { pinlines })?.color;
    expect(at(["b", "r"])).toBe("orange");
    expect(at(["w", "u"])).toBe("cyan");
    expect(at(["m"])).toBe("cyan");
    expect(at(["b"])).toBe("white");
    expect(at(["b", "g"])).toBe("white");
  });

  it("matches the pinlines by position", () => {
    const leftBlack = {
      ...text,
      color: "black",
      overrides: [
        { when: { pinlines: { 0: "b" } }, style: { color: "white" } },
      ],
    } satisfies TextBox;
    const at = (pinlines: readonly FrameColor[]) =>
      collector(leftBlack, { pinlines })?.color;
    expect(at(["b"])).toBe("white");
    expect(at(["b", "r"])).toBe("white");
    expect(at(["b", "g"])).toBe("white");
    expect(at(["u", "b"])).toBe("black");
    expect(at(["w", "b"])).toBe("black");
    expect(at(["m"])).toBe("black");
    expect(at(["a"])).toBe("black");
  });

  it("needs every position named, and a pair for the second", () => {
    const whiteThenBlueOrBlack = {
      ...text,
      overrides: [
        {
          when: { pinlines: { 0: "w", 1: ["u", "b"] } },
          style: { color: "cyan" },
        },
      ],
    } satisfies TextBox;
    const at = (pinlines: readonly FrameColor[]) =>
      collector(whiteThenBlueOrBlack, { pinlines })?.color;
    expect(at(["w", "u"])).toBe("cyan");
    expect(at(["w", "b"])).toBe("cyan");
    expect(at(["u", "b"])).toBe("white");
    expect(at(["w"])).toBe("white");
  });

  it("never matches the pinlines without a card", () => {
    const byPosition = {
      ...text,
      overrides: [{ when: { pinlines: { 0: "b" } }, style: { color: "red" } }],
    } satisfies TextBox;
    expect(collector(byPosition)?.color).toBe("white");
  });

  it("accepts only pinline values a card can have", () => {
    const parses = (pinlines: unknown) =>
      TextBoxSchema.safeParse({
        ...text,
        overrides: [{ when: { pinlines }, style: { color: "red" } }],
      }).success;
    expect(parses("br")).toBe(true);
    expect(parses("m")).toBe(true);
    expect(parses(["br", "bg"])).toBe(true);
    expect(parses({ 0: "b", 1: ["r", "g"] })).toBe(true);
    expect(parses("BR")).toBe(false);
    expect(parses("wub")).toBe(false);
    expect(parses("mr")).toBe(false);
    expect(parses({ 2: "b" })).toBe(false);
    expect(parses({ 0: "x" })).toBe(false);
  });

  it("merges an override whose border matches", () => {
    expect(collector(onBorder, { border: "light" })).toEqual({
      ...text,
      color: "black",
    });
    expect(collector(onBorder, { border: "none" })).toEqual({
      ...text,
      outlineColor: "black",
      outlineWidth: 19,
    });
  });

  it("leaves the box as authored when nothing matches", () => {
    expect(collector(onBorder, { border: "default" })).toEqual(text);
    expect(collector(onBorder, { border: "dark" })).toEqual(text);
  });

  it("matches any border state an array lists", () => {
    const box = {
      ...text,
      overrides: [
        { when: { border: ["light", "none"] }, style: { color: "red" } },
      ],
    } satisfies TextBox;
    expect(collector(box, { border: "light" })?.color).toBe("red");
    expect(collector(box, { border: "none" })?.color).toBe("red");
    expect(collector(box, { border: "dark" })?.color).toBe("white");
  });

  // M15's shape: its collector strip only takes the border color once
  // "Color Entire Border" swaps in the full-coverage mask.
  it("requires every setting as well as the border", () => {
    const box = {
      ...text,
      overrides: [
        {
          when: { border: "light", settings: { useFullBorder: true } },
          style: { color: "black" },
        },
      ],
    } satisfies TextBox;
    const fullBorder = { useFullBorder: true };
    expect(
      collector(box, { border: "light", settings: fullBorder })?.color,
    ).toBe("black");
    expect(
      collector(box, { border: "light", settings: { useFullBorder: false } })
        ?.color,
    ).toBe("white");
    expect(collector(box, { border: "light" })?.color).toBe("white");
    expect(
      collector(box, { border: "dark", settings: fullBorder })?.color,
    ).toBe("white");
  });

  it("compares settings strictly", () => {
    const box = {
      ...text,
      overrides: [{ when: { settings: { size: 2 } }, style: { color: "red" } }],
    } satisfies TextBox;
    expect(collector(box, { settings: { size: "2" } })?.color).toBe("white");
    expect(collector(box, { settings: { size: 2 } })?.color).toBe("red");
  });

  it("lets a later match win", () => {
    const box = {
      ...text,
      overrides: [
        { when: {}, style: { color: "red", opacity: 0.5 } },
        { when: { border: "light" }, style: { color: "blue" } },
      ],
    } satisfies TextBox;
    expect(collector(box, { border: "light" })).toEqual({
      ...text,
      color: "blue",
      opacity: 0.5,
    });
  });

  it("drops the list, and leaves a box without one as it was", () => {
    expect(collector({ ...text, overrides: [] }, { border: "light" })).toEqual(
      text,
    );
    const boxes = boxesWith(text);
    expect(
      resolveBoxOverrides(boxes, { border: "light", settings: {} }),
    ).toEqual(boxes);
  });

  it("does not modify the boxes it is given", () => {
    const boxes = boxesWith(onBorder);
    resolveBoxOverrides(boxes, { border: "light", settings: {} });
    expect(boxes.collectorInfo).toBe(onBorder);
    expect(onBorder.color).toBe("white");
  });

  // The resolver keeps its own list of text boxes; this fails when the
  // contract gains one the list misses, which would otherwise never restyle.
  it("resolves every text box the contract defines", () => {
    const textKeys = Object.entries(CardBoxesSchema.shape)
      .filter(
        ([, schema]) =>
          (schema instanceof z.ZodOptional ? schema.unwrap() : schema) ===
          TextBoxSchema,
      )
      .map(([key]) => key);
    const restyled = {
      ...text,
      overrides: [{ when: {}, style: { color: "red" } }],
    } satisfies TextBox;
    const boxes: CardBoxes = {
      ...boxesWith(text),
      ...Object.fromEntries(textKeys.map((key) => [key, restyled])),
    };

    const resolved: Record<string, unknown> = resolveBoxOverrides(boxes, {
      border: "default",
      settings: {},
    });
    expect(textKeys.length).toBeGreaterThan(0);
    for (const key of textKeys) {
      expect(resolved[key], key).toEqual({ ...text, color: "red" });
    }
  });

  // A set's turn is not a box: it has to come through as the number it is.
  it("leaves a turned set's rotation alone", () => {
    const boxes: CardBoxes = { ...boxesWith(onBorder), rotation: 90 };
    expect(
      resolveBoxOverrides(boxes, { border: "light", settings: {} }).rotation,
    ).toBe(90);
  });
});

describe("resolveSecondFaceBoxOverrides", () => {
  const secondFace = {
    rotation: 180,
    title: onBorder,
    type: text,
    setSymbol: bounds,
  } satisfies SecondFaceBoxes;

  it("merges a matching override and keeps the rest of the set", () => {
    expect(
      resolveSecondFaceBoxOverrides(secondFace, {
        border: "light",
        settings: {},
      }),
    ).toEqual({
      rotation: 180,
      title: { ...text, color: "black" },
      type: text,
      setSymbol: bounds,
    });
  });

  // The same guard as the first face's list.
  it("resolves every text box a second face defines", () => {
    const textKeys = Object.entries(SecondFaceBoxesSchema.shape)
      .filter(
        ([, schema]) =>
          (schema instanceof z.ZodOptional ? schema.unwrap() : schema) ===
          TextBoxSchema,
      )
      .map(([key]) => key);
    const restyled = {
      ...text,
      overrides: [{ when: {}, style: { color: "red" } }],
    } satisfies TextBox;
    const boxes: SecondFaceBoxes = {
      ...secondFace,
      ...Object.fromEntries(textKeys.map((key) => [key, restyled])),
    };

    const resolved: Record<string, unknown> = resolveSecondFaceBoxOverrides(
      boxes,
      { border: "default", settings: {} },
    );
    expect(textKeys.length).toBeGreaterThan(0);
    for (const key of textKeys) {
      expect(resolved[key], key).toEqual({ ...text, color: "red" });
    }
  });
});

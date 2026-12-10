import { describe, expect, it } from "vitest";

import {
  TEXT_SHADOW_COLOR,
  richTextShadowFor,
  textOutlineFor,
  textShadowFor,
} from "./textStyle.js";

const text = { fontSize: 100 };

describe("textOutlineFor", () => {
  it("needs both a color and a width", () => {
    expect(textOutlineFor({ ...text, outlineColor: "black" })).toBeUndefined();
    expect(textOutlineFor({ ...text, outlineWidth: 19 })).toBeUndefined();
    expect(
      textOutlineFor({ ...text, outlineColor: "black", outlineWidth: 19 }),
    ).toEqual({ color: "black", width: 19 });
  });
});

describe("textShadowFor", () => {
  it("draws no shadow unless the box asks for one", () => {
    expect(textShadowFor(text)).toBeUndefined();
    expect(textShadowFor({ ...text, shadow: false })).toBeUndefined();
  });

  it("derives the offsets from the font size", () => {
    const shadow = textShadowFor({ ...text, shadow: true });
    expect(shadow?.color).toBe(TEXT_SHADOW_COLOR);
    expect(shadow?.offsetX).toBeCloseTo(-2.9);
    expect(shadow?.offsetY).toBeCloseTo(7.5);
    expect(shadow?.blur).toBe(0);
    expect(shadow?.style).toBe("drop");
  });

  it("takes the box's shadowStyle", () => {
    expect(
      textShadowFor({ ...text, shadow: true, shadowStyle: "block" })?.style,
    ).toBe("block");
  });

  it("drops a blurred shadow whatever its style", () => {
    expect(
      textShadowFor({
        ...text,
        shadow: true,
        shadowStyle: "block",
        shadowBlur: 4,
      })?.style,
    ).toBe("drop");
  });

  it("blurs by the box's shadowBlur", () => {
    expect(textShadowFor({ ...text, shadow: true, shadowBlur: 6 })?.blur).toBe(
      6,
    );
  });

  it("takes the box's own offsets over the derived ones", () => {
    expect(
      textShadowFor({
        ...text,
        shadow: true,
        shadowOffsetX: 4,
        shadowOffsetY: 6,
      }),
    ).toMatchObject({ offsetX: 4, offsetY: 6 });
  });

  it("is drawn in the box's shadowColor", () => {
    expect(
      textShadowFor({ ...text, shadow: true, shadowColor: "#dd9454" })?.color,
    ).toBe("#dd9454");
  });

  it("is turned on by textShadow as by shadow", () => {
    expect(textShadowFor({ ...text, textShadow: true })).toEqual(
      textShadowFor({ ...text, shadow: true }),
    );
  });

  it("gives way to an outline", () => {
    expect(
      textShadowFor({
        ...text,
        shadow: true,
        outlineColor: "black",
        outlineWidth: 19,
      }),
    ).toBeUndefined();
  });
});

describe("richTextShadowFor", () => {
  it("ignores shadow, which on rich text is the symbols'", () => {
    expect(richTextShadowFor({ ...text, shadow: true })).toBeUndefined();
  });

  it("shadows the words when the box asks with textShadow", () => {
    expect(
      richTextShadowFor({
        ...text,
        textShadow: true,
        shadowOffsetX: -5,
        shadowOffsetY: 5,
        shadowColor: "#dd9454",
      }),
    ).toEqual({
      color: "#dd9454",
      offsetX: -5,
      offsetY: 5,
      blur: 0,
      style: "drop",
    });
  });

  it("gives way to an outline", () => {
    expect(
      richTextShadowFor({
        ...text,
        textShadow: true,
        outlineColor: "black",
        outlineWidth: 19,
      }),
    ).toBeUndefined();
  });
});

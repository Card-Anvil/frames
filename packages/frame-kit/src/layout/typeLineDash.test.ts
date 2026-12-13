import { describe, expect, it } from "vitest";

import {
  layOutTypeLineDash,
  splitTypeLine,
  typeLineDashWidth,
} from "./typeLineDash.js";

describe("splitTypeLine", () => {
  it("cuts a line at its dash, dropping the spaces around it", () => {
    expect(splitTypeLine("Legendary Creature — Elf Druid")).toEqual({
      types: "Legendary Creature",
      subtypes: "Elf Druid",
    });
  });

  it("cuts only at the first dash", () => {
    expect(splitTypeLine("Creature — Elf — Druid")).toEqual({
      types: "Creature",
      subtypes: "Elf — Druid",
    });
  });

  it("leaves a line with no dash alone", () => {
    expect(splitTypeLine("Instant")).toBeUndefined();
    expect(splitTypeLine("Creature - Elf")).toBeUndefined();
  });

  it("leaves a line with nothing on one side of its dash alone", () => {
    expect(splitTypeLine("— Elf")).toBeUndefined();
    expect(splitTypeLine("Creature — ")).toBeUndefined();
  });
});

describe("typeLineDashWidth", () => {
  it("reaches as far as the image furthest right", () => {
    expect(
      typeLineDashWidth([
        { x: 0, width: 11 },
        { x: 11, width: 11 },
      ]),
    ).toBe(22);
  });

  it("is never negative", () => {
    expect(typeLineDashWidth([{ x: -20, width: 11 }])).toBe(0);
  });
});

describe("layOutTypeLineDash", () => {
  it("sets the dash a space past the types and the subtypes a space past it", () => {
    expect(
      layOutTypeLineDash({
        left: 100,
        typesWidth: 300,
        spaceWidth: 20,
        dashWidth: 22,
        subtypesWidth: 150,
      }),
    ).toEqual({ dashX: 420, subtypesX: 462, width: 512 });
  });

  it("starts the dash on a whole px", () => {
    const { dashX, subtypesX } = layOutTypeLineDash({
      left: 100,
      typesWidth: 300.4,
      spaceWidth: 20,
      dashWidth: 22,
      subtypesWidth: 150,
    });
    expect(dashX).toBe(420);
    expect(subtypesX).toBe(462);
  });
});

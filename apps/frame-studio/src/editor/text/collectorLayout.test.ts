import { describe, expect, it } from "vitest";

import {
  defaultCollectorInfoLines,
  retroCollectorInfoLines,
} from "@cardanvil/frame-kit";

import { type MeasureRun, layoutCollectorInfo } from "./collectorLayout.js";

/** Every character 10 px wide, plus its letter spacing. */
const measure: MeasureRun = (text, _size, _face, letterSpacing) =>
  text.length * (10 + letterSpacing);

const box = { x: 100, y: 1000, width: 2000, fontSize: 40 };

const values = {
  rarity: "R",
  cardNumber: "0279",
  creatorName: "Proxy Maker",
  setCode: "SET",
  language: "EN",
  artist: "Artist Name",
};

describe("layoutCollectorInfo", () => {
  it("lays the default lines out on two lines, fontSize × 1.5 apart", () => {
    const runs = layoutCollectorInfo(
      defaultCollectorInfoLines,
      box,
      values,
      measure,
    );
    const texts = runs.map((run) => run.text);
    expect(texts).toEqual([
      "R",
      "0279",
      "Proxy Maker",
      "SET",
      "•",
      "EN",
      "a",
      "Artist Name",
    ]);
    const first = runs.find((run) => run.text === "R");
    const set = runs.find((run) => run.text === "SET");
    expect(first?.midY).toBe(1000 + 30);
    expect(set?.midY).toBe(1000 + 30 + 60);
    expect(first?.x).toBe(100);
    expect(set?.x).toBe(100);
  });

  it("follows each element by its own spacing, or the line's", () => {
    const runs = layoutCollectorInfo(
      defaultCollectorInfoLines,
      box,
      values,
      measure,
    );
    // "R" is 10 wide and spaced 34 after; the number follows.
    expect(runs[1]?.x).toBe(100 + 10 + 34);
    expect(runs[1]?.letterSpacing).toBe(8);
  });

  it("starts the creator name no further left than the artist symbol", () => {
    const runs = layoutCollectorInfo(
      defaultCollectorInfoLines,
      box,
      values,
      measure,
    );
    const symbol = runs.find((run) => run.text === "a");
    const creator = runs.find((run) => run.text === "Proxy Maker");
    expect(creator?.x).toBe(symbol?.x);
  });

  it("skips an element with no value, and the space after it", () => {
    const runs = layoutCollectorInfo(
      defaultCollectorInfoLines,
      box,
      { ...values, rarity: "" },
      measure,
    );
    expect(runs[0]?.text).toBe("0279");
    expect(runs[0]?.x).toBe(100);
  });

  it("centres a centred line, without the space after its last element", () => {
    const runs = layoutCollectorInfo(
      retroCollectorInfoLines,
      box,
      values,
      measure,
    );
    const artist = runs[0];
    expect(artist?.text).toBe("Illus. Artist Name");
    const width = "Illus. Artist Name".length * 10;
    expect(artist?.x).toBe(100 + (2000 - width) / 2);
    expect(artist?.fontSizePt).toBe(40 * 1.5);
    expect(artist?.face).toEqual({ kind: "line", family: "MPlantin" });
  });

  it("offsets and sizes the dot separator by its own fields", () => {
    const runs = layoutCollectorInfo(
      defaultCollectorInfoLines,
      box,
      values,
      measure,
    );
    const dot = runs.find((run) => run.text === "•");
    expect(dot?.fontSizePt).toBeCloseTo(40 * 1.9);
    expect(dot?.midY).toBe(1000 + 90 + 5);
    expect(dot?.face).toEqual({ kind: "mana" });
  });

  it("scales the box's tracking with each run's size", () => {
    const runs = layoutCollectorInfo(
      [{ elements: [{ type: "artist", fontSizeMultiplier: 2 }] }],
      { ...box, letterSpacing: 4 },
      values,
      measure,
    );
    expect(runs[0]?.letterSpacing).toBe(8);
  });
});

import { describe, expect, it } from "vitest";

import type { FrameAssets } from "../schema/frameAssets.js";
import { isSnowCard, withSnowFrames } from "./snow.js";

const assets: FrameAssets = {
  base: { u: "u", m: "m", c: "c", l: "l" },
  land: { u: "land/u", m: "land/m" },
  nyx: { u: "nyx/u" },
  crown: { base: { u: "crown/u" }, nyxInsert: { u: "insert/u" } },
  snow: { u: "snow/u", l: "snow/l" },
  snowLand: { u: "snow/land/u" },
};

describe("isSnowCard", () => {
  it.each([
    "Snow Creature — Giant Wizard",
    "Legendary Snow Land",
    "Basic Snow Land — Island",
    "snow artifact",
  ])("takes %s for one", (typeLine) => {
    expect(isSnowCard(typeLine)).toBe(true);
  });

  it.each(["Creature — Yeti", "Creature — Snow Yeti", "Snowman Artifact", ""])(
    "doesn't take %j for one",
    (typeLine) => {
      expect(isSnowCard(typeLine)).toBe(false);
    },
  );
});

describe("withSnowFrames", () => {
  it("puts a snow card's frames in place of the ordinary ones", () => {
    const drawn = withSnowFrames(assets, "Snow Creature — Giant");
    // A color with no snow frame keeps its own.
    expect(drawn.base).toEqual({ u: "snow/u", m: "m", c: "c", l: "snow/l" });
    expect(drawn.land).toEqual({ u: "snow/land/u", m: "land/m" });
  });

  it("draws a snow enchantment as snow, not as starry", () => {
    const drawn = withSnowFrames(assets, "Legendary Snow Enchantment");
    expect(drawn.nyx).toBeUndefined();
    expect(drawn.crown).toEqual({ base: { u: "crown/u" } });
  });

  it("leaves everything else alone", () => {
    const { snow: _snow, snowLand: _snowLand, ...plain } = assets;
    expect(withSnowFrames(assets, "Creature — Giant")).toBe(assets);
    expect(withSnowFrames(assets, "Snow Creature — Giant", false)).toBe(assets);
    expect(withSnowFrames(plain, "Snow Creature — Giant")).toBe(plain);
  });
});

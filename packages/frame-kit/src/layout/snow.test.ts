import { describe, expect, it } from "vitest";

import type { FrameAssets } from "../schema/frameAssets.js";
import { isSnowCard, usesSnowFrames, withSnowFrames } from "./snow.js";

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

  it("swaps the power and toughness plate where the layout has a snow one", () => {
    const back = { ...assets, pt: { u: "pt/dark/u", m: "pt/dark/m" } };
    expect(withSnowFrames(back, "Snow Creature — Giant").pt).toBe(back.pt);
    const drawn = withSnowFrames(
      { ...back, snowPt: { u: "pt/u" } },
      "Snow Creature — Giant",
    );
    expect(drawn.pt).toEqual({ u: "pt/u", m: "pt/dark/m" });
  });

  it("swaps a basic land's mana symbol", () => {
    const drawn = withSnowFrames(
      { ...assets, basicLandMark: { u: "u" }, snowBasicLandMark: { u: "s/u" } },
      "Basic Snow Land — Island",
    );
    expect(drawn.basicLandMark).toEqual({ u: "s/u" });
  });

  it("gives a snow token one name bar, starry or beside another color", () => {
    const token = {
      ...assets,
      tokenTitle: { u: "bar/u", l: "bar/l" },
      tokenTitlePair: { u: "bar/pair/u" },
      tokenTitleNyx: { u: "bar/nyx/u" },
    };
    const drawn = withSnowFrames(
      { ...token, snowTokenTitle: { u: "bar/snow/u" } },
      "Token Snow Enchantment",
    );
    expect(drawn.tokenTitle).toEqual({ u: "bar/snow/u", l: "bar/l" });
    expect(drawn.tokenTitlePair).toBeUndefined();
    expect(drawn.tokenTitleNyx).toBeUndefined();
    // Without snow bars a snow token keeps those it has.
    expect(withSnowFrames(token, "Token Snow Enchantment").tokenTitleNyx).toBe(
      token.tokenTitleNyx,
    );
  });

  it("leaves everything else alone", () => {
    const { snow: _snow, snowLand: _snowLand, ...plain } = assets;
    expect(withSnowFrames(assets, "Creature — Giant")).toBe(assets);
    expect(withSnowFrames(assets, "Snow Creature — Giant", false)).toBe(assets);
    expect(withSnowFrames(plain, "Snow Creature — Giant")).toBe(plain);
  });
});

describe("usesSnowFrames", () => {
  it("holds for a snow card in a layout with snow frames, the setting on", () => {
    const { snow: _snow, snowLand: _snowLand, ...plain } = assets;
    expect(usesSnowFrames(assets, "Snow Creature — Giant")).toBe(true);
    expect(usesSnowFrames(assets, "Creature — Giant")).toBe(false);
    expect(usesSnowFrames(assets, "Snow Creature — Giant", false)).toBe(false);
    expect(usesSnowFrames(plain, "Snow Creature — Giant")).toBe(false);
  });
});

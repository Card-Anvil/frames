import { describe, expect, it } from "vitest";

import {
  type CardShape,
  LAYERS,
  drawnSectionColors,
  familyFor,
  frameDetailsFor,
  orderColors,
  overlayMasks,
  pinlineColors,
  printedColorOrder,
  selectFrameLayers,
  selectStorybookFrameLayers,
  splitTwoColor,
} from "./frameLayers.js";

const details = (shape: CardShape) => frameDetailsFor(shape);
const layersFor = (shape: CardShape) =>
  selectFrameLayers(frameDetailsFor(shape), { family: familyFor(shape) });
const base = (shape: CardShape) => layersFor(shape).baseFrame;

describe("orderColors", () => {
  it("puts colours in the order cards print them, whatever the input order", () => {
    expect(orderColors(["g", "w", "u"])).toBe("GWU");
    expect(orderColors(["u", "w"])).toBe("WU");
    expect(orderColors(["w", "g"])).toBe("GW");
    expect(orderColors(["u", "g"])).toBe("GU");
    expect(orderColors(["w", "r"])).toBe("RW");
    expect(orderColors(["g", "r", "b", "w"])).toBe("WBRG");
    expect(orderColors([])).toBe("");
  });
});

describe("printedColorOrder", () => {
  it("puts pairs and triples in the order cards print them", () => {
    expect(printedColorOrder("UW")).toBe("WU");
    expect(printedColorOrder("WG")).toBe("GW");
    expect(printedColorOrder("UGW")).toBe("GWU");
    expect(printedColorOrder("WUR")).toBe("URW");
  });

  it("leaves anything else as it came", () => {
    expect(printedColorOrder("W")).toBe("W");
    expect(printedColorOrder("WUBR")).toBe("WUBR");
    expect(printedColorOrder("Gold")).toBe("Gold");
  });
});

describe("frameDetailsFor", () => {
  it("keeps a mono-colour card that colour throughout", () => {
    expect(details({ colors: ["u"] })).toMatchObject({
      background: "U",
      pinlines: "U",
      twins: "U",
      identity: "U",
      isColorless: false,
      isHybrid: false,
    });
  });

  it("gives a two-colour gold card gold plates and split pinlines", () => {
    expect(details({ colors: ["w", "u"] })).toMatchObject({
      background: LAYERS.GOLD,
      pinlines: "WU",
      twins: LAYERS.GOLD,
    });
  });

  it("collapses three or more colours to gold pinlines", () => {
    expect(details({ colors: ["w", "u", "b"] })).toMatchObject({
      background: LAYERS.GOLD,
      pinlines: LAYERS.GOLD,
      twins: LAYERS.GOLD,
    });
  });

  // A coloured artifact keeps the Artifact body and carries its colour in the
  // pinlines — the case the `hasPinlineMask` fallback exists for.
  it("puts an artifact body under coloured pinlines", () => {
    expect(details({ colors: ["r"], isArtifact: true })).toMatchObject({
      background: LAYERS.ARTIFACT,
      pinlines: "R",
      twins: "R",
    });
  });

  it("gives a colourless artifact artifact pinlines and plates", () => {
    expect(details({ isArtifact: true })).toMatchObject({
      background: LAYERS.ARTIFACT,
      pinlines: LAYERS.ARTIFACT,
      twins: LAYERS.ARTIFACT,
    });
  });

  it("overrides the body for a vehicle but keeps its colour", () => {
    expect(details({ colors: ["w"], isVehicle: true })).toMatchObject({
      background: LAYERS.VEHICLE,
      pinlines: "W",
      twins: "W",
    });
  });

  // Devoid: coloured by identity, framed colourless. Multicolour devoid keeps
  // gold plates over the colourless body.
  it("frames a mono devoid card colourless while staying coloured", () => {
    expect(details({ colors: ["b"], isDevoid: true })).toMatchObject({
      identity: "B",
      pinlines: "B",
      isColorless: true,
    });
  });

  it("gives multicolour devoid gold plates", () => {
    expect(details({ colors: ["u", "r"], isDevoid: true })).toMatchObject({
      background: LAYERS.GOLD,
      twins: LAYERS.GOLD,
      isColorless: true,
    });
  });

  it("makes a truly colourless card colourless throughout", () => {
    expect(details({ isColorless: true })).toMatchObject({
      background: LAYERS.COLORLESS,
      pinlines: LAYERS.COLORLESS,
      twins: LAYERS.COLORLESS,
      isColorless: true,
    });
  });

  it("gives a hybrid pair land-coloured twins", () => {
    expect(details({ colors: ["w", "u"], isHybrid: true })).toMatchObject({
      pinlines: "WU",
      twins: LAYERS.LAND,
      isHybrid: true,
    });
  });

  // Hybrid is only meaningful for exactly two colours.
  it("ignores the hybrid flag outside two colours", () => {
    expect(details({ colors: ["w"], isHybrid: true }).isHybrid).toBe(false);
    expect(details({ colors: ["w", "u", "b"], isHybrid: true }).isHybrid).toBe(
      false,
    );
  });

  it("carries a land's colour in its identity, not its background", () => {
    expect(details({ colors: ["g"], isLand: true })).toMatchObject({
      background: LAYERS.LAND,
      identity: "G",
    });
  });
});

describe("pinlineColors", () => {
  const pinlinesOf = (shape: CardShape) =>
    pinlineColors(details(shape).pinlines);

  it("splits a two-colour pair in printed order", () => {
    expect(pinlinesOf({ colors: ["r", "b"] })).toEqual(["b", "r"]);
    expect(pinlinesOf({ colors: ["w", "g"] })).toEqual(["g", "w"]);
    expect(pinlinesOf({ colors: ["b", "r"], isHybrid: true })).toEqual([
      "b",
      "r",
    ]);
  });

  it("keeps a coloured artifact's and land's colours", () => {
    expect(pinlinesOf({ colors: ["b"], isArtifact: true })).toEqual(["b"]);
    expect(pinlinesOf({ colors: ["b", "g"], isLand: true })).toEqual([
      "b",
      "g",
    ]);
  });

  it("makes everything else one token", () => {
    expect(pinlinesOf({ colors: ["w", "u", "b"] })).toEqual(["m"]);
    expect(pinlinesOf({ colors: [], isArtifact: true })).toEqual(["a"]);
    expect(pinlinesOf({ colors: [] })).toEqual(["c"]);
    expect(pinlinesOf({ colors: [], isLand: true })).toEqual(["l"]);
  });
});

describe("selectFrameLayers", () => {
  it("renders a mono card as one base frame with no overlays", () => {
    const layers = layersFor({ colors: ["r"] });
    expect(layers.baseFrame).toEqual({ family: "base", color: "r" });
    expect(layers.overlays).toBeUndefined();
  });

  it("splits a two-colour gold card's pinlines and text box", () => {
    const layers = layersFor({ colors: ["w", "u"] });
    expect(layers.baseFrame).toEqual({ family: "base", color: "m" });
    expect(layers.overlays?.map((o) => [o.frame.color, o.mask])).toEqual([
      ["w", "pinlines"],
      ["u", "pinlines"],
      ["w", "rules"],
      ["u", "rules"],
    ]);
    // Only the right-hand colour is half-masked.
    expect(
      layers.overlays?.filter((o) => o.secondaryMask === "rightHalf"),
    ).toHaveLength(2);
  });

  it("renders a two-colour hybrid as two halves under a colourless wash", () => {
    const layers = layersFor({ colors: ["b", "g"], isHybrid: true });
    expect(layers.baseFrame).toEqual({ family: "base", color: "b" });
    expect(layers.overlays).toEqual([
      {
        frame: { family: "base", color: "g" },
        mask: "rightHalf",
        preserveAlpha: true,
      },
      {
        frame: { family: "base", color: "c2" },
        mask: "titleAndType",
        preserveAlpha: true,
      },
    ]);
  });

  it("honours a layout that only washes the title", () => {
    const layers = selectFrameLayers(
      frameDetailsFor({ colors: ["b", "g"], isHybrid: true }),
      { hybridTitleMask: "title" },
    );
    expect(layers.overlays?.[1]?.mask).toBe("title");
  });

  it("draws a land from the land family in its own colour", () => {
    expect(base({ colors: ["g"], isLand: true })).toEqual({
      family: "land",
      color: "g",
    });
  });

  // There is no colourless land in the land family; it lives in `base`.
  it("falls a colourless land back to the base family", () => {
    expect(base({ isLand: true })).toEqual({ family: "base", color: "l" });
  });

  it("draws an enchantment from the nyx family", () => {
    expect(base({ colors: ["w"], isEnchantment: true })).toEqual({
      family: "nyx",
      color: "w",
    });
  });

  // Nyx ships no vehicle art, so a nyx vehicle takes the artifact frame.
  it("substitutes artifact art for a nyx vehicle", () => {
    expect(
      base({ colors: ["w"], isVehicle: true, isEnchantment: true }),
    ).toEqual({
      family: "nyx",
      color: "a",
    });
  });

  it("keeps a coloured artifact on the artifact body by default", () => {
    expect(base({ colors: ["r"], isArtifact: true })).toEqual({
      family: "base",
      color: "a",
    });
  });

  // Without a pinlines mask the colour overlay can never draw, so the base
  // falls back to the colour rather than losing it.
  it("falls a coloured artifact back to its colour with no pinlines mask", () => {
    const layers = selectFrameLayers(
      frameDetailsFor({ colors: ["r"], isArtifact: true }),
      { hasPinlineMask: false },
    );
    expect(layers.baseFrame).toEqual({ family: "base", color: "r" });
  });

  it("halves a two-colour card's base when there is no pinlines mask", () => {
    const layers = selectFrameLayers(frameDetailsFor({ colors: ["w", "u"] }), {
      hasPinlineMask: false,
    });
    expect(layers.baseFrame).toEqual({ family: "base", color: "w" });
    expect(layers.overlays).toEqual([
      {
        frame: { family: "base", color: "u" },
        mask: "rightHalf",
        preserveAlpha: true,
      },
    ]);
  });

  // Retro: no pinlines mask, but its `sectionColors` keep gold cards gold.
  it("keeps a two-colour card on gold when sectionColors decides the base", () => {
    const layers = selectFrameLayers(frameDetailsFor({ colors: ["w", "u"] }), {
      hasPinlineMask: false,
      sectionColors: { base: "m" },
    });
    expect(layers.baseFrame).toEqual({ family: "base", color: "m" });
    expect(layers.overlays?.some((o) => o.mask === "rightHalf")).not.toBe(true);
  });

  // Any rule may decide a hybrid's base, unless its `when` says `hybrid: false`.
  it("draws a two-colour hybrid on the base sectionColors decided", () => {
    const layers = selectFrameLayers(
      frameDetailsFor({ colors: ["w", "u"], isHybrid: true }),
      { hasPinlineMask: false, sectionColors: { base: "m" } },
    );
    expect(layers.baseFrame).toEqual({ family: "base", color: "m" });
    expect(layers.overlays?.some((o) => o.mask === "rightHalf")).not.toBe(true);
  });

  it("halves the base between a pair sectionColors decided, lands too", () => {
    for (const [shape, family] of [
      [{ colors: ["w", "u"] }, "base"],
      [{ colors: ["w", "u"], isDevoid: true }, "base"],
      [{ colors: ["w", "u"], isLand: true }, "land"],
    ] satisfies [CardShape, string][]) {
      const layers = selectFrameLayers(frameDetailsFor(shape), {
        family: familyFor(shape),
        hasPinlineMask: false,
        sectionColors: { base: ["w", "u"] },
      });
      expect(layers.baseFrame).toEqual({ family, color: "w" });
      expect(layers.overlays?.[0]).toEqual({
        frame: { family, color: "u" },
        mask: "rightHalf",
        preserveAlpha: true,
      });
    }
  });

  it("keeps three or more colours on gold when there is no pinlines mask", () => {
    const layers = selectFrameLayers(
      frameDetailsFor({ colors: ["w", "u", "b"] }),
      { hasPinlineMask: false },
    );
    expect(layers.baseFrame).toEqual({ family: "base", color: "m" });
  });
});

describe("selectFrameLayers for a devoid card", () => {
  const blue = { ...details({ colors: ["u"] }), devoid: "U" };
  const hasDevoidFrames = true;

  it("draws the frame of its color, whole", () => {
    expect(selectFrameLayers(blue, { hasDevoidFrames })).toEqual({
      baseFrame: { family: "devoid", color: "u" },
    });
    expect(
      selectFrameLayers(
        { ...details({ colors: ["b", "g"] }), devoid: LAYERS.GOLD },
        { hasDevoidFrames },
      ),
    ).toEqual({ baseFrame: { family: "devoid", color: "m" } });
  });

  it("halves the frame of a hybrid pair, under bars of neither color", () => {
    const pair = { ...details({ colors: [] }), devoid: "GU" };
    const bars = (color: "c2" | "l") => ({
      baseFrame: { family: "devoid", color: "g" },
      overlays: [
        {
          frame: { family: "devoid", color: "u" },
          mask: "rightHalf",
          preserveAlpha: true,
        },
        {
          frame: { family: "base", color },
          mask: "titleAndType",
          preserveAlpha: true,
        },
      ],
    });
    expect(selectFrameLayers(pair, { hasDevoidFrames })).toEqual(bars("c2"));
    expect(
      selectFrameLayers(pair, {
        hasDevoidFrames,
        sectionColors: { titleAndType: "l" },
      }),
    ).toEqual(bars("l"));
  });

  it("draws the frame of its colors where the layout ships none", () => {
    expect(selectFrameLayers(blue).baseFrame).toEqual({
      family: "base",
      color: "u",
    });
  });

  it("has the colorless crown, banner and plate unless a rule says", () => {
    const layers = selectFrameLayers(blue, { hasDevoidFrames });
    expect(drawnSectionColors(layers, { crown: "a" })).toEqual({
      crown: "a",
      nickname: "c",
      pt: "c",
    });
    expect(drawnSectionColors(selectFrameLayers(blue), {})).toEqual({});
  });
});

describe("selectStorybookFrameLayers", () => {
  const storybook = (shape: CardShape, adventureColors: string) =>
    selectStorybookFrameLayers(frameDetailsFor(shape), adventureColors, {
      family: familyFor(shape),
    });
  const pages = (layers: ReturnType<typeof storybook>) =>
    layers.overlays?.map((o) => [o.frame.color, o.mask]);

  it("draws a card and adventure of one colour as the one frame", () => {
    const layers = storybook({ colors: ["r"] }, "R");
    expect(layers.baseFrame).toEqual({ family: "base", color: "r" });
    expect(layers.overlays).toBeUndefined();
  });

  it("colours the left page by an adventure of another colour", () => {
    const layers = storybook({ colors: ["g"] }, "W");
    expect(layers.baseFrame).toEqual({ family: "base", color: "g" });
    expect(pages(layers)).toEqual([["w", "adventureRules"]]);
  });

  it("fades a two-colour adventure across the left page", () => {
    expect(pages(storybook({ colors: ["g"] }, "WU"))).toEqual([
      ["w", "adventureRules"],
      ["u", "adventureRulesRight"],
    ]);
  });

  it("puts a three-colour adventure on gold", () => {
    expect(pages(storybook({ colors: ["g"] }, "WUB"))).toEqual([
      ["m", "adventureRules"],
    ]);
  });

  // Kellan, Inquisitive Prodigy: the base is halved so the frame's pinlines
  // split, gold goes over the bars and page edges, and both pages fade their
  // two colours.
  it("halves a two-colour gold card under gold bars and wings", () => {
    const layers = storybook({ colors: ["g", "u"] }, "GU");
    expect(layers.baseFrame).toEqual({ family: "base", color: "g" });
    expect(pages(layers)).toEqual([
      ["u", "rightHalf"],
      ["m", "titleAndType"],
      ["m", "wings"],
      ["g", "rules"],
      ["u", "rulesRight"],
      ["g", "adventureRules"],
      ["u", "adventureRulesRight"],
    ]);
  });

  // The halves run into the left page, so a one-colour adventure in the base
  // colour still repaints it.
  it("repaints a halved card's left page in its adventure's colour", () => {
    expect(pages(storybook({ colors: ["b", "g"] }, "B"))).toEqual([
      ["g", "rightHalf"],
      ["m", "titleAndType"],
      ["m", "wings"],
      ["b", "rules"],
      ["g", "rulesRight"],
      ["b", "adventureRules"],
    ]);
  });

  // The hybrid halves run into both pages, so even a page in the base colour
  // is painted over.
  it("repaints both pages over a hybrid card's halves", () => {
    const layers = storybook({ colors: ["r", "g"], isHybrid: true }, "R");
    expect(layers.baseFrame).toEqual({ family: "base", color: "r" });
    expect(pages(layers)).toEqual([
      ["g", "rightHalf"],
      ["c2", "titleAndType"],
      ["r", "rules"],
      ["g", "rulesRight"],
      ["r", "adventureRules"],
    ]);
  });

  it("draws a coloured artifact in its colour's frame", () => {
    const layers = storybook({ colors: ["r"], isArtifact: true }, "R");
    expect(layers.baseFrame).toEqual({ family: "base", color: "r" });
    expect(layers.overlays).toBeUndefined();
    // One of two colours is drawn as any two-colour card is.
    expect(storybook({ colors: ["g", "u"], isArtifact: true }, "GU")).toEqual(
      storybook({ colors: ["g", "u"] }, "GU"),
    );
  });

  describe("on a frame with pinlines", () => {
    const withPinlines = (shape: CardShape, adventureColors: string) =>
      selectStorybookFrameLayers(frameDetailsFor(shape), adventureColors, {
        family: familyFor(shape),
        hasPinlineMask: true,
      });
    const overlaid = (layers: ReturnType<typeof withPinlines>) =>
      layers.overlays?.map((o) => [o.frame.color, o.mask, o.secondaryMask]);

    it("keeps a two-colour card's gold frame, under split pinlines", () => {
      const layers = withPinlines({ colors: ["g", "u"] }, "GU");
      expect(layers.baseFrame).toEqual({ family: "base", color: "m" });
      expect(overlaid(layers)).toEqual([
        ["g", "pinlines", undefined],
        ["u", "pinlines", "rightHalf"],
        ["g", "rules", undefined],
        ["u", "rulesRight", undefined],
        ["g", "adventureRules", undefined],
        ["u", "adventureRulesRight", undefined],
      ]);
    });

    it("keeps a coloured artifact's frame, its book in its colour", () => {
      const layers = withPinlines({ colors: ["r"], isArtifact: true }, "R");
      expect(layers.baseFrame).toEqual({ family: "base", color: "a" });
      expect(overlaid(layers)).toEqual([
        ["r", "pinlines", undefined],
        ["r", "titleAndType", undefined],
        ["r", "wings", undefined],
        ["r", "rules", undefined],
        ["r", "adventureRules", undefined],
      ]);
    });

    it("draws the whole book in the colour a rule gives the text box", () => {
      const layers = selectStorybookFrameLayers(
        frameDetailsFor({ colors: ["g", "w"], isHybrid: true }),
        "GW",
        {
          hasPinlineMask: true,
          sectionColors: { rules: "l", titleAndType: "l" },
        },
      );
      expect(layers.baseFrame).toEqual({ family: "base", color: "g" });
      expect(overlaid(layers)).toEqual([
        ["w", "rightHalf", undefined],
        ["l", "titleAndType", undefined],
        ["l", "wings", undefined],
        ["l", "rules", undefined],
        ["l", "adventureRules", undefined],
      ]);
    });

    it("draws a two-colour spell's own bars gold, or gray for hybrid", () => {
      const bars = (isAdventureHybrid: boolean, colors = "RW") =>
        selectStorybookFrameLayers(frameDetailsFor({ colors: ["r"] }), colors, {
          hasPinlineMask: true,
          hasAdventureTitleMask: true,
          isAdventureHybrid,
        })
          .overlays?.filter((o) => o.mask.startsWith("adventure"))
          .map((o) => `${o.frame.color} ${o.mask}`);
      const inset = ["r adventureRules", "w adventureRulesRight"];
      expect(bars(false)).toEqual([...inset, "m adventureTitleAndType"]);
      expect(bars(true)).toEqual([...inset, "l adventureTitleAndType"]);
      // One color, or three, is the whole inset's.
      expect(bars(false, "W")).toEqual(["w adventureRules"]);
      expect(bars(false, "WUB")).toEqual(["m adventureRules"]);
    });

    it("draws a card and adventure of one colour as the one frame", () => {
      expect(withPinlines({ colors: ["r"] }, "R").overlays).toBeUndefined();
    });
  });

  it("gives a colourless adventure the card's colours", () => {
    expect(storybook({ colors: ["u"] }, "").overlays).toBeUndefined();
  });
});

describe("overlayMasks", () => {
  const second = { mask: "rules", secondaryMask: "rightHalf" } as const;

  it("fades a text box's second colour through the layout's own mask", () => {
    expect(overlayMasks(second, { rulesRight: "column" })).toEqual({
      mask: "rulesRight",
    });
  });

  it("halves it at the middle of the sheet without one", () => {
    expect(overlayMasks(second, {})).toEqual(second);
    expect(overlayMasks(second, undefined)).toEqual(second);
  });

  it("leaves the first colour, and any other section, alone", () => {
    const masks = { rulesRight: "column" };
    expect(overlayMasks({ mask: "rules" }, masks)).toEqual({ mask: "rules" });
    const pinlines = { ...second, mask: "pinlines" } as const;
    expect(overlayMasks(pinlines, masks)).toEqual(pinlines);
  });
});

describe("splitTwoColor", () => {
  it("splits a two-colour combo", () => {
    expect(splitTwoColor("WU")).toEqual(["w", "u"]);
  });

  it("rejects anything that is not two colour letters", () => {
    for (const value of ["W", "WUB", "Gold", "Artifact", ""]) {
      expect(splitTwoColor(value)).toBeNull();
    }
  });
});

describe("familyFor", () => {
  it("prefers nyx over land for an enchantment land", () => {
    expect(familyFor({ isLand: true, isEnchantment: true })).toBe("nyx");
  });

  it("uses land when nyx borders are off", () => {
    expect(familyFor({ isLand: true, isEnchantment: true }, false)).toBe(
      "land",
    );
  });
});

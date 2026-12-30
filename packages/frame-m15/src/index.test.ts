import { describe, expect, it } from "vitest";

import {
  FrameMetaSchema,
  FrameSchema,
  type LayoutConfig,
  TRANSFORM_ICON_AUTOMATIC,
  TRANSFORM_ICON_NAMES,
} from "@cardanvil/frame-kit";
import { resolveBoxOverrides } from "@cardanvil/frame-kit/layout";

import frameMeta from "../frame.meta.json";
import * as exported from "./index";
import { m15Frame } from "./index";
import * as modalCrownNickname from "./mdfc/regular/crowns/nickname";
import { regularLayoutConfig } from "./regular/config";
import * as regularCrownNickname from "./regular/crowns/nickname";
import * as sagaCrownNickname from "./saga/crowns/nickname";
import * as transformBackCrownNickname from "./transform/regular/back/crowns/nickname";
import * as transformCrownNickname from "./transform/regular/front/crowns/nickname";

describe("M15 frame", () => {
  // The schemas are the contract every frame — built-in or third-party — is
  // held to. Typing a config as `Frame` is not enough: excess keys on a
  // namespace object, for one, type-check but are not valid frame data.
  it("validates against FrameSchema", () => {
    const result = FrameSchema.safeParse(m15Frame);
    // Assert on issues first: a bare success check reports only `false` and
    // hides which field drifted.
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("declares at least one layout", () => {
    expect(Object.keys(m15Frame.config.layouts).length).toBeGreaterThan(0);
  });

  // `LayoutMasksSchema` is a plain object schema, so a mask key it doesn't
  // know is dropped on parse rather than rejected — the frame would keep
  // type-checking and the toggle below would silently do nothing.
  it("keeps both border masks on the normal layout through a parse", () => {
    const parsed = FrameSchema.parse(m15Frame);
    const masks = parsed.config.layouts.normal?.masks;
    expect(masks?.border).toBeDefined();
    expect(masks?.borderFull).toBeDefined();
    expect(masks?.borderFull).not.toBe(masks?.border);
  });

  // The toggle is what selects `borderFull`; without it the mask is unreachable.
  // Two layouts' settings can call a style the same, and one must not take the
  // other's place.
  it("has the layout every style of a layout's own setting names", () => {
    const { layouts, alternateLayouts } = FrameSchema.parse(m15Frame).config;
    const missing = Object.entries(layouts).flatMap(([layout, config]) =>
      Object.values(config.templateSettings ?? {}).flatMap((setting) => {
        const styles =
          setting.type === "select"
            ? setting.options.filter(
                (option) => option !== setting.defaultValue,
              )
            : [];
        const drawn = styles.filter((style) =>
          Object.keys(alternateLayouts?.[style] ?? {}).includes(layout),
        );
        // One that names no layout at all sets something else, such as a color.
        return drawn.length > 0
          ? styles.filter((style) => !drawn.includes(style))
          : [];
      }),
    );
    expect(missing).toEqual([]);
  });

  it("offers the full-border toggle, defaulting to the partial mask", () => {
    // toMatchObject, not toEqual: the assertion is about the toggle's type,
    // label and default — not a ban on further optional fields like helperText.
    expect(m15Frame.templateSettings.useFullBorder).toMatchObject({
      type: "boolean",
      label: "Color Entire Border",
      defaultValue: false,
    });
  });

  // The partial mask leaves the collector strip black, so its text only has to
  // adapt to a light border once the toggle colors the whole ring.
  it("adapts normal's collector text only once the whole ring is colored", () => {
    const { boxes } = m15Frame.config.layouts.normal;
    const color = (useFullBorder: boolean) =>
      resolveBoxOverrides(boxes, {
        border: "light",
        settings: { useFullBorder },
      }).collectorInfo?.color;
    expect(color(false)).toBe("white");
    expect(color(true)).toBe("black");
  });

  it("adapts saga's collector text to any light border", () => {
    const { boxes } = m15Frame.config.layouts.saga;
    const resolved = resolveBoxOverrides(boxes, {
      border: "light",
      settings: { useFullBorder: false },
    });
    expect(resolved.collectorInfo?.color).toBe("black");
  });

  // The vehicle P/T plate is dark and every other plate light, so the P/T
  // text is white on a vehicle alone. The renderer draws black otherwise.
  it.each(["normal", "saga"] as const)(
    "draws %s's P/T white on a vehicle only",
    (layout) => {
      const { boxes } = m15Frame.config.layouts[layout];
      const color = (frameColor: "v" | "a" | "r") =>
        resolveBoxOverrides(boxes, {
          border: "default",
          settings: {},
          frameColor,
        }).pt?.color;
      expect(color("v")).toBe("white");
      expect(color("a")).toBeUndefined();
      expect(color("r")).toBeUndefined();
    },
  );

  // A back's bars and P/T plate are dark, and what is printed on them is white;
  // the text box under them takes black text on either face.
  it.each(["transform", "modal_dfc"] as const)(
    "sets %s's back in white on its dark bars and P/T plate",
    (layout) => {
      const config = m15Frame.config.layouts[layout];
      const { boxes, backBoxes, frameAssets, backFrameAssets } = config;
      expect(boxes.title.color).toBeUndefined();
      expect(backBoxes?.title.color).toBe("white");
      expect(backBoxes?.type.color).toBe("white");
      expect(backBoxes?.pt?.color).toBe("white");
      expect(backBoxes?.rules?.color).toBeUndefined();
      expect(backFrameAssets?.pt?.w).not.toBe(frameAssets.pt?.w);
    },
  );

  // Lessons are drawn with the transform layout, and transforming modal cards
  // with the modal one: each is two frames, cut by these masks.
  it.each(["transform", "modal_dfc"] as const)(
    "gives %s the two halves of a composited front",
    (layout) => {
      const { masks, compositeMasks, compositeFrameAssets } =
        m15Frame.config.layouts[layout];
      expect(masks?.topHalf).toBeDefined();
      expect(compositeMasks?.bottomHalf).toBeDefined();
      expect(compositeFrameAssets?.base.w).toBeDefined();
    },
  );

  it("sets a transform planeswalker's back in white, with any number of abilities", () => {
    const config = m15Frame.config.layouts.transform_planeswalker;
    for (const boxes of [
      config.backBoxes,
      config.backTwoAbilityBoxes,
      config.backTallBoxes,
    ]) {
      expect(boxes?.title.color).toBe("white");
      expect(boxes?.type.color).toBe("white");
    }
    expect(config.boxes.title.color).toBeUndefined();
    expect(config.backTallBoxes?.type.y).toBe(config.tallBoxes?.type.y);
  });

  // Magic Origins prints its planeswalker backs light, with the circle on the
  // left; the app draws a card with this effect from the alternate named for it.
  it("keeps an Origins planeswalker's back light", () => {
    const { layouts, alternateLayouts } = m15Frame.config;
    const origin = alternateLayouts.originpwdfc.transform_planeswalker;
    const { transform_planeswalker: ordinary } = layouts;
    expect(origin.backBoxes?.title.color).toBeUndefined();
    expect(origin.backBoxes?.title.x).toBe(origin.boxes.title.x);
    expect(origin.backFrameAssets?.base.u).not.toBe(
      ordinary.backFrameAssets?.base.u,
    );
    expect(origin.frameAssets).toBe(ordinary.frameAssets);
  });

  // Each half of a split card is drawn in its own colors, through the mask
  // that says which half is the second's.
  it.each(["split", "split_fuse"] as const)(
    "gives %s two halves the same size, side by side",
    (layout) => {
      const { boxes, secondFaceBoxes, masks } = m15Frame.config.layouts[layout];
      expect(masks?.secondFace).toBeDefined();
      expect(boxes.rotation).toBe(90);
      expect(secondFaceBoxes?.rotation).toBe(90);
      for (const name of ["mana", "title", "type", "setSymbol"] as const) {
        expect(secondFaceBoxes?.[name]).toEqual({
          ...boxes[name],
          x: boxes[name].x + 1902,
        });
      }
      expect(secondFaceBoxes?.art?.width).toBe(boxes.firstArt?.width);
      // One art runs behind both windows.
      expect(boxes.art.x + boxes.art.width).toBe(
        (secondFaceBoxes?.art?.x ?? 0) + (secondFaceBoxes?.art?.width ?? 0),
      );
    },
  );

  // The Fuse line prints in a bar of its own under both text boxes.
  it("keeps a Fuse card's rules clear of its bar", () => {
    const { boxes, secondFaceBoxes } = m15Frame.config.layouts.split_fuse;
    const bottom = (box?: { y: number; height: number }) =>
      box ? box.y + box.height : Infinity;
    expect(bottom(boxes.rules)).toBeLessThanOrEqual(boxes.fuse?.y ?? 0);
    expect(bottom(secondFaceBoxes?.rules)).toBeLessThanOrEqual(
      boxes.fuse?.y ?? 0,
    );
    expect(m15Frame.config.layouts.split.boxes.fuse).toBeUndefined();
  });

  // Both halves of a Room read the same way, over one type line.
  it("gives a Room's halves one type line and one reminder", () => {
    const { boxes, secondFaceBoxes, masks } = m15Frame.config.layouts.room;
    expect(boxes.rotation).toBe(90);
    expect(secondFaceBoxes?.rotation).toBe(90);
    expect(secondFaceBoxes).not.toHaveProperty("type");
    expect(boxes.reminder).toBeDefined();
    expect(masks?.secondFace).toBeDefined();
  });

  it("turns the second face of aftermath and flip cards as they print", () => {
    const { aftermath, flip } = m15Frame.config.layouts;
    expect(aftermath.boxes).not.toHaveProperty("rotation");
    expect(aftermath.secondFaceBoxes?.rotation).toBe(270);
    expect(aftermath.secondFaceBoxes?.art).toBeDefined();
    expect(flip.boxes).not.toHaveProperty("rotation");
    expect(flip.secondFaceBoxes?.rotation).toBe(180);
    // A flip card's second creature is a creature too, with a plate of its own.
    expect(flip.secondFaceBoxes?.pt).toBeDefined();
    expect(flip.secondFaceBoxes?.ptImage).toBeDefined();
  });

  // The parts are read down the text box, so none may run into the next.
  it.each(["prototype", "leveler"] as const)(
    "keeps %s's text boxes clear of each other",
    (layout) => {
      const { boxes, rulesParts = [] } = m15Frame.config.layouts[layout];
      const texts = [boxes.rules, ...rulesParts.map((part) => part.rules)]
        .filter((box) => box !== undefined)
        .sort((a, b) => a.y - b.y);
      expect(texts).toHaveLength(rulesParts.length + 1);
      let bottom = 0;
      for (const { y, height } of texts) {
        expect(y).toBeGreaterThanOrEqual(bottom);
        bottom = y + height;
      }
    },
  );

  it("gives each of a leveler's levels a label and a size", () => {
    const { rulesParts = [] } = m15Frame.config.layouts.leveler;
    expect(rulesParts).toHaveLength(2);
    for (const part of rulesParts) {
      expect(part.label).toBeDefined();
      expect(part.pt).toBeDefined();
    }
  });

  it("prints a prototype's cost on a plate, in the prototype's colors", () => {
    const { rulesParts, frameAssets, masks } =
      m15Frame.config.layouts.prototype;
    expect(rulesParts?.[0]?.manaPlate).toBeDefined();
    expect(Object.keys(frameAssets.partCost ?? {}).sort()).toEqual(
      ["a", "b", "c", "g", "l", "m", "r", "u", "w"].sort(),
    );
    expect(masks?.secondFace).toBeDefined();
  });

  // "No Border" cuts the frame with a face's own `noBorder` mask, so one that
  // can color its border and has none would keep it.
  it("can cut the border off every face that has one", () => {
    const missing: string[] = [];
    const check = (value: unknown, path: string) => {
      if (!value || typeof value !== "object") {
        return;
      }
      const names = Object.keys(value);
      if (
        /masks$/i.test(path) &&
        names.includes("border") &&
        !names.includes("noBorder")
      ) {
        missing.push(path);
      }
      for (const [key, child] of Object.entries(value)) {
        check(child, `${path}.${key}`);
      }
    };
    check(m15Frame.config.layouts, "layouts");
    check(m15Frame.config.alternateLayouts, "alternateLayouts");
    expect(missing).toEqual([]);
    expect(m15Frame.templateSettings.useNoBorder.defaultValue).toBe(false);
  });

  // A devoid card's frame is see-through, so its art has to reach behind it.
  it.each(["normal", "modal_dfc"] as const)(
    "ships %s's devoid frames, with the art behind them",
    (layout) => {
      const config = m15Frame.config.layouts[layout];
      expect(Object.keys(config.frameAssets.devoid ?? {}).sort()).toEqual([
        "b",
        "g",
        "m",
        "r",
        "u",
        "w",
      ]);
      expect(config.devoidArt?.height).toBeGreaterThan(config.boxes.art.height);
    },
  );

  // So is a colorless card's, on every layout that has one.
  it.each([
    "normal",
    "normal_planeswalker",
    "saga",
    "saga_creature",
    "transform",
    "modal_dfc",
  ] as const)("runs the art behind %s's colorless frame", (layout) => {
    expect(m15Frame.config.layouts[layout].colorArtOverrides?.c).toEqual({
      x: 238,
      y: 240,
      width: 2784,
      height: 3800,
    });
  });

  it("ships a snow frame for every color a snow card can be", () => {
    const { frameAssets } = m15Frame.config.layouts.normal;
    const colors = ["b", "g", "m", "r", "u", "w"];
    expect(Object.keys(frameAssets.snow ?? {}).sort()).toEqual(
      [...colors, "a", "l"].sort(),
    );
    expect(Object.keys(frameAssets.snowLand ?? {}).sort()).toEqual(colors);
    expect(m15Frame.templateSettings.useSnowFrame.defaultValue).toBe(true);
    expect(regularLayoutConfig.frameAssets.snow).toBeUndefined();
  });

  // Miracle cards are mono-colored or artifacts' colors; every companion is a
  // hybrid of two colors, its crown split between them.
  it("ships the miracle art and the companion crown", () => {
    const { frameAssets } = m15Frame.config.layouts.normal;
    expect(Object.keys(frameAssets.miracle ?? {}).sort()).toEqual(
      ["a", "b", "g", "m", "r", "u", "w"].sort(),
    );
    expect(
      Object.keys(frameAssets.crown?.companionInsert ?? {}).sort(),
    ).toEqual(["b", "g", "r", "u", "w"]);
    expect(regularLayoutConfig.frameAssets.miracle).toBeUndefined();
    expect(m15Frame.templateSettings.useMiracleFrame.defaultValue).toBe(true);
    expect(m15Frame.templateSettings.useCompanionCrown.defaultValue).toBe(true);
  });

  // The crown a card with a nickname gets is its plain crown over the plain
  // banner, in one picture. So it fits only a face that has a banner, and puts
  // the banner and the crown where the picture has them.
  it("has a nickname crown only where a face's crown and banner sit as it was drawn", () => {
    const place = (crown: number[], banner: number[]) => ({ crown, banner });
    const regular = place([217, 221], [377, 575]);
    const doubleFaced = place([217, 223], [377, 575]);
    const drawnFor = new Map([
      [regularCrownNickname.w, regular],
      [sagaCrownNickname.w, place([215, 221], [378, 577])],
      [transformCrownNickname.w, doubleFaced],
      [transformBackCrownNickname.w, doubleFaced],
      [modalCrownNickname.w, doubleFaced],
    ]);
    const { layouts, alternateLayouts } = FrameSchema.parse(m15Frame).config;
    const named = [
      ...Object.entries(layouts),
      ...Object.entries(alternateLayouts ?? {}).flatMap(([style, styled]) =>
        Object.entries(styled).map(
          ([name, layout]) => [`${style}.${name}`, layout] as const,
        ),
      ),
    ];
    const wrong = named.flatMap(([name, layout]) => {
      const backCrown = layout.backCrownConfig ?? layout.crownConfig;
      const faces = [
        ["front", layout.frameAssets, layout.boxes, layout.crownConfig],
        [
          "back",
          layout.backFrameAssets,
          layout.backBoxes ?? layout.boxes,
          backCrown,
        ],
        [
          "saga front",
          layout.sagaFrontFrameAssets,
          layout.sagaFrontBoxes ?? layout.boxes,
          layout.crownConfig,
        ],
        [
          "saga back",
          layout.sagaBackFrameAssets,
          layout.sagaBackBoxes ?? layout.backBoxes ?? layout.boxes,
          backCrown,
        ],
      ] as const;
      return faces.flatMap(([face, assets, boxes, crown]) => {
        const picture = assets?.crown?.nickname?.w;
        if (picture === undefined) {
          return [];
        }
        const drawn = drawnFor.get(picture);
        const fits =
          drawn !== undefined &&
          // Every one of them is drawn over the regular banner.
          assets?.nickname?.w === regularLayoutConfig.frameAssets.nickname?.w &&
          boxes.nicknameTitle !== undefined &&
          crown?.nicknameCrownX === undefined &&
          crown?.nicknameCrownY === undefined &&
          crown?.x === drawn.crown[0] &&
          crown?.y === drawn.crown[1] &&
          layout.nicknameConfig?.x === drawn.banner[0] &&
          layout.nicknameConfig?.y === drawn.banner[1];
        return fits ? [] : [`${name}, ${face}`];
      });
    });
    // A battle's back is a transforming card's, crown and all, but a layout has
    // one `nicknameConfig` and a battle's is its front's, turned. So the plain
    // banner is misplaced on that back, and the crown's own is where it belongs.
    expect(wrong).toEqual(["battle, back"]);
  });

  it("gives a host's crown no banner either", () => {
    const { host, normal } = m15Frame.config.layouts;
    expect(host.frameAssets.crown?.nickname).toBeUndefined();
    expect(host.frameAssets.crown?.base).toBe(normal.frameAssets.crown?.base);
  });

  // A token's crown has no bar under the name for a banner to grow from, so
  // it keeps the plain banner under it.
  it("ships a nickname crown in every color of the crowns it is drawn from", () => {
    const { normal, saga, transform, modal_dfc, token } =
      m15Frame.config.layouts;
    for (const assets of [
      normal.frameAssets,
      saga.frameAssets,
      transform.frameAssets,
      transform.backFrameAssets,
      modal_dfc.frameAssets,
      modal_dfc.backFrameAssets,
    ]) {
      expect(Object.keys(assets?.crown?.nickname ?? {}).sort()).toEqual(
        Object.keys(assets?.crown?.base ?? {}).sort(),
      );
    }
    expect(token.frameAssets.crown?.nickname).toBeUndefined();
    expect(m15Frame.templateSettings.useNicknameCrown.defaultValue).toBe(true);
  });

  // Extended Art takes these settings and has crowns of its own.
  it("keeps the nickname crown's setting out of the settings others spread", () => {
    expect(exported.defaultSettings).not.toHaveProperty("useNicknameCrown");
  });

  // Cards printed before 2018 have no crown. Extended Art has crowns too, so
  // it takes this one with the rest.
  it("offers a switch for the legendary crown, on, to every frame built on it", () => {
    expect(exported.defaultSettings.useLegendaryCrown.defaultValue).toBe(true);
    expect(m15Frame.templateSettings.useLegendaryCrown.defaultValue).toBe(true);
  });

  // A card made by hand names no icon, so each of these layouts offers its own.
  it("lets every layout with transform icons choose between them", () => {
    const layouts: Record<string, LayoutConfig> =
      FrameSchema.parse(m15Frame).config.layouts;
    const choosing = Object.entries(layouts).filter(
      ([, layout]) => layout.templateSettings?.transformIcon,
    );
    expect(choosing.map(([name]) => name).sort()).toEqual([
      "battle",
      "saga_transform",
      "saga_transform_creature",
      "transform",
      "transform_planeswalker",
    ]);
    for (const [name, layout] of choosing) {
      const setting = layout.templateSettings?.transformIcon;
      if (setting?.type !== "select") {
        throw new Error(`${name}: transformIcon is not a select`);
      }
      const icons = [
        layout.frameAssets,
        layout.backFrameAssets,
        layout.sagaFrontFrameAssets,
        layout.sagaBackFrameAssets,
      ].flatMap((assets) => Object.keys(assets?.dfcIconSet ?? {}));
      expect(setting.defaultValue, name).toBe(TRANSFORM_ICON_AUTOMATIC);
      expect(setting.options, name).toEqual([
        TRANSFORM_ICON_AUTOMATIC,
        ...Object.entries(TRANSFORM_ICON_NAMES)
          .filter(([effect]) => icons.includes(effect))
          .map(([, label]) => label),
      ]);
    }
    // A meld card has the one icon, and nothing to choose.
    expect(layouts.meld?.templateSettings?.transformIcon).toBeUndefined();
  });

  // Forest and the rest, and Wastes; a snow basic land has its own.
  it("ships a mana symbol for every basic land", () => {
    const { frameAssets } = m15Frame.config.layouts.normal;
    const colors = ["b", "c", "g", "r", "u", "w"];
    expect(Object.keys(frameAssets.basicLandMark ?? {}).sort()).toEqual(colors);
    expect(Object.keys(frameAssets.snowBasicLandMark ?? {}).sort()).toEqual(
      colors,
    );
    expect(regularLayoutConfig.frameAssets.basicLandMark).toBeUndefined();
    expect(m15Frame.templateSettings.useBasicLandMark.defaultValue).toBe(true);
  });

  it("ships snow frames and name bars for tokens of every size", () => {
    const { layouts, alternateLayouts } = m15Frame.config;
    const colors = ["a", "b", "g", "m", "r", "u", "v", "w"];
    const sizes = [
      layouts.token,
      alternateLayouts.normal.token,
      alternateLayouts.textless.token,
    ];
    for (const { boxes, frameAssets } of sizes) {
      expect(Object.keys(frameAssets.snow ?? {}).sort()).toEqual(colors);
      expect(Object.keys(frameAssets.snowTokenTitle ?? {}).sort()).toEqual(
        colors,
      );
      const { title } = resolveBoxOverrides(boxes, {
        border: "default",
        settings: {},
        frameColor: "u",
        snow: true,
      });
      expect(title.color).toBe("black");
    }
  });

  it("draws every emblem in the one frame, whatever its colors", () => {
    const { layouts, alternateLayouts } = m15Frame.config;
    for (const { frameAssets, boxes } of [
      layouts.emblem,
      alternateLayouts.symbol.emblem,
    ]) {
      expect(new Set(Object.values(frameAssets.base)).size).toBe(1);
      expect(Object.keys(frameAssets.base)).toHaveLength(10);
      expect(boxes).not.toHaveProperty("pt");
    }
    expect(alternateLayouts.symbol.emblem.frameAssets.base.u).not.toBe(
      layouts.emblem.frameAssets.base.u,
    );
  });

  // Card Anvil shrinks the abilities from their box's size to the minimum, 70
  // unless the layout sets one: a box already under it could never shrink.
  it("leaves planeswalker abilities room to shrink", () => {
    const layouts: Record<string, LayoutConfig | undefined> =
      m15Frame.config.layouts;
    const sizes = Object.entries(layouts).flatMap(([name, layout]) =>
      [layout?.boxes, layout?.twoAbilityBoxes, layout?.tallBoxes].flatMap(
        (set) =>
          layout?.planeswalkerConfig && set?.abilities?.fontSize
            ? [
                {
                  name,
                  size: set.abilities.fontSize,
                  min: layout.planeswalkerConfig.minFontSize ?? 70,
                },
              ]
            : [],
      ),
    );
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.filter(({ size, min }) => size <= min)).toEqual([]);
  });

  it("keeps a host and an augment clear of what the strap crosses", () => {
    const { host, augment } = m15Frame.config.layouts;
    for (const layout of [host, augment]) {
      expect(layout.boxes.nicknameTitle).toBeUndefined();
      expect(layout.frameAssets.nickname).toBeUndefined();
    }
    const [trigger, ...above] = augment.rulesParts ?? [];
    expect(above).toHaveLength(2);
    for (const { rules } of above) {
      expect(rules.y + rules.height).toBeLessThanOrEqual(trigger?.rules.y ?? 0);
    }
  });

  it("draws a meld part as a front and what it makes as a back", () => {
    const { meld, transform, meld_planeswalker } = m15Frame.config.layouts;
    expect(meld.boxes.flipsidePt).toBeDefined();
    expect(meld.frameAssets.base).toBe(transform.frameAssets.base);
    // An icon of its own, but for Eldritch Moon's.
    const icons = meld.frameAssets.dfcIconSet;
    expect(Object.keys(icons ?? {}).sort()).toEqual([
      "convertdfc",
      "mooneldrazidfc",
    ]);
    expect(icons?.convertdfc).not.toBe(
      transform.frameAssets.dfcIconSet?.convertdfc,
    );
    // The result has no icon, and the art behind it. Its bars are dark, but a
    // colorless one's.
    expect(meld.backFrameAssets?.dfcIconSet).toBeUndefined();
    expect(meld.backBoxes?.art.height).toBeGreaterThan(
      transform.boxes.art.height,
    );
    const result = (frameColor: "g" | "c") =>
      resolveBoxOverrides(meld.backBoxes ?? meld.boxes, {
        border: "default",
        settings: {},
        frameColor,
        snow: false,
      });
    expect(result("g").title.color).toBe("white");
    expect(result("c").title.color).toBe("black");
    expect(result("c").pt?.color).toBe("black");
    expect(meld_planeswalker.boxes.title.color).toBe("white");
  });

  // Kaldring, the Rimestaff, the back of the one printed double-faced snow
  // card, has the light bars of its front and its name in black.
  it("draws both faces of a double-faced snow card in light snow frames", () => {
    const { transform, modal_dfc } = m15Frame.config.layouts;
    const colors = ["b", "g", "m", "r", "u", "w"];
    for (const layout of [transform, modal_dfc]) {
      for (const assets of [layout.frameAssets, layout.backFrameAssets]) {
        expect(Object.keys(assets?.snow ?? {}).sort()).toEqual(
          [...colors, "a", "l"].sort(),
        );
        expect(Object.keys(assets?.snowLand ?? {}).sort()).toEqual(colors);
      }
      expect(layout.backFrameAssets?.snowPt).toBe(layout.frameAssets.pt);
      const back = (snow: boolean, frameColor: "u" | "v" = "u") =>
        resolveBoxOverrides(layout.backBoxes ?? layout.boxes, {
          border: "default",
          settings: {},
          frameColor,
          snow,
        });
      expect(back(false).title.color).toBe("white");
      expect(back(true).title.color).toBe("black");
      expect(back(true).type.color).toBe("black");
      expect(back(true).pt?.color).toBe("black");
      // A vehicle's plate is dark on a snow card too.
      expect(back(true, "v").pt?.color).toBe("white");
      // The name still starts where the back's name does.
      expect(back(true).title.x).toBe(layout.backBoxes?.title.x);
    }
    // The modal back's bars are its front's on a snow card, the transform
    // back's are cut round a circle of their own.
    expect(modal_dfc.backFrameAssets?.snow).toBe(modal_dfc.frameAssets.snow);
    expect(transform.backFrameAssets?.snow).not.toBe(
      transform.frameAssets.snow,
    );
  });

  // Its other layouts, and the frames built from this one, are other shapes.
  it("keeps the normal devoid frames out of the config others spread", () => {
    expect(regularLayoutConfig.frameAssets.devoid).toBeUndefined();
    expect(
      m15Frame.config.layouts.transform.frameAssets.devoid,
    ).toBeUndefined();
  });

  // Printed modal cards of two hybrid colors have the land gray on their bars,
  // circle and badge, so every one of those needs the land color.
  it("draws a modal hybrid in the land gray", () => {
    const { frameAssets, backFrameAssets, sectionColors } =
      m15Frame.config.layouts.modal_dfc;
    expect(sectionColors).toContainEqual({
      sections: ["titleAndType"],
      color: "l",
      when: { hybrid: true },
    });
    for (const assets of [frameAssets, backFrameAssets]) {
      expect(assets?.base.l).toBeDefined();
      expect(assets?.dfcIconColorSet?.l).toBeDefined();
      expect(assets?.flipside?.l).toBeDefined();
    }
  });

  describe("adventure", () => {
    const { adventure } = m15Frame.config.layouts;

    it("prints in the storybook, on the frame's own pinlines", () => {
      const masks = FrameSchema.parse(m15Frame).config.layouts.adventure?.masks;
      for (const mask of [
        "rules",
        "rulesRight",
        "adventureRules",
        "adventureRulesRight",
        "wings",
        "pinlines",
        "titleAndType",
        "border",
        "borderFull",
      ] as const) {
        expect(masks?.[mask], mask).toBeDefined();
      }
    });

    // A frame left out falls back to one with no book in it.
    it("has a book on every frame it can draw", () => {
      const { frameAssets } = adventure;
      for (const color of ["w", "u", "b", "r", "g", "m", "a", "c", "v", "l"]) {
        expect(frameAssets.base).toHaveProperty(color);
      }
      expect(Object.keys(frameAssets.land ?? {}).sort()).toEqual([
        "b",
        "g",
        "m",
        "r",
        "u",
        "w",
      ]);
      expect(frameAssets.nyx).toBeUndefined();
    });

    it("keeps the adventure on the left page and the card on the right", () => {
      const { insetTitle, insetMana, insetType, insetRules, rules } =
        adventure.boxes;
      // The pages meet at 1633.
      for (const box of [insetTitle, insetMana, insetType, insetRules]) {
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(1633);
      }
      expect(rules?.x).toBeGreaterThan(1633);
    });

    it("draws a hybrid's bars and book in the land gray", () => {
      expect(adventure.sectionColors).toContainEqual({
        sections: ["titleAndType", "rules"],
        color: "l",
        when: { hybrid: true },
      });
    });
  });

  describe("omen and prepare", () => {
    const { omen, prepare } = m15Frame.config.layouts;

    it.each(["omen", "prepare"] as const)(
      "colors the %s inset and the card around it on their own",
      (layout) => {
        const masks = FrameSchema.parse(m15Frame).config.layouts[layout]?.masks;
        for (const mask of [
          "rules",
          "rulesRight",
          "adventureRules",
          "adventureRulesRight",
          "adventureTitleAndType",
          "pinlines",
          "titleAndType",
          "border",
        ] as const) {
          expect(masks?.[mask], mask).toBeDefined();
        }
      },
    );

    // A frame left out falls back to one with no inset in it.
    it.each([omen, prepare])(
      "has an inset on every frame it can draw",
      (layout) => {
        const { frameAssets } = layout;
        for (const color of [
          "w",
          "u",
          "b",
          "r",
          "g",
          "m",
          "a",
          "c",
          "v",
          "l",
        ]) {
          expect(frameAssets.base).toHaveProperty(color);
        }
        expect(frameAssets).not.toHaveProperty("land");
        expect(frameAssets).not.toHaveProperty("nyx");
      },
    );

    it("sets an Omen on the left and a prepared spell on the right", () => {
      // The halves meet at 1632.
      for (const [left, right] of [
        [omen.boxes.insetRules, omen.boxes.rules],
        [prepare.boxes.rules, prepare.boxes.insetRules],
      ]) {
        expect((left?.x ?? 0) + (left?.width ?? 0)).toBeLessThan(1632);
        expect(right?.x).toBeGreaterThan(1632);
      }
    });

    it("stops a prepared spell's rules above the P/T box", () => {
      const { insetRules, ptImage } = prepare.boxes;
      expect((insetRules?.y ?? 0) + (insetRules?.height ?? 0)).toBeLessThan(
        ptImage?.y ?? 0,
      );
    });

    it("offers each layout every style, starting on its own", () => {
      const { layouts, alternateLayouts } = m15Frame.config;
      const own = {
        storybook: "adventure",
        omen: "omen",
        prepare: "prepare",
      } as const;
      const alternates: Record<
        string,
        Record<string, LayoutConfig | undefined> | undefined
      > = alternateLayouts;
      for (const layout of ["adventure", "omen", "prepare"] as const) {
        const { options, defaultValue } =
          layouts[layout].templateSettings.style;
        expect(own[defaultValue]).toBe(layout);
        for (const style of options) {
          const drawn =
            style === defaultValue
              ? layouts[layout]
              : alternates[style]?.[layout];
          expect(drawn?.frameAssets.base, `${layout} as ${style}`).toBe(
            layouts[own[style]].frameAssets.base,
          );
        }
      }
    });
  });

  describe("tokens", () => {
    const { layouts, alternateLayouts } = m15Frame.config;
    const sizes = {
      normal: alternateLayouts.normal.token,
      short: layouts.token,
      textless: alternateLayouts.textless.token,
    };

    it("draws a different frame at every size its setting offers", () => {
      const { options, defaultValue } = layouts.token.templateSettings.size;
      expect([...options].sort()).toEqual(Object.keys(sizes).sort());
      expect(defaultValue).toBe("short");
      const frames = options.map((size) => sizes[size].frameAssets.base.w);
      expect(new Set(frames).size).toBe(options.length);
    });

    it("sets the type line lower and the text shorter at each size", () => {
      const { normal, short, textless } = sizes;
      expect(short.boxes.type.y).toBeGreaterThan(normal.boxes.type.y);
      expect(textless.boxes.type.y).toBeGreaterThan(short.boxes.type.y);
      const bottom = (box?: { y: number; height: number }) =>
        (box?.y ?? 0) + (box?.height ?? 0);
      expect(bottom(short.boxes.rules)).toBe(bottom(normal.boxes.rules));
      expect(textless.boxes.rules).toBeUndefined();
      // The type line clears the P/T plate below it.
      expect(bottom(textless.boxes.type)).toBeLessThan(
        textless.boxes.ptImage?.y ?? 0,
      );
    });

    it("colors a two-color token's type bar apart from its name bar", () => {
      for (const { masks, frameAssets } of Object.values(sizes)) {
        expect(masks?.title).toBeDefined();
        expect(masks?.titleAndType).not.toBe(masks?.title);
        expect(frameAssets.base.c2).toBeDefined();
      }
    });
  });

  describe("classes, cases and transforming sagas", () => {
    const { layouts } = m15Frame.config;

    it("sets the text beside the art, inside the rules mask's column", () => {
      for (const { boxes } of [layouts.class, layouts.case]) {
        const { art, abilities } = boxes;
        expect(abilities?.x).toBeGreaterThan(art.x + art.width - 12);
        expect(boxes.rules).toBeUndefined();
      }
    });

    it("gives a class, and not a case, the bars its levels are set in", () => {
      expect(layouts.class.frameAssets.sectionHeading).toBeDefined();
      expect(layouts.class.sectionConfig.heading).toBeDefined();
      expect(layouts.case.frameAssets).not.toHaveProperty("sectionHeading");
      expect(layouts.case.frameAssets.sectionDivider).toBeDefined();
    });

    it("draws a saga on either face, and the plain face as transform does", () => {
      const config = layouts.saga_transform;
      const { transform } = layouts;
      expect(config.boxes).toEqual(transform.boxes);
      expect(config.backFrameAssets?.base).toBe(
        transform.backFrameAssets?.base,
      );
      const front = config.sagaFrontFrameAssets;
      const back = config.sagaBackFrameAssets;
      expect(front?.base.w).not.toBe(back?.base.w);
      expect(front?.saga?.banner?.w).not.toBe(back?.saga?.banner?.w);
      expect(config.sagaBackBoxes?.title.color).toBe("white");
      expect(config.sagaBackBoxes?.type.color).toBe("white");
    });

    it("keeps a saga's chapters clear of its back's power and toughness", () => {
      const { abilities, flipsidePt } =
        layouts.saga_transform.flipsidePtBoxes ?? {};
      expect((abilities?.y ?? 0) + (abilities?.height ?? 0)).toBeLessThan(
        flipsidePt?.y ?? 0,
      );
    });
  });

  describe("saga creatures", () => {
    const { layouts } = m15Frame.config;

    it("sets the reminder above the art, and the chapters beside it", () => {
      const { art, reminder, abilities, type, keyword } =
        layouts.saga_creature.boxes;
      expect(reminder.x + reminder.width).toBeGreaterThan(
        art.x + art.width / 2,
      );
      expect(reminder.y + reminder.height).toBeLessThan(art.y);
      expect(abilities.y).toBeGreaterThan(reminder.y + reminder.height);
      expect(abilities.y + abilities.height).toBeLessThan(type.y);
      expect(keyword.y).toBeGreaterThan(type.y + type.height);
    });

    it("ships a banner of its own, and one shape for a two-color rules box", () => {
      const { saga_creature: creature, saga } = layouts;
      expect(creature.frameAssets.saga.banner.w).not.toBe(
        saga.frameAssets.saga.banner.w,
      );
      expect(creature.masks).not.toHaveProperty("rulesRight");
      expect(creature.masks.borderFull).toBeDefined();
    });

    it("draws one on either face, and the plain face as transform does", () => {
      const config = layouts.saga_transform_creature;
      expect(config.boxes).toEqual(layouts.transform.boxes);
      expect(config.sagaFrontFrameAssets?.base.w).not.toBe(
        config.sagaBackFrameAssets?.base.w,
      );
      expect(config.sagaBackFrameAssets?.pt).toBe(
        layouts.transform.backFrameAssets?.pt,
      );
      expect(config.sagaBackBoxes?.title.color).toBe("white");
      expect(config.sagaBackBoxes?.type.color).toBe("white");
      expect(config.sagaBackBoxes?.pt?.color).toBe("white");
    });

    it("keeps the chapters clear of the back's power and toughness", () => {
      const { abilities, flipsidePt } =
        layouts.saga_transform_creature.flipsidePtBoxes ?? {};
      expect((abilities?.y ?? 0) + (abilities?.height ?? 0)).toBeLessThan(
        flipsidePt?.y ?? 0,
      );
    });
  });

  describe("battles", () => {
    const { battle, transform } = m15Frame.config.layouts;

    it("reads the front sideways, and the back upright", () => {
      expect(battle.boxes.rotation).toBe(90);
      expect(battle.backBoxes?.rotation).toBeUndefined();
      expect(battle.backBoxes).toEqual(transform.backBoxes);
      expect(battle.backMasks).toEqual(transform.backMasks);
    });

    it("keeps every box on the sheet as it lies on its side", () => {
      for (const box of Object.values(battle.boxes)) {
        // The collector line is measured on the upright sheet.
        if (typeof box !== "object" || box === battle.boxes.collectorInfo) {
          continue;
        }
        if (!("width" in box)) {
          continue;
        }
        expect(box.x + box.width).toBeLessThan(4440);
        expect(box.y + box.height).toBeLessThan(3264);
      }
    });

    it("splits two colors along the card as it is read", () => {
      expect(battle.masks?.rightHalf).toBeDefined();
      expect(battle.backMasks).not.toHaveProperty("rightHalf");
    });

    it("draws a colorless back in the artifact frame", () => {
      const base = battle.backFrameAssets?.base;
      expect(base?.c).toBe(base?.a);
    });
  });

  it("lays a modal planeswalker's abilities out above its badge", () => {
    const config = m15Frame.config.layouts.modal_dfc_planeswalker;
    const reserve = config.planeswalkerConfig?.loyaltyReserve ?? 0;
    for (const boxes of [
      config.boxes,
      config.twoAbilityBoxes,
      config.tallBoxes,
      config.backBoxes,
      config.backTallBoxes,
    ]) {
      const { abilities } = boxes ?? {};
      const bottom = (abilities?.y ?? 0) + (abilities?.height ?? 0);
      // The badge's art starts at 3823.
      expect(bottom - reserve).toBeLessThan(3823);
      expect(boxes?.flipsideType).toBeDefined();
    }
  });

  // Planeswalkers ship no border mask, so no border color ever reaches them.
  it("never restyles the planeswalker's collector text", () => {
    const { boxes } = m15Frame.config.layouts.normal_planeswalker;
    expect(boxes.collectorInfo?.overrides).toBeUndefined();
  });
});

describe("frame.meta.json", () => {
  it("describes this package", () => {
    const meta = FrameMetaSchema.parse(frameMeta);
    expect(meta.export).toBe("m15Frame");
  });

  // Catches a typo in `export` here rather than at packaging time.
  it("names an export that exists", () => {
    const parsed = FrameMetaSchema.parse(frameMeta);
    expect(exported).toHaveProperty(parsed.export);
  });
});

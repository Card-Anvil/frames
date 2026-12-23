import { describe, expect, it } from "vitest";

import {
  FrameMetaSchema,
  FrameSchema,
  type LayoutConfig,
  onBorderTextOverrides,
} from "@cardanvil/frame-kit";
import { resolveBoxOverrides } from "@cardanvil/frame-kit/layout";

import frameMeta from "../frame.meta.json";
import * as exported from "./index";
import { borderlessFrame } from "./index";
import { borderlessOmenTranslucentLayoutConfig } from "./omen/config";
import { borderlessPrepareTranslucentLayoutConfig } from "./prepare/config";

/** Every layout config the frame ships, alternate variants included. */
const everyLayout: [string, LayoutConfig][] = [
  ...Object.entries(borderlessFrame.config.layouts),
  ...Object.entries(borderlessFrame.config.alternateLayouts).flatMap(
    ([variant, layouts]) =>
      Object.entries(layouts).map(
        ([layout, config]): [string, LayoutConfig] => [
          `${variant}.${layout}`,
          config,
        ],
      ),
  ),
];

/** The mask sets a render can pick as the active one (see renderCardToCanvas). */
const ACTIVE_MASK_SETS = [
  "masks",
  "backMasks",
  "creatureMasks",
  "backCreatureMasks",
  "sagaFrontMasks",
  "sagaBackMasks",
  "sagaFrontCreatureMasks",
  "sagaBackCreatureMasks",
] as const;

describe("Borderless frame", () => {
  // The schemas are the contract every frame — built-in or third-party — is
  // held to. Typing a config as `Frame` is not enough: excess keys on a
  // namespace object, for one, type-check but are not valid frame data.
  it("validates against FrameSchema", () => {
    const result = FrameSchema.safeParse(borderlessFrame);
    // Assert on issues first: a bare success check reports only `false` and
    // hides which field drifted.
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("declares at least one layout", () => {
    expect(Object.keys(borderlessFrame.config.layouts).length).toBeGreaterThan(
      0,
    );
  });

  // Collector info sits on the border ring on every layout, and takes the
  // helper's on-border default: black on a light border, outlined once "No
  // Border" cuts the ring away.
  it("gives every layout's collector info the on-border overrides", () => {
    for (const [name, config] of everyLayout) {
      expect(config.boxes.collectorInfo?.overrides, name).toBe(
        onBorderTextOverrides,
      );
    }
  });

  // The renderer only counts the border as gone — and outlines the collector
  // info — where a `noBorder` mask actually cuts it away. So every mask set a
  // render can pick has to ship one, or "No Border" leaves the text bare.
  it("ships a noBorder mask with every mask set", () => {
    for (const [name, config] of everyLayout) {
      for (const key of ACTIVE_MASK_SETS) {
        const masks = config[key];
        if (masks) {
          expect(masks.noBorder, `${name}.${key}`).toBeDefined();
        }
      }
    }
  });

  // The white token title banner is light and every other one dark, so the
  // token title is black on a white token alone.
  it("sets every token title black on a white token only", () => {
    const { layouts, alternateLayouts } = borderlessFrame.config;
    const tokens = {
      token: layouts.token,
      "short.token": alternateLayouts.short.token,
      "textless.token": alternateLayouts.textless.token,
    };
    for (const [name, config] of Object.entries(tokens)) {
      for (const [set, boxes] of Object.entries({
        boxes: config.boxes,
        creatureBoxes: config.creatureBoxes,
      })) {
        if (!boxes) {
          continue;
        }
        const color = (frameColor: "w" | "u" | "c") =>
          resolveBoxOverrides(boxes, {
            border: "default",
            settings: {},
            frameColor,
          }).title.color;
        expect(color("w"), `${name}.${set}`).toBe("black");
        expect(color("u"), `${name}.${set}`).toBe("white");
        expect(color("c"), `${name}.${set}`).toBe("white");
      }
    }
  });
});

describe("Borderless frame's second spells", () => {
  describe("omen and prepare", () => {
    const { omen, prepare } = borderlessFrame.config.layouts;

    it.each(["omen", "prepare"] as const)(
      "colors the %s inset and the card around it on their own",
      (layout) => {
        const masks =
          FrameSchema.parse(borderlessFrame).config.layouts[layout]?.masks;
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
      const { layouts, alternateLayouts } = borderlessFrame.config;
      const own = {
        storybook: "adventure",
        omen: "omen",
        prepare: "prepare",
      } as const;
      const base = {
        storybook: layouts.adventure.frameAssets.base,
        omen: layouts.omen.frameAssets.base,
        prepare: layouts.prepare.frameAssets.base,
        "translucent omen":
          borderlessOmenTranslucentLayoutConfig.frameAssets.base,
        "translucent prepare":
          borderlessPrepareTranslucentLayoutConfig.frameAssets.base,
        inset: layouts.normal.frameAssets.base,
      };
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
            base[style],
          );
        }
      }
    });

    it("gives the see-through styles every color, and white text", () => {
      const { omen, prepare } = borderlessFrame.config.layouts;
      for (const { printed, seeThrough } of [
        { printed: omen, seeThrough: borderlessOmenTranslucentLayoutConfig },
        {
          printed: prepare,
          seeThrough: borderlessPrepareTranslucentLayoutConfig,
        },
      ]) {
        expect(Object.keys(seeThrough.frameAssets.base)).toEqual(
          Object.keys(printed.frameAssets.base),
        );
        expect(seeThrough.masks).toBe(printed.masks);
        expect(seeThrough.boxes.rules?.color).toBe("white");
        expect(seeThrough.boxes.insetRules?.color).toBe("white");
      }
    });
  });
});

describe("Borderless station layout", () => {
  const { normal, normal_station: station } = borderlessFrame.config.layouts;

  // The badges, plate and band tints are picked by the card's P/T color.
  it("has a badge, a plate and a band tint for every P/T color it can pick", () => {
    for (const color of ["w", "u", "b", "r", "g", "m", "a", "c"] as const) {
      expect(station.frameAssets.station?.badge[color], color).toBeDefined();
      expect(station.frameAssets.pt?.[color], color).toBeDefined();
      expect(station.stationConfig?.bandBacking?.colors[color]).toBeDefined();
    }
  });

  // The plate sits inside the last band, which wraps around the P/T box.
  it("puts the P/T plate inside the text box's bottom-right corner", () => {
    const { abilities, pt, ptImage } = station.boxes;
    expect(abilities && pt && ptImage).toBeTruthy();
    if (!abilities || !pt || !ptImage) {
      return;
    }
    expect(ptImage).toEqual({ x: pt.x, y: pt.y });
    expect(pt.y).toBeGreaterThan(abilities.y);
    expect(pt.y + pt.height).toBeLessThan(abilities.y + abilities.height);
    expect(pt.x).toBeLessThan(abilities.x + abilities.width);
  });

  // The column is the rules box's, run out toward the text box's borders as
  // the printed cards set their text.
  it("keeps the regular frame, its masks and the rules column", () => {
    const { abilities } = station.boxes;
    const { rules } = normal.boxes;
    expect(abilities && rules).toBeTruthy();
    if (!abilities || !rules) {
      return;
    }
    expect(station.frameAssets.base).toBe(normal.frameAssets.base);
    expect(station.masks).toBe(normal.masks);
    expect(station.boxes.rules).toBeUndefined();
    expect(abilities).toMatchObject({ x: rules.x, width: rules.width });
    expect(abilities.y).toBeLessThanOrEqual(rules.y);
    expect(abilities.y + abilities.height).toBeGreaterThanOrEqual(
      rules.y + rules.height,
    );
  });
});

describe("the planeswalker's bars", () => {
  // Black's are dark, as most of its printed cards have them; the rest are light.
  it("sets only black's name and type in white", () => {
    const config = borderlessFrame.config.layouts.normal_planeswalker;
    const boxSets = [
      config.boxes,
      config.tallBoxes,
      config.twoAbilityBoxes,
    ].filter((boxes) => boxes !== undefined);
    expect(boxSets).toHaveLength(3);
    for (const boxes of boxSets) {
      const colors = (frameColor: "b" | "u" | "m") => {
        const resolved = resolveBoxOverrides(boxes, {
          border: "default",
          settings: {},
          frameColor,
        });
        return [resolved.title.color, resolved.type.color];
      };
      expect(colors("b")).toEqual(["white", "white"]);
      expect(colors("u")).not.toContain("white");
      expect(colors("m")).not.toContain("white");
    }
  });
});

describe("frame.meta.json", () => {
  it("describes this package", () => {
    const meta = FrameMetaSchema.parse(frameMeta);
    expect(meta.export).toBe("borderlessFrame");
  });

  // Catches a typo in `export` here rather than at packaging time.
  it("names an export that exists", () => {
    const parsed = FrameMetaSchema.parse(frameMeta);
    expect(exported).toHaveProperty(parsed.export);
  });
});

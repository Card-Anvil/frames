import { describe, expect, it } from "vitest";

import type { CardBoxes, LayoutConfig, TextBox } from "../schema/frame.js";
import { DFC_ICON_EFFECTS } from "../schema/frameAssets.js";
import {
  TRANSFORM_ICON_AUTOMATIC,
  TRANSFORM_ICON_NAMES,
  transformIconSetting,
  withTransformIconSetting,
} from "./transformIcon.js";

const bounds = { x: 0, y: 0, width: 10, height: 10 };
const text = { ...bounds, fontSize: 12 } satisfies TextBox;
const boxes: CardBoxes = {
  art: bounds,
  mana: text,
  title: text,
  type: text,
  setSymbol: bounds,
};

describe("TRANSFORM_ICON_NAMES", () => {
  // A card keeps its choice by name, so two icons can't share one, and none
  // can be taken for the default.
  it("names every icon apart from the others and from Automatic", () => {
    const names = DFC_ICON_EFFECTS.map(
      (effect) => TRANSFORM_ICON_NAMES[effect],
    );
    expect(new Set(names).size).toBe(DFC_ICON_EFFECTS.length);
    expect(names).not.toContain(TRANSFORM_ICON_AUTOMATIC);
  });
});

describe("transformIconSetting", () => {
  it("offers Automatic, then each icon the faces have between them", () => {
    const setting = transformIconSetting(
      { sunmoondfc: "/sun.png", convertdfc: "/up.png" },
      { convertdfc: "/down.png", fandfc: "/fan.png" },
      undefined,
    );
    expect(setting).toMatchObject({
      type: "select",
      defaultValue: TRANSFORM_ICON_AUTOMATIC,
      options: ["Automatic", "Triangle", "Sun And Moon", "Fan"],
    });
  });

  // No icon is a default for every card on a frame.
  it("is one card's to choose", () => {
    expect(
      transformIconSetting({ sunmoondfc: "/sun.png", convertdfc: "/up.png" }),
    ).toMatchObject({ cardOnly: true });
  });

  // Chosen from the icons themselves: the front's, where both faces have
  // one. Automatic has no picture, and shows its name.
  it("gives each icon its picture, the first face's that has it", () => {
    const setting = transformIconSetting(
      { sunmoondfc: "/sun.png", convertdfc: "/up.png" },
      { convertdfc: "/down.png", fandfc: "/fan.png" },
    );
    expect(setting?.type === "select" && setting.optionImages).toEqual({
      Triangle: "/up.png",
      "Sun And Moon": "/sun.png",
      Fan: "/fan.png",
    });
  });

  it("is left out where there is nothing to choose between", () => {
    expect(transformIconSetting()).toBeUndefined();
    expect(transformIconSetting(undefined, {})).toBeUndefined();
    expect(transformIconSetting({ originpwdfc: "/spark.png" })).toBeUndefined();
  });
});

describe("withTransformIconSetting", () => {
  const layout: LayoutConfig = {
    boxes,
    frameAssets: {
      base: {},
      dfcIconSet: { convertdfc: "/up.png", sunmoondfc: "/sun.png" },
    },
    backFrameAssets: {
      base: {},
      dfcIconSet: { convertdfc: "/down.png", sunmoondfc: "/moon.png" },
    },
    templateSettings: {
      useNyxBorder: { type: "boolean", label: "Nyx", defaultValue: true },
    },
  };

  it("adds the setting beside the layout's own", () => {
    const { templateSettings } = withTransformIconSetting(layout);
    expect(Object.keys(templateSettings ?? {})).toEqual([
      "useNyxBorder",
      "transformIcon",
    ]);
    expect(templateSettings?.transformIcon).toMatchObject({
      options: ["Automatic", "Triangle", "Sun And Moon"],
    });
  });

  it("reads a Saga's faces too", () => {
    const saga: LayoutConfig = {
      boxes,
      frameAssets: { base: {} },
      sagaFrontFrameAssets: {
        base: {},
        dfcIconSet: { convertdfc: "/up.png" },
      },
      sagaBackFrameAssets: {
        base: {},
        dfcIconSet: { compasslanddfc: "/compass.png" },
      },
    };
    expect(
      withTransformIconSetting(saga).templateSettings?.transformIcon,
    ).toMatchObject({ options: ["Automatic", "Triangle", "Compass"] });
  });

  it("leaves a layout with no icons to choose between as it is", () => {
    const plain: LayoutConfig = { boxes, frameAssets: { base: {} } };
    expect(withTransformIconSetting(plain)).toBe(plain);
  });
});

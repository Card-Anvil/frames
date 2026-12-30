import { describe, expect, it } from "vitest";

import {
  TRANSFORM_ICON_AUTOMATIC,
  TRANSFORM_ICON_NAMES,
} from "../authoring/transformIcon.js";
import type { FrameAssets } from "../schema/frameAssets.js";
import { resolveTransformIcon } from "./transformIcon.js";

const assets: FrameAssets = {
  base: {},
  dfcIcon: "/single.png",
  dfcIconSet: {
    convertdfc: "/triangle.png",
    sunmoondfc: "/sun.png",
    compasslanddfc: "/compass.png",
  },
};

describe("resolveTransformIcon", () => {
  it("draws the icon the card's frame effects name", () => {
    expect(resolveTransformIcon(assets, ["legendary", "sunmoondfc"])).toBe(
      "/sun.png",
    );
  });

  // Most transform cards carry no icon of their own, and a card typed in by
  // hand never does.
  it("draws the triangle on a card that names none", () => {
    expect(resolveTransformIcon(assets, undefined)).toBe("/triangle.png");
    expect(resolveTransformIcon(assets, ["legendary"])).toBe("/triangle.png");
  });

  it("draws the icon the setting names over the card's own", () => {
    expect(
      resolveTransformIcon(
        assets,
        ["sunmoondfc"],
        TRANSFORM_ICON_NAMES.compasslanddfc,
      ),
    ).toBe("/compass.png");
    expect(
      resolveTransformIcon(assets, undefined, TRANSFORM_ICON_NAMES.sunmoondfc),
    ).toBe("/sun.png");
  });

  it("leaves the choice to the card on Automatic, or on no setting", () => {
    for (const chosen of [TRANSFORM_ICON_AUTOMATIC, undefined, "", true]) {
      expect(resolveTransformIcon(assets, ["sunmoondfc"], chosen)).toBe(
        "/sun.png",
      );
    }
  });

  // A choice made on one layout can reach a face that has fewer icons: an
  // Origins planeswalker's has the one.
  it("falls back to the card's own where the face lacks the chosen icon", () => {
    expect(
      resolveTransformIcon(assets, ["sunmoondfc"], TRANSFORM_ICON_NAMES.fandfc),
    ).toBe("/sun.png");
  });

  it("draws the single icon of a layout with no set", () => {
    expect(
      resolveTransformIcon({ dfcIcon: "/single.png" }, ["sunmoondfc"]),
    ).toBe("/single.png");
    expect(
      resolveTransformIcon(
        { dfcIcon: "/single.png" },
        undefined,
        TRANSFORM_ICON_NAMES.sunmoondfc,
      ),
    ).toBe("/single.png");
  });

  it("draws nothing on a face with no icon", () => {
    expect(resolveTransformIcon({}, ["sunmoondfc"])).toBeUndefined();
  });
});

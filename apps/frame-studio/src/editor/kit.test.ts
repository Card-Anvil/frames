import * as appLayout from "@cardanvil/frame-kit/layout";
import { afterEach, describe, expect, it } from "vitest";

import { drawWith, frameKit, kitLayout, missingFrom } from "./kit";

afterEach(() => {
  drawWith(null);
});

describe("the window's frame-kit", () => {
  it("starts as the app's own", () => {
    expect(kitLayout.placementOrigin).toBe(appLayout.placementOrigin);
  });

  it("draws with a repository's, keeps the app's for what it lacks, and goes back", () => {
    const placementOrigin = () => ({ x: 1, y: 2 });
    const kit = { layout: { placementOrigin }, root: {} };
    drawWith(kit);
    expect(kitLayout.placementOrigin).toBe(placementOrigin);
    expect(kitLayout.selectFrameLayers).toBe(appLayout.selectFrameLayers);
    expect(missingFrom(kit)).toContain("layout.selectFrameLayers");
    expect(missingFrom(kit)).not.toContain("layout.placementOrigin");

    drawWith(null);
    expect(kitLayout.placementOrigin).toBe(appLayout.placementOrigin);
    expect(frameKit.SectionColorsSchema).toBeDefined();
  });
});

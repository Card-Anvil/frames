import { describe, expect, it } from "vitest";

import { FrameMetaSchema, FrameSchema } from "@cardanvil/frame-kit";
import { m15Frame } from "@cardanvil/frame-m15";

import frameMeta from "../frame.meta.json";
import * as exported from "./index";
import { oversizedFrame } from "./index";

describe("Oversized frame", () => {
  it("validates against FrameSchema", () => {
    const result = FrameSchema.safeParse(oversizedFrame);
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
  });

  it("draws every layout M15 does", () => {
    expect(oversizedFrame.config.layouts).toEqual(m15Frame.config.layouts);
  });

  it("is an 88 by 126 mm card, which its canvas has room for", () => {
    const { widthMm, heightMm, dpi } = oversizedFrame.config.printSize;
    expect([widthMm, heightMm]).toEqual([88, 126]);
    // As wide on M15's 3264 x 4440 canvas as an ordinary card, and taller.
    const width = (widthMm / 25.4) * dpi;
    const height = (heightMm / 25.4) * dpi;
    expect(width).toBeCloseTo((63 / 25.4) * 1200);
    expect(height).toBeGreaterThan((88 / 25.4) * 1200);
    expect(height).toBeLessThan(4440);
  });

  it("leaves out the setting for full melded cards, which it always draws", () => {
    expect(oversizedFrame.templateSettings).not.toHaveProperty(
      "useFullMeldBack",
    );
    expect(m15Frame.templateSettings).toHaveProperty("useFullMeldBack");
  });
});

describe("frame.meta.json", () => {
  it("is a valid descriptor, for an export of this package", () => {
    const meta = FrameMetaSchema.parse(frameMeta);
    expect(exported).toHaveProperty(meta.export);
  });
});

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

  it("is an 88 by 126 mm card, with the bleed a printer needs around it", () => {
    const { widthMm, heightMm, dpi, bleedTopMm } =
      oversizedFrame.config.printSize;
    expect([widthMm, heightMm]).toEqual([88, 126]);
    // M15's canvas, which this frame has no size of its own in place of.
    const sheet = { width: (3264 / dpi) * 25.4, height: (4440 / dpi) * 25.4 };
    const bleedMm = 0.12 * 25.4;
    expect((sheet.width - widthMm) / 2).toBeGreaterThan(bleedMm);
    expect(bleedTopMm).toBeGreaterThan(bleedMm);
    expect(sheet.height - heightMm - bleedTopMm).toBeGreaterThan(bleedMm);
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

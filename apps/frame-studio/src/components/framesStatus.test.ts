import { describe, expect, it } from "vitest";

import { statusOf } from "./FramesDrawer";

const frame = (errors: number, warnings: number) => ({
  slug: "m15",
  id: "ada/m15",
  name: "M15",
  stale: false,
  layouts: ["normal"],
  private: false,
  errors,
  warnings,
});

describe("statusOf", () => {
  it("puts errors before warnings, and says ready otherwise", () => {
    expect(statusOf(frame(2, 1))).toEqual({
      label: "2 errors",
      palette: "red",
    });
    expect(statusOf(frame(0, 1))).toEqual({
      label: "1 warning",
      palette: "orange",
    });
    expect(statusOf(frame(0, 0))).toEqual({ label: "ready", palette: "green" });
  });
});

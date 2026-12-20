import { describe, expect, it } from "vitest";

import { type CurrentFrame, suggestBump } from "./bump.js";

const frame = (
  id: string,
  layouts: string[],
  isPrivate = false,
): CurrentFrame => ({
  id,
  name: id.split("/").pop() ?? id,
  layouts,
  private: isPrivate,
});

describe("suggestBump", () => {
  const released = [{ id: "ada/m15", layouts: ["normal", "saga"] }];

  it("is minor for the first release", () => {
    expect(suggestBump(null, [frame("ada/m15", ["normal"])])).toEqual({
      bump: "minor",
      reasons: ["This is the first release, with 1 frame."],
    });
  });

  it("is a patch when the same frames and layouts ship", () => {
    expect(
      suggestBump(released, [frame("ada/m15", ["normal", "saga"])]).bump,
    ).toBe("patch");
  });

  it("is minor for a new frame or layout, and ignores private frames", () => {
    const suggested = suggestBump(released, [
      frame("ada/m15", ["normal", "saga", "class"]),
      frame("ada/showcase", ["normal"]),
      frame("ada/draft", ["normal"], true),
    ]);
    expect(suggested).toEqual({
      bump: "minor",
      reasons: ["m15 has a new class layout.", "showcase is new."],
    });
  });

  it("is major when a frame or layout is gone, whatever else is new", () => {
    const suggested = suggestBump(released, [
      frame("ada/m15", ["normal"]),
      frame("ada/showcase", ["normal"]),
    ]);
    expect(suggested.bump).toBe("major");
    expect(suggested.reasons[0]).toBe("m15 no longer has its saga layout.");
    expect(
      suggestBump(released, [frame("ada/m16", ["normal", "saga"])]).reasons[0],
    ).toBe("ada/m15 is gone or renamed: cards made with it won't find it.");
  });
});

import { describe, expect, it } from "vitest";

import { familyFromFile } from "./FontsTab.js";

describe("familyFromFile", () => {
  it("names a family from a font's file, without its weight and style", () => {
    expect(familyFromFile("C:\\fonts\\OldStyle-BoldItalic.woff2")).toBe(
      "Old Style",
    );
    expect(familyFromFile("/fonts/beleren_bold.ttf")).toBe("beleren");
    expect(familyFromFile("MPlantin.otf")).toBe("MPlantin");
    // A file named only for its style keeps that name rather than none.
    expect(familyFromFile("Regular.ttf")).toBe("Regular");
  });
});

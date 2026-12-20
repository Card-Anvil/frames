import { describe, expect, it } from "vitest";

import { visibleLines } from "#/components/changes/DiffView";

import { nextVersion } from "./ReleaseDialog";

describe("nextVersion", () => {
  it("raises the version as release.yml does", () => {
    expect(nextVersion("v1.2.3", "patch")).toBe("v1.2.4");
    expect(nextVersion("v1.2.3", "minor")).toBe("v1.3.0");
    expect(nextVersion("v1.2.3", "major")).toBe("v2.0.0");
    expect(nextVersion(undefined, "minor")).toBe("v0.1.0");
  });
});

describe("visibleLines", () => {
  it("drops Git's headers and the last empty line", () => {
    expect(
      visibleLines(
        "diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n",
      ),
    ).toEqual(["@@ -1 +1 @@", "-a", "+b"]);
  });
});

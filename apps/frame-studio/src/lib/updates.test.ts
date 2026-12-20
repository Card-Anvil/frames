import { describe, expect, it } from "vitest";

import type { UpdatesStatus } from "#/sidecarProtocol";

import { isNewer, planOf, updateCount, updateMessage } from "./updates.js";

const status = (
  over: Partial<UpdatesStatus["frameKit"]> = {},
): UpdatesStatus => ({
  frameKit: {
    installed: "0.11.0",
    latest: "0.11.2",
    notesUrl: null,
    support: "ok",
    latestSupported: true,
    ...over,
  },
  scaffold: {
    managed: true,
    version: 1,
    latest: 2,
    pending: [{ to: 2, summary: "x" }],
  },
  actions: [],
});

describe("updates", () => {
  it("compares versions by number", () => {
    expect(isNewer("0.11.10", "0.11.9")).toBe(true);
    expect(isNewer("0.11.0", "0.11.0")).toBe(false);
    expect(isNewer("1.0.0", "0.99.0")).toBe(true);
  });

  it("plans a frame-kit move only to a newer one this app edits", () => {
    expect(planOf(status()).frameKit).toBe("0.11.2");
    expect(planOf(status({ latestSupported: false })).frameKit).toBeNull();
    expect(planOf(status({ latest: "0.11.0" })).frameKit).toBeNull();
    expect(planOf(status({ latest: null })).frameKit).toBeNull();
  });

  it("counts updates and names them in the commit", () => {
    const plan = planOf(status());
    expect(updateCount(plan, 2)).toBe(4);
    expect(updateMessage(plan)).toBe(
      "Update frame-kit to 0.11.2 and the repository's setup",
    );
    expect(
      updateMessage({ frameKit: null, scaffold: false, actions: true }),
    ).toBe("Update the workflows' actions");
    expect(
      updateMessage({ frameKit: "1.0.0", scaffold: true, actions: true }),
    ).toBe(
      "Update frame-kit to 1.0.0, the repository's setup and the workflows' actions",
    );
  });
});

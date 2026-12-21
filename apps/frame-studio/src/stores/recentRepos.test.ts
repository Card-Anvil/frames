import { beforeEach, describe, expect, it } from "vitest";

import { MAX_RECENT, useRecentRepos } from "./recentRepos";

describe("useRecentRepos", () => {
  // A store outlives a test; start each from its initial state.
  beforeEach(() => {
    useRecentRepos.getState().reset();
  });

  it("puts the folder opened last first, once", () => {
    const { remember } = useRecentRepos.getState();
    remember("C:\\frames\\a");
    remember("C:\\frames\\b");
    remember("c:/Frames/A");
    expect(useRecentRepos.getState().roots).toEqual([
      "c:/Frames/A",
      "C:\\frames\\b",
    ]);
  });

  it("keeps only the newest few", () => {
    for (let i = 0; i < MAX_RECENT + 3; i += 1) {
      useRecentRepos.getState().remember(`/frames/${String(i)}`);
    }
    const { roots } = useRecentRepos.getState();
    expect(roots).toHaveLength(MAX_RECENT);
    expect(roots[0]).toBe(`/frames/${String(MAX_RECENT + 2)}`);
  });

  it("forgets a folder", () => {
    useRecentRepos.getState().remember("/frames/a");
    useRecentRepos.getState().forget("/frames/a");
    expect(useRecentRepos.getState().roots).toEqual([]);
  });
});

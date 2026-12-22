import { describe, expect, it } from "vitest";

import type { AccessibleRepo } from "#/bindings/AccessibleRepo";

import { addedRepos, repoKey, sameRepos } from "./repos";

const repo = (owner: string, name: string): AccessibleRepo => ({
  owner,
  name,
  private: false,
  htmlUrl: `https://github.com/${owner}/${name}`,
});

describe("repoKey", () => {
  it("compares names without case, as GitHub does", () => {
    expect(repoKey(repo("Ada", "Frames"))).toBe(repoKey(repo("ada", "frames")));
  });
});

describe("sameRepos", () => {
  it("ignores order and case", () => {
    expect(
      sameRepos(
        [repo("ada", "frames"), repo("ada", "more")],
        [repo("Ada", "More"), repo("ada", "frames")],
      ),
    ).toBe(true);
  });

  it("sees one given or taken away", () => {
    const one = [repo("ada", "frames")];
    expect(sameRepos(one, [...one, repo("ada", "more")])).toBe(false);
    expect(sameRepos(one, [])).toBe(false);
  });
});

describe("addedRepos", () => {
  it("finds the repositories just given", () => {
    const before = [repo("ada", "frames")];
    const after = [repo("ada", "frames"), repo("ada", "more-frames")];
    expect(addedRepos(before, after)).toEqual([repo("ada", "more-frames")]);
  });

  it("finds none when only the case of a name changed", () => {
    expect(
      addedRepos([repo("ada", "frames")], [repo("Ada", "Frames")]),
    ).toEqual([]);
  });

  it("ignores repositories taken away", () => {
    expect(addedRepos([repo("ada", "frames")], [])).toEqual([]);
  });
});

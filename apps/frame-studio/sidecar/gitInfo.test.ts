import { expect, it } from "vitest";

import { ownerOf } from "./gitInfo.ts";

it("reads the owner of a GitHub remote, over HTTPS or SSH", () => {
  expect(ownerOf("https://github.com/ada/frames.git")).toBe("ada");
  expect(ownerOf("https://github.com/ada/frames")).toBe("ada");
  expect(ownerOf("git@github.com:ada/frames.git")).toBe("ada");
  expect(ownerOf("https://gitlab.com/ada/frames.git")).toBeNull();
});

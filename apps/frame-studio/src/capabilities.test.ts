import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** The main window's capability: what Tauri lets the window do. */
const capability = JSON.parse(
  readFileSync(
    path.join(import.meta.dirname, "../src-tauri/capabilities/default.json"),
    "utf8",
  ),
) as {
  permissions: (string | { identifier: string; allow?: { url: string }[] })[];
};

/** The links `opener:allow-open-url` lets the window open, as Tauri's URL patterns. */
const openable = capability.permissions.flatMap((permission) =>
  typeof permission === "object" &&
  permission.identifier === "opener:allow-open-url"
    ? (permission.allow ?? []).map(({ url }) => url)
    : [],
);

/** Whether `url` matches one of the patterns, `*` matching anything, as Tauri's do. */
const allowed = (url: string) =>
  openable.some((pattern) =>
    new RegExp(
      `^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`,
    ).test(url),
  );

describe("the links the window may open", () => {
  // Granting the command alone allows no link: every button that opens one did nothing.
  it.each([
    "https://github.com/login/device",
    "https://github.com/apps/card-anvil-frame-studio/installations/new",
    "https://github.com/new?name=frames&visibility=private",
    "https://git-scm.com/downloads",
    "https://www.npmjs.com/package/@cardanvil/frame-kit",
    "cardanvil://link-frames?folder=C%3A%5Cframes",
  ])("include %s", (url) => {
    expect(allowed(url)).toBe(true);
  });

  it.each([
    "http://example.com",
    "file:///C:/Windows/System32/cmd.exe",
    "mailto:someone@example.com",
    "ms-settings:privacy",
  ])("don't include %s", (url) => {
    expect(allowed(url)).toBe(false);
  });
});

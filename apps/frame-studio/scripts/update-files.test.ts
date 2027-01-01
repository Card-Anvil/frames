import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  compareVersions,
  FIRST_RELEASE,
  KEY_BEFORE,
  KEY_SINCE,
  PLATFORMS,
  publicKeyId,
  signatureKeyId,
  type UpdateFile,
  updateFiles,
} from "./update-files";

/** The key every copy before FIRST_RELEASE trusts, and a signature it made. */
const KEY_BEFORE_PUBLIC =
  "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDc3MUZCNUQzQUFGNTBEQzYKUldUR0RmV3EwN1VmZHpLVFp4YSszTXppNjJHMEsyT3pXcUZ4eXdzbjRHUnZDZjJUOGlSd05rSkkK";
const SIGNED_BEFORE =
  "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVUR0RmV3EwN1VmZDNkbUtSYURsdnRwVHBMOHhFNzdmYkpQM3hEenlvbWVuWUV3NmROU1hVRUhpSmV4ZlFoVEJ5MVdyNTJTWGdZR3EwWlpqazRGOHYzZVI4dmdtQ3RQeGdNPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4NDMwOTEyCWZpbGU6RnJhbWUgU3R1ZGlvXzAuNi4wX3g2NC1zZXR1cC5leGUJdmVyc2lvbjowLjYuMAp1Z255RWtNdVRjK3JOZk1KOWNlLzV1MStVbHdKVkNPYWt4aW8wcVNJU05tLy8xd1ZDVGJyL0V3K1htWWVMSG1WZVhwQUFzSEV4eGEwd0VZV2cxN2lCdz09Cg==";

/** A signature the key since made. */
const SIGNED_SINCE =
  "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVTampycWVFUWNLMGt6bWdTRk5KaDQ4V1MzYzJSSTVsU051V0U4b1NjcTVmdXVXSU9JWnEzRVBBMGdPRGdIQTBwT1BKdGoxMEEvaFMwVU5mRVFJUFZxcG1ObjBiOEJva3dnPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4ODM4OTA2CWZpbGU6c2FtcGxlLnR4dApFR2dwY3cxY0htTzVBR2VJazBveFR0eDRXUENidnJLcVZlQ2d1NUVwa3ZDa1p0aVJxNTBlQUo0L2I2aXZxVnVTbStXeWYvL0JVbHh1cHM3SDkwNVdEUT09Cg==";

const release = (
  version: string,
  signature: string,
  platforms = PLATFORMS,
): UpdateFile => ({
  version,
  notes: "See the assets below to download and install this version.",
  platforms: Object.fromEntries(
    platforms.map((platform) => [
      platform,
      { signature, url: `https://example.test/${version}/${platform}` },
    ]),
  ),
});

const first = release(FIRST_RELEASE, SIGNED_BEFORE);
const firstTag = `frame-studio@v${FIRST_RELEASE}`;
const later = release("0.8.0", SIGNED_SINCE);

describe("the keys", () => {
  it("are the ones the signatures and the old public key name", () => {
    expect(publicKeyId(KEY_BEFORE_PUBLIC)).toBe(KEY_BEFORE);
    expect(signatureKeyId(SIGNED_BEFORE)).toBe(KEY_BEFORE);
    expect(signatureKeyId(SIGNED_SINCE)).toBe(KEY_SINCE);
  });

  it("has the app trust the key every release since is signed with", () => {
    const config = JSON.parse(
      fs.readFileSync(
        path.join(import.meta.dirname, "../src-tauri/tauri.conf.json"),
        "utf8",
      ),
    ) as { plugins: { updater: { pubkey: string; endpoints: string[] } } };
    expect(publicKeyId(config.plugins.updater.pubkey)).toBe(KEY_SINCE);
    expect(config.plugins.updater.endpoints).toEqual([
      "https://github.com/Card-Anvil/frames/releases/download/frame-studio-updater/update.json",
    ]);
  });

  it("refuse a signature given as a public key, and the reverse", () => {
    expect(() => signatureKeyId(KEY_BEFORE_PUBLIC)).toThrow("not a signature");
    expect(() => publicKeyId(SIGNED_SINCE)).toThrow("not a public key");
  });
});

describe("compareVersions", () => {
  it("compares each number as a number", () => {
    expect(compareVersions("0.7.0", "0.7.0")).toBe(0);
    expect(compareVersions("0.10.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareVersions("0.6.0", "0.7.0")).toBeLessThan(0);
    expect(compareVersions("1.0.0", "0.99.99")).toBeGreaterThan(0);
  });

  it.each(["0.7", "0.7.", "0.7.0-beta", " 0.7.0", "v0.7.0", "-0.7.0"])(
    "refuses %j, which is not three numbers",
    (version) => {
      expect(() => compareVersions(version, "0.7.0")).toThrow("not a version");
    },
  );
});

describe("updateFiles", () => {
  it("offers the first release to every copy, in both files", () => {
    expect(updateFiles(firstTag, first, undefined)).toEqual({
      "update.json": first,
      "latest.json": first,
    });
    // Published again, or its run made again.
    expect(updateFiles(firstTag, first, first)).toEqual({
      "update.json": first,
      "latest.json": first,
    });
  });

  it("offers a later release in update.json alone, and leaves latest.json be", () => {
    expect(updateFiles("frame-studio@v0.8.0", later, first)).toEqual({
      "update.json": later,
    });
  });

  it("refuses the first release signed with the new key", () => {
    // The secrets changed too soon: no copy before it could take it.
    expect(() =>
      updateFiles(firstTag, release(FIRST_RELEASE, SIGNED_SINCE), undefined),
    ).toThrow(`trust ${KEY_BEFORE}`);
  });

  it("refuses a later release still signed with the old key", () => {
    // The secrets never changed: no copy since the first could take it.
    expect(() =>
      updateFiles(
        "frame-studio@v0.8.0",
        release("0.8.0", SIGNED_BEFORE),
        first,
      ),
    ).toThrow(`trust ${KEY_SINCE}`);
  });

  it("refuses a later release before the first one is what older copies are offered", () => {
    expect(() => updateFiles("frame-studio@v0.8.0", later, undefined)).toThrow(
      `publish ${FIRST_RELEASE} first`,
    );
    expect(() =>
      updateFiles(
        "frame-studio@v0.8.0",
        later,
        release("0.6.0", SIGNED_BEFORE),
      ),
    ).toThrow("the updater's latest.json is 0.6.0, not 0.7.0");
  });

  it("refuses a release without an installer a copy could ask for", () => {
    const noLinux = PLATFORMS.filter(
      (platform) => !platform.startsWith("linux"),
    );
    expect(() =>
      updateFiles(
        firstTag,
        release(FIRST_RELEASE, SIGNED_BEFORE, noLinux),
        undefined,
      ),
    ).toThrow(
      "latest.json has no installer for linux-x86_64, linux-x86_64-appimage, linux-x86_64-deb, linux-x86_64-rpm",
    );
    expect(() =>
      updateFiles(
        "frame-studio@v0.8.0",
        release("0.8.0", SIGNED_SINCE, noLinux),
        first,
      ),
    ).toThrow("no installer for linux-x86_64");
  });

  it("refuses a file that is another version's, or a release from before the change", () => {
    expect(() => updateFiles("frame-studio@v0.9.0", later, first)).toThrow(
      "latest.json is 0.8.0, not 0.9.0",
    );
    expect(() =>
      updateFiles(
        "frame-studio@v0.6.0",
        release("0.6.0", SIGNED_BEFORE),
        undefined,
      ),
    ).toThrow("older than 0.7.0");
    expect(() => updateFiles("some-other-app@v0.8.0", later, first)).toThrow(
      "not a version",
    );
  });
});

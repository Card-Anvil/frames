// The files installed copies of Frame Studio ask the `frame-studio-updater` release for, made from
// the latest.json of a release that was just published.
//
//   node scripts/update-files.ts --tag frame-studio@v1.2.3 --made <that release's latest.json>
//     --out <a folder> [--offered <the updater release's latest.json, if it has one>]
//     [--current <its update.json, if it has one>]
//
// It reads a draft's latest.json as well, so run it on one before publishing: it writes to the
// folder and nowhere else.
//
// A copy only takes an update signed with the key it trusts, and the key was changed after
// FIRST_RELEASE. So there are two files:
//
// - `update.json`, which FIRST_RELEASE and every copy since asks for: the newest release, signed
//   with the key those copies trust.
// - `latest.json`, which every copy before it asks for: FIRST_RELEASE, the last one signed with the
//   key they trust. It is written once and never again. From there a copy finds the rest by itself.
//
// It refuses a release signed with the wrong key, or without an installer a copy could ask for: no
// copy it is meant for could take it. And it leaves `update.json` be when that already offers a
// newer release, as when an older one is published again. It reads who signed an installer and
// when; it does not check the signature, which the copy does.
// See "Updates and the key that signs them" in AGENTS.md.

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

/** The first release that asks for `update.json`, and the last signed with KEY_BEFORE. */
export const FIRST_RELEASE = "0.7.0";

/** The minisign id of the key that signed FIRST_RELEASE and all before it. */
export const KEY_BEFORE = "c60df5aad3b51f77";

/** The id of the key every release since is signed with: `pubkey` in tauri.conf.json. */
export const KEY_SINCE = "a38eba9e11070ad2";

/**
 * When FIRST_RELEASE began to trust KEY_SINCE, in seconds since 1970 (1 January 2027, UTC). It was
 * built once before that, and those installers trust KEY_BEFORE and ask for `latest.json`: a copy
 * given one would be offered FIRST_RELEASE forever. Its signatures have to be newer than this.
 */
export const FIRST_RELEASE_SIGNED_SINCE = Date.UTC(2027, 0, 1) / 1000;

/**
 * What a copy before FIRST_RELEASE may ask for, which is what FIRST_RELEASE has to carry. It never
 * changes: those copies are out, and so is the file they read.
 */
export const PLATFORMS_BEFORE = [
  "darwin-aarch64",
  "darwin-aarch64-app",
  "darwin-x86_64",
  "darwin-x86_64-app",
  "linux-x86_64",
  "linux-x86_64-appimage",
  "linux-x86_64-deb",
  "linux-x86_64-rpm",
  "windows-x86_64",
  "windows-x86_64-msi",
  "windows-x86_64-nsis",
];

/**
 * What a copy since may ask for: one that doesn't find its own stops there, whatever the version.
 * Add what a new build writes here, and leave PLATFORMS_BEFORE be.
 */
export const PLATFORMS = [
  "darwin-aarch64",
  "darwin-aarch64-app",
  "darwin-x86_64",
  "darwin-x86_64-app",
  "linux-x86_64",
  "linux-x86_64-appimage",
  "linux-x86_64-deb",
  "linux-x86_64-rpm",
  "windows-x86_64",
  "windows-x86_64-msi",
  "windows-x86_64-nsis",
];

/** What `tauri-action` writes for the updater: a version and its installers. */
export interface UpdateFile {
  version: string;
  platforms: Record<string, { signature: string; url: string }>;
  [more: string]: unknown;
}

/** The lines of the minisign text that `tauri` wraps in base64. */
function linesOf(wrapped: string): string[] {
  return Buffer.from(wrapped, "base64").toString("utf8").trim().split("\n");
}

/** One of those lines, decoded. */
function blobAt(wrapped: string, line: number): Buffer {
  return Buffer.from(linesOf(wrapped).at(line) ?? "", "base64");
}

/** The id of the key a Tauri signature was made with. */
export function signatureKeyId(signature: string): string {
  const blob = blobAt(signature, 1);
  if (blob.length !== 74) {
    throw new Error("not a signature");
  }
  return blob.subarray(2, 10).toString("hex");
}

/** When a Tauri signature says it was made, in seconds since 1970. */
export function signatureTime(signature: string): number {
  const stamp = /^trusted comment: timestamp:(\d+)\b/.exec(
    linesOf(signature).at(2) ?? "",
  );
  if (!stamp) {
    throw new Error("a signature without its time");
  }
  return Number(stamp[1]);
}

/** The id of a Tauri public key, as `plugins.updater.pubkey` holds it. */
export function publicKeyId(publicKey: string): string {
  const blob = blobAt(publicKey, -1);
  if (blob.length !== 42) {
    throw new Error("not a public key");
  }
  return blob.subarray(2, 10).toString("hex");
}

function numbers(version: string): number[] {
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`${version} is not a version`);
  }
  return version.split(".").map(Number);
}

/** Below zero when `a` is the older version, above when the newer. */
export function compareVersions(a: string, b: string): number {
  const [left, right] = [numbers(a), numbers(b)];
  const at = left.findIndex((part, index) => part !== right[index]);
  return at === -1 ? 0 : (left[at] ?? 0) - (right[at] ?? 0);
}

/** Throws unless `file` is `version`, with every installer its copies ask for, each signed with the key they trust. */
function check(file: UpdateFile, name: string, version: string) {
  if (compareVersions(file.version, version) !== 0) {
    throw new Error(`${name} is ${file.version}, not ${version}`);
  }
  const isFirst = compareVersions(version, FIRST_RELEASE) === 0;
  const keyId = isFirst ? KEY_BEFORE : KEY_SINCE;
  const missing = (isFirst ? PLATFORMS_BEFORE : PLATFORMS).filter(
    (platform) => !(platform in file.platforms),
  );
  if (missing.length > 0) {
    // The builds each add their own to the one file, and one that read it while another was
    // writing can leave that other's out.
    throw new Error(`${name} has no installer for ${missing.join(", ")}`);
  }
  for (const [platform, { signature }] of Object.entries(file.platforms)) {
    const signedWith = signatureKeyId(signature);
    if (signedWith !== keyId) {
      throw new Error(
        `${name}: ${platform} is signed with the key ${signedWith}, and the copies that ask for it trust ${keyId}`,
      );
    }
    if (isFirst && signatureTime(signature) < FIRST_RELEASE_SIGNED_SINCE) {
      // A build that stopped early leaves what the one before it wrote.
      throw new Error(
        `${name}: ${platform} is from the ${FIRST_RELEASE} built before it trusted the new key: build it again`,
      );
    }
  }
}

/**
 * The files to put on the updater's release, by name, now that `tag`'s release is published.
 * `made` is that release's `latest.json`; `offered` and `current` are the `latest.json` and the
 * `update.json` the updater's release has, if any.
 */
export function updateFiles(
  tag: string,
  made: UpdateFile,
  offered: UpdateFile | undefined,
  current?: UpdateFile,
): Record<string, UpdateFile> {
  const files = filesFor(tag, made, offered);
  if (current && compareVersions(current.version, made.version) > 0) {
    // An older release published again, or its run made again: the newest stays the newest.
    delete files["update.json"];
  }
  return files;
}

function filesFor(
  tag: string,
  made: UpdateFile,
  offered: UpdateFile | undefined,
): Record<string, UpdateFile> {
  const version = tag.replace(/^frame-studio@v/, "");
  const age = compareVersions(version, FIRST_RELEASE);
  if (age < 0) {
    throw new Error(
      `${tag} is older than ${FIRST_RELEASE}, and no copy since could take it`,
    );
  }
  if (age === 0) {
    // Signed with the old key, for the copies before it. It asks for `update.json` itself, and
    // finds there that it is the newest.
    check(made, "latest.json", version);
    return { "update.json": made, "latest.json": made };
  }
  // What the older copies are offered has to be FIRST_RELEASE before anything newer is: a copy
  // that FIRST_RELEASE never reached could take nothing since.
  if (!offered) {
    throw new Error(
      `publish ${FIRST_RELEASE} first: the updater has no latest.json`,
    );
  }
  check(offered, "the updater's latest.json", FIRST_RELEASE);
  check(made, "latest.json", version);
  return { "update.json": made };
}

function read(file: string | undefined): UpdateFile | undefined {
  return file && fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, "utf8")) as UpdateFile)
    : undefined;
}

/**
 * The `update.json` the updater's release has. One that can't be read offers nothing to anyone, so
 * it is no reason to stop: it is replaced.
 */
function readCurrent(file: string | undefined): UpdateFile | undefined {
  try {
    const current = read(file);
    if (current) {
      numbers(current.version);
    }
    return current;
  } catch {
    console.warn("the update.json there can't be read, and is replaced");
    return undefined;
  }
}

function main() {
  const { tag, made, offered, current, out } = parseArgs({
    options: {
      tag: { type: "string" },
      made: { type: "string" },
      offered: { type: "string" },
      current: { type: "string" },
      out: { type: "string" },
    },
  }).values;
  const release = read(made);
  if (!tag || !release || !out) {
    throw new Error("--tag, --made and --out are needed");
  }
  const newest = readCurrent(current);
  const files = updateFiles(tag, release, read(offered), newest);
  fs.mkdirSync(out, { recursive: true });
  for (const [name, file] of Object.entries(files)) {
    fs.writeFileSync(path.join(out, name), JSON.stringify(file, null, 2));
    console.info(`${name} offers ${file.version}`);
  }
  if (newest && !("update.json" in files)) {
    console.info(`update.json already offers ${newest.version}, and is left`);
  }
}

if (import.meta.main) {
  main();
}

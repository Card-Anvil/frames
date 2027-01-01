// The key Frame Studio's updates are signed with. Installed copies only accept an update signed by
// it, so this makes it once, keeps it outside the repo, and puts its public half in
// tauri.conf.json.
//
//   pnpm --filter frame-studio updater:keys             make the key, if there isn't one, and use it
//   pnpm --filter frame-studio updater:keys --secrets   also give it to GitHub, for release builds
//
// Back up the key file and its password (both in ~/.tauri). Lose them and installed copies can't
// be updated. Changing the key takes a release signed with the old one that trusts the new one:
// see "Updates and the key that signs them" in AGENTS.md before making another.

import { spawnSync, type SpawnSyncOptions } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const KEY = path.join(
  homedir(),
  ".tauri",
  "io.github.card-anvil.frames.frame-studio.key",
);
const PASSWORD = `${KEY}.password`;
const CONFIG = path.join(import.meta.dirname, "../src-tauri/tauri.conf.json");
/** The GitHub secrets release-frame-studio.yml signs with. */
const SECRET_PREFIX = "FRAME_STUDIO";
const SECRETS = {
  [`${SECRET_PREFIX}_UPDATER_KEY`]: KEY,
  [`${SECRET_PREFIX}_UPDATER_KEY_PASSWORD`]: PASSWORD,
};

const isWindows = process.platform === "win32";

/**
 * Runs a command with `input` on its stdin. Windows needs the shell for pnpm.cmd, and the shell
 * one quoted command line.
 */
function run(command: string, args: string[], input?: string) {
  const options: SpawnSyncOptions = {
    input,
    stdio: [input === undefined ? "inherit" : "pipe", "inherit", "inherit"],
  };
  const result = isWindows
    ? spawnSync([command, ...args.map((arg) => `"${arg}"`)].join(" "), {
        ...options,
        shell: true,
      })
    : spawnSync(command, args, options);
  if (result.status !== 0) {
    throw new Error(`${command} ${args.slice(0, 3).join(" ")} failed`);
  }
}

if (!existsSync(KEY)) {
  mkdirSync(path.dirname(KEY), { recursive: true });
  const password = randomBytes(24).toString("base64url");
  run("pnpm", [
    "exec",
    "tauri",
    "signer",
    "generate",
    "--ci",
    "-w",
    KEY,
    // As one argument: a password that starts with "-" would read as a flag.
    `--password=${password}`,
  ]);
  writeFileSync(PASSWORD, password, { mode: 0o600 });
  console.log(`Made ${KEY}, with its password in ${PASSWORD}. Back both up.`);
}

const pubkey = readFileSync(`${KEY}.pub`, "utf8").trim();
const config = readFileSync(CONFIG, "utf8");
const pubkeyField = /"pubkey": "[^"]*"/;
if (!pubkeyField.test(config)) {
  throw new Error(`${CONFIG} has no plugins.updater.pubkey`);
}
writeFileSync(CONFIG, config.replace(pubkeyField, `"pubkey": "${pubkey}"`));
console.log(
  "The updater checks signatures against this key (tauri.conf.json).",
);

if (process.argv.includes("--secrets")) {
  for (const [name, file] of Object.entries(SECRETS)) {
    run("gh", ["secret", "set", name], readFileSync(file, "utf8").trim());
  }
  console.log(
    `Release builds can sign updates: ${Object.keys(SECRETS).join(", ")} are set.`,
  );
} else {
  console.log(
    "Once the repo is on GitHub, run this again with --secrets so release builds can sign updates.",
  );
}

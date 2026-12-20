/**
 * A frames repository's own dependencies — frame-kit above all, which its frames import. A
 * repository fresh from GitHub has none until they are installed, and Frame Studio installs them
 * itself: its Node carries corepack, which runs the package manager the repository names
 * (`packageManager` in its package.json), so the user never installs Node or pnpm.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

/** Whether `root` has frame-kit installed: the one dependency nothing in a repository works without. */
export async function hasDependencies(root: string): Promise<boolean> {
  const manifest = path.join(
    root,
    "node_modules/@cardanvil/frame-kit/package.json",
  );
  return (await stat(manifest).catch(() => undefined))?.isFile() ?? false;
}

/**
 * corepack's entry point beside the Node running this: in the folder an installed app stages
 * (`scripts/stage-sidecar.ts`), or where Node's own installer puts it, for development.
 */
export function corepackScript(node = process.execPath): string {
  const dir = path.dirname(node);
  const candidates = [
    path.join(dir, "corepack/dist/corepack.js"),
    path.join(dir, "node_modules/corepack/dist/corepack.js"),
    path.join(dir, "../lib/node_modules/corepack/dist/corepack.js"),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (found === undefined) {
    throw new Error(`There's no corepack beside ${node}.`);
  }
  return found;
}

/**
 * The environment the package manager runs in: this one, with the Node running this first on the
 * path, since an installed app's Node is on no path of the user's and scripts in a repository's
 * install run `node`. Windows spells the variable `Path`, and is blind to its case.
 */
export function installEnv(
  env: NodeJS.ProcessEnv,
  node = process.execPath,
): NodeJS.ProcessEnv {
  const isPath = (name: string) => name.toUpperCase() === "PATH";
  const key = Object.keys(env).find(isPath) ?? "PATH";
  const current = env[key];
  return {
    ...Object.fromEntries(
      Object.entries(env).filter(([name]) => !isPath(name)),
    ),
    [key]: [path.dirname(node), current]
      .filter((part) => part !== undefined && part !== "")
      .join(path.delimiter),
    // No prompt to confirm downloading the package manager: there is no one at a terminal to
    // answer.
    COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
  };
}

/** How many lines of the install's output to keep, for the user to read when it fails. */
const KEEP_LINES = 200;

/**
 * Installs `root`'s dependencies with its own package manager, through corepack. Each line of
 * output goes to `onLine`. Rejects with the last lines when the install fails.
 */
export function installDependencies(
  root: string,
  onLine: (line: string) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(process.execPath, [corepackScript(), "pnpm", "install"], {
        cwd: root,
        env: installEnv(process.env),
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    const tail: string[] = [];
    const read = (chunk: Buffer, carry: { text: string }) => {
      const lines = (carry.text + chunk.toString("utf8")).split(/\r?\n/);
      carry.text = lines.pop() ?? "";
      for (const line of lines) {
        tail.push(line);
        if (tail.length > KEEP_LINES) {
          tail.shift();
        }
        onLine(line);
      }
    };
    const out = { text: "" };
    const err = { text: "" };
    child.stdout.on("data", (chunk: Buffer) => {
      read(chunk, out);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      read(chunk, err);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      for (const rest of [out.text, err.text]) {
        if (rest !== "") {
          onLine(rest);
        }
      }
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `Installing failed (exit code ${String(code)}).\n${tail.slice(-20).join("\n")}`,
          ),
        );
      }
    });
  });
}

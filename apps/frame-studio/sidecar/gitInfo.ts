/** What Git knows about a repository that its forms suggest from: its GitHub owner, and you. */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

async function git(root: string, args: string[]): Promise<string | null> {
  try {
    const { stdout } = await run("git", args, { cwd: root, windowsHide: true });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/** The owner in a GitHub remote URL: `ada` in `https://github.com/ada/frames.git`. */
export function ownerOf(remote: string): string | null {
  const match = /github\.com[:/]([^/:]+)\/[^/]+?(?:\.git)?\/?$/.exec(remote);
  return match?.[1] ?? null;
}

/** The GitHub owner of `root`'s `origin`, if it has one on GitHub. */
export async function repoOwner(root: string): Promise<string | null> {
  const remote = await git(root, ["remote", "get-url", "origin"]);
  return remote === null ? null : ownerOf(remote);
}

/** Git's `user.name`, as `root` sees it. */
export function gitUserName(root: string): Promise<string | null> {
  return git(root, ["config", "user.name"]);
}

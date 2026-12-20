/**
 * Every call into the Rust side. Components import `api`, never `invoke` or a plugin, so Storybook
 * can mock this one module (`.storybook/preview.tsx`) and the stories run without a Tauri backend.
 */
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

import type { GitHubAccount } from "#/bindings/GitHubAccount";
import type { GitHubStatus } from "#/bindings/GitHubStatus";
import type { GitStatus } from "#/bindings/GitStatus";
import type { NewGitHubRepo } from "#/bindings/NewGitHubRepo";
import type { PublishedRepo } from "#/bindings/PublishedRepo";
import type { SidecarInfo } from "#/bindings/SidecarInfo";
import type { SignInCode } from "#/bindings/SignInCode";

export const api = {
  /** Where the sidecar listens: `sidecar_info` in `src-tauri/src/sidecar.rs`. Waits for it. */
  sidecarInfo: () => invoke<SidecarInfo>("sidecar_info"),
  /** Asks the user for a folder with the system's picker: its path, or null if they cancel. */
  chooseFolder: (title: string) => open({ directory: true, title }),
  /** Opens a web page in the user's browser, not the app's window. */
  openInBrowser: (url: string) => openUrl(url),
  /**
   * Asks Card Anvil to load frames from `folder`: its `cardanvil://link-frames` link, which it
   * confirms with the user. The capability allows only that scheme besides the web's.
   */
  linkInCardAnvil: (folder: string) =>
    openUrl(`cardanvil://link-frames?folder=${encodeURIComponent(folder)}`),
  /** Whether Git is installed: `git_status` in `src-tauri/src/git.rs`. */
  gitStatus: () => invoke<GitStatus>("git_status"),
  /** Whether this build can sign in to GitHub, and who is (`src-tauri/src/github.rs`). */
  githubStatus: () => invoke<GitHubStatus>("github_status"),
  /** Asks GitHub for a code for the user to enter on github.com. */
  githubSignInStart: () => invoke<SignInCode>("github_sign_in_start"),
  /** Waits for the user to enter the code, then says who signed in. */
  githubSignInFinish: () => invoke<GitHubAccount>("github_sign_in_finish"),
  /** Stops waiting for the code; `githubSignInFinish` then fails. */
  githubSignInCancel: () => invoke<undefined>("github_sign_in_cancel"),
  /** Forgets the GitHub token. */
  githubSignOut: () => invoke<undefined>("github_sign_out"),
  /** `dir`'s `origin` URL, or null for a folder that isn't on GitHub yet. */
  gitRemote: (dir: string) => invoke<string | null>("git_remote", { dir }),
  /** Makes `repo` on GitHub, commits everything in `dir` and pushes it (`src-tauri/src/publish.rs`). */
  githubPublish: (dir: string, repo: NewGitHubRepo) =>
    invoke<PublishedRepo>("github_publish", { dir, repo }),
  /** Clones a GitHub repository into a new folder under `parent`; resolves to that folder. */
  githubClone: (source: string, parent: string) =>
    invoke<string>("github_clone", { source, parent }),
  /** Puts `text` on the clipboard. */
  copyText: (text: string) => navigator.clipboard.writeText(text),
};

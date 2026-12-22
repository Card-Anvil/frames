/**
 * Every call into the Rust side. Components import `api`, never `invoke` or a plugin, so Storybook
 * can mock this one module (`.storybook/preview.tsx`) and the stories run without a Tauri backend.
 */
import { invoke } from "@tauri-apps/api/core";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

import type { AccessibleRepo } from "#/bindings/AccessibleRepo";
import type { Branch } from "#/bindings/Branch";
import type { Bump } from "#/bindings/Bump";
import type { FileChange } from "#/bindings/FileChange";
import type { GitHubAccount } from "#/bindings/GitHubAccount";
import type { GitHubStatus } from "#/bindings/GitHubStatus";
import type { GitStatus } from "#/bindings/GitStatus";
import type { NewGitHubRepo } from "#/bindings/NewGitHubRepo";
import type { PublishedRepo } from "#/bindings/PublishedRepo";
import type { Pulled } from "#/bindings/Pulled";
import type { PullRequest } from "#/bindings/PullRequest";
import type { RepoAccess } from "#/bindings/RepoAccess";
import type { ReleaseStatus } from "#/bindings/ReleaseStatus";
import type { RepoChanges } from "#/bindings/RepoChanges";
import type { SidecarInfo } from "#/bindings/SidecarInfo";
import type { SignInCode } from "#/bindings/SignInCode";
import type { SwitchedBranch } from "#/bindings/SwitchedBranch";

/** Files dragged over the window, or dropped on it. */
export interface FileDrop {
  readonly kind: "over" | "drop" | "leave";
  /** Empty while dragging over on some platforms: only a drop is sure to say. */
  readonly paths: readonly string[];
  readonly x: number;
  readonly y: number;
}

export const api = {
  /** Where the sidecar listens: `sidecar_info` in `src-tauri/src/sidecar.rs`. Waits for it. */
  sidecarInfo: () => invoke<SidecarInfo>("sidecar_info"),
  /** Asks the user for a folder with the system's picker: its path, or null if they cancel. */
  chooseFolder: (title: string) => open({ directory: true, title }),
  /**
   * Asks the user for one file with the system's picker, of the kinds `extensions` names (with
   * their dots): its path, or null if they cancel.
   */
  chooseFile: (title: string, kind: string, extensions: readonly string[]) =>
    open({
      title,
      multiple: false,
      directory: false,
      filters: [
        {
          name: kind,
          extensions: extensions.map((ext) => ext.replace(/^\./, "")),
        },
      ],
    }),
  /**
   * Files dragged over the window and dropped on it, with where the pointer is in CSS pixels. The
   * webview, not the page, receives them, so this is how a drop's paths are known.
   */
  onFileDrop: (handler: (drop: FileDrop) => void): Promise<UnlistenFn> =>
    getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (payload.type === "leave") {
        handler({ kind: "leave", paths: [], x: 0, y: 0 });
        return;
      }
      const scale = window.devicePixelRatio || 1;
      handler({
        kind: payload.type === "drop" ? "drop" : "over",
        paths: "paths" in payload ? payload.paths : [],
        x: payload.position.x / scale,
        y: payload.position.y / scale,
      });
    }),
  /** Opens a web page in the user's browser, not the app's window. */
  openInBrowser: (url: string) => openUrl(url),
  /**
   * Brings the window to the front, or has it ask for attention where the system won't allow
   * that: for when what the user went to their browser for is done (`src-tauri/src/front.rs`).
   */
  bringToFront: () => invoke<undefined>("bring_to_front"),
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
  /** GitHub's page for making `repo`, filled in: the user makes it there. */
  githubNewRepoUrl: (repo: NewGitHubRepo) =>
    invoke<string>("github_new_repo_url", { repo }),
  /**
   * Commits everything in `dir` and pushes it to `repo`, which the user made on GitHub and gave
   * Frame Studio (`src-tauri/src/publish.rs`).
   */
  githubPublish: (dir: string, repo: NewGitHubRepo) =>
    invoke<PublishedRepo>("github_publish", { dir, repo }),
  /** The repositories the user gave Frame Studio when they installed it. */
  githubRepositories: () => invoke<AccessibleRepo[]>("github_repositories"),
  /** Whether Frame Studio can work on the GitHub copy of the repository in `dir`. */
  githubRepoAccess: (dir: string) =>
    invoke<RepoAccess>("github_repo_access", { dir }),
  /** Clones a GitHub repository into a new folder under `parent`; resolves to that folder. */
  githubClone: (source: string, parent: string) =>
    invoke<string>("github_clone", { source, parent }),
  /**
   * The repository's branch and changes (`src-tauri/src/changes.rs`). With `fetch`, GitHub is asked
   * first, so how far behind it is is current.
   */
  gitChanges: (dir: string, fetch: boolean) =>
    invoke<RepoChanges>("git_changes", { dir, fetch }),
  /** A commit message drafted from the frames `files` belong to. */
  gitSuggestMessage: (files: readonly FileChange[]) =>
    invoke<string>("git_suggest_message", { files }),
  /** One file's diff: staged, or the working copy's; a file Git doesn't track is shown whole. */
  gitDiff: (dir: string, path: string, staged: boolean, untracked: boolean) =>
    invoke<string>("git_diff", { dir, path, staged, untracked }),
  gitStage: (dir: string, paths: readonly string[]) =>
    invoke<undefined>("git_stage", { dir, paths }),
  gitUnstage: (dir: string, paths: readonly string[]) =>
    invoke<undefined>("git_unstage", { dir, paths }),
  /**
   * Throws away the changes to `paths` not in the next commit: changed files go back to what's
   * staged, or the last commit, and new files are deleted.
   */
  gitDiscard: (dir: string, paths: readonly string[]) =>
    invoke<undefined>("git_discard", { dir, paths }),
  /** Commits what is staged; the repository's pre-commit hook runs, and its refusal is the error. */
  gitCommit: (dir: string, message: string) =>
    invoke<undefined>("git_commit", { dir, message }),
  /**
   * Brings in GitHub's commits, putting this copy's after them; refuses, changing nothing, when
   * both sides change the same lines or GitHub's commits change an uncommitted file.
   */
  /** Never pushes: says what is left to push, and what GitHub already had. */
  gitPull: (dir: string) => invoke<Pulled>("git_pull", { dir }),
  gitPush: (dir: string) => invoke<undefined>("git_push", { dir }),
  /** The repository's latest release, and its newest `release.yml` run (`src-tauri/src/release.rs`). */
  releaseStatus: (dir: string) =>
    invoke<ReleaseStatus>("github_release_status", { dir }),
  /** Runs the repository's `release.yml` on GitHub. */
  release: (dir: string, bump: Bump, notes: string) =>
    invoke<undefined>("github_release", { dir, bump, notes }),
  /** The gallery's "List my frames" form, filled in for the repository. */
  galleryListingUrl: (dir: string) =>
    invoke<string>("gallery_listing_url", { dir }),
  /** The repository's branches, and GitHub's it hasn't got, as of the last fetch. */
  gitBranches: (dir: string) => invoke<Branch[]>("git_branches", { dir }),
  /**
   * Switches to `name`, made here when only GitHub has it. Uncommitted changes come along, or it
   * refuses when they'd be lost. Says whether the dependencies must be installed again.
   */
  gitSwitchBranch: (dir: string, name: string) =>
    invoke<SwitchedBranch>("git_switch_branch", { dir, name }),
  /** Starts a branch `name` from where the repository is, changes and all, and switches to it. */
  gitCreateBranch: (dir: string, name: string) =>
    invoke<undefined>("git_create_branch", { dir, name }),
  /**
   * Starts branch `name` and switches to it; resolves to the branch it was on. Refuses with
   * changes not yet committed.
   */
  gitStartBranch: (dir: string, name: string) =>
    invoke<string>("git_start_branch", { dir, name }),
  /** Throws away an update made on `branch`, goes back to `to`, and deletes the branch. */
  gitAbandonBranch: (dir: string, branch: string, to: string) =>
    invoke<undefined>("git_abandon_branch", { dir, branch, to }),
  /** Dependabot's open pull requests on the repository. */
  dependabotPulls: (dir: string) =>
    invoke<PullRequest[]>("github_dependabot_pulls", { dir }),
  /** Opens a pull request from `branch` into the default branch; resolves to its page. */
  openPull: (dir: string, branch: string, title: string, body: string) =>
    invoke<string>("github_open_pull", { dir, branch, title, body }),
  /** Puts `text` on the clipboard. */
  copyText: (text: string) => navigator.clipboard.writeText(text),
};

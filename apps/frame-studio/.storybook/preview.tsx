import { previewFor, resetUi } from "@cardanvil/studio-ui/storybook";
import type { Preview } from "@storybook/react-vite";
import { mocked, sb } from "storybook/test";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import {
  closeWindow,
  isWindowMaximized,
  minimizeWindow,
  onWindowResized,
  toggleMaximizeWindow,
  windowFrame,
} from "../src/appWindow.ts";

import { api } from "../src/api.ts";
import {
  addFont,
  getFrame,
  getFrames,
  getMeta,
  getSchema,
  postChange,
  postEdits,
  postMeta,
  putAsset,
  subscribe,
} from "../src/editor/api/client.ts";
import { STORY_META, STORY_SCHEMA } from "../src/editor/frame/fixtures.ts";
import { sidecar } from "../src/sidecar.ts";
import { system } from "../src/theme.ts";

// Storybook has no Tauri backend, so every module that reaches it is mocked. Each export becomes
// a spy; the defaults below answer as the Rust side would, and a story overrides them with
// `mocked(api.x)` in its `beforeEach`.
sb.mock(import("../src/api.ts"));
sb.mock(import("../src/sidecar.ts"));
// The editor talks to a live studio; the app's stories show the window around it.
sb.mock(import("../src/editor/Editor.tsx"));
sb.mock(import("@tauri-apps/api/core"));
sb.mock(import("@tauri-apps/plugin-dialog"));
sb.mock(import("@tauri-apps/plugin-opener"));
sb.mock(import("@tauri-apps/plugin-process"));
sb.mock(import("@tauri-apps/plugin-updater"));
sb.mock(import("../src/appWindow.ts"));
sb.mock(import("@tauri-apps/api/window"));
sb.mock(import("@tauri-apps/api/webview"));
sb.mock(import("../src/editor/api/client.ts"));

/** Where a story's preview build writes. */
const PREVIEW_DIR =
  "C:\\Users\\ada\\AppData\\Roaming\\io.github.card-anvil.frames.frame-studio\\preview";

const NO_REPO = {
  root: null,
  previewDir: PREVIEW_DIR,
  preview: null,
  install: null,
  kit: null,
};

const preview: Preview = {
  // The app's own system: the shared theme, and its layer over it (`src/theme.ts`).
  ...previewFor(system),
  beforeEach: () => {
    mocked(api.sidecarInfo).mockResolvedValue({
      port: 4620,
      token: "story",
      previewDir: PREVIEW_DIR,
    });
    mocked(api.chooseFolder).mockResolvedValue(null);
    mocked(api.copyText).mockResolvedValue();
    mocked(api.bringToFront).mockResolvedValue(undefined);
    mocked(api.linkInCardAnvil).mockResolvedValue();
    // Git installed, and GitHub able to sign in but signed out.
    mocked(api.gitStatus).mockResolvedValue({ version: "2.47.1" });
    mocked(api.githubRepositories).mockResolvedValue([]);
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: true,
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
    mocked(api.githubNewRepoUrl).mockResolvedValue(
      "https://github.com/new?name=frames&visibility=public",
    );
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: null,
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
    mocked(api.githubSignInStart).mockResolvedValue({
      userCode: "WDJB-MJHT",
      verificationUri: "https://github.com/login/device",
      expiresIn: 899,
    });
    // Waiting on the user, until a story says otherwise.
    mocked(api.githubSignInFinish).mockReturnValue(new Promise(() => {}));
    mocked(api.githubSignInCancel).mockResolvedValue(undefined);
    mocked(api.githubSignOut).mockResolvedValue(undefined);
    mocked(api.chooseFile).mockResolvedValue(null);
    // The frame drawer's studio: a frame that takes every change it is sent.
    mocked(getSchema).mockResolvedValue(STORY_SCHEMA);
    mocked(getMeta).mockResolvedValue(STORY_META);
    mocked(postMeta).mockImplementation(async (_slug, changes) => ({
      revision: 2,
      meta: { ...STORY_META, ...changes },
    }));
    mocked(postEdits).mockResolvedValue({ ok: true, revision: 2 });
    mocked(postChange).mockResolvedValue({ revision: 2 });
    mocked(putAsset).mockResolvedValue({
      revision: 2,
      kind: "replace",
      file: "frames/story/base/w.png",
    });
    mocked(addFont).mockResolvedValue({
      revision: 2,
      file: "frames/story/fonts/Story.woff2",
    });
    mocked(sidecar.psdRecipes).mockResolvedValue([]);
    mocked(sidecar.createPsdRecipe).mockResolvedValue(
      "frames/story/psd-recipe.json",
    );
    mocked(sidecar.runPsd).mockResolvedValue({ ok: true, output: "" });
    mocked(api.onFileDrop).mockResolvedValue(() => undefined);
    // An open repository already on GitHub, unless a story says it isn't.
    mocked(api.gitRemote).mockResolvedValue(
      "https://github.com/ada/frames.git",
    );
    mocked(api.githubPublish).mockResolvedValue({
      owner: "ada",
      name: "frames",
      htmlUrl: "https://github.com/ada/frames",
    });
    // A repository on GitHub with nothing changed, released once.
    mocked(api.gitChanges).mockResolvedValue({
      branch: "main",
      upstream: "origin/main",
      ahead: 0,
      behind: 0,
      staged: [],
      unstaged: [],
      conflicted: [],
    });
    mocked(api.gitSuggestMessage).mockResolvedValue("Update the frames");
    mocked(api.gitDiff).mockResolvedValue("");
    mocked(api.gitStage).mockResolvedValue(undefined);
    mocked(api.gitUnstage).mockResolvedValue(undefined);
    mocked(api.gitDiscard).mockResolvedValue(undefined);
    mocked(api.gitCommit).mockResolvedValue(undefined);
    mocked(api.gitPull).mockResolvedValue({ toPush: 0, alreadyOnGithub: 0 });
    mocked(api.gitPush).mockResolvedValue(undefined);
    mocked(api.releaseStatus).mockResolvedValue({
      owner: "ada",
      name: "frames",
      htmlUrl: "https://github.com/ada/frames",
      defaultBranch: "main",
      latest: {
        tag: "v1.2.0",
        htmlUrl: "https://github.com/ada/frames/releases/tag/v1.2.0",
        publishedAt: "2026-12-01T10:00:00Z",
        hasIndex: true,
        frames: [{ id: "ada/m15", layouts: ["normal"] }],
      },
      run: null,
      hasWorkflow: true,
    });
    mocked(api.release).mockResolvedValue(undefined);
    mocked(api.dependabotPulls).mockResolvedValue([]);
    mocked(api.gitBranches).mockResolvedValue([
      { name: "main", current: true, local: true, onGithub: true },
    ]);
    mocked(api.gitSwitchBranch).mockImplementation(async (_dir, name) => ({
      name,
      dependenciesChanged: false,
    }));
    mocked(api.gitCreateBranch).mockResolvedValue(undefined);
    mocked(api.gitStartBranch).mockResolvedValue("main");
    mocked(api.gitAbandonBranch).mockResolvedValue(undefined);
    mocked(api.openPull).mockResolvedValue(
      "https://github.com/ada/frames/pull/9",
    );
    // A repository with nothing to update.
    mocked(sidecar.updates).mockResolvedValue({
      frameKit: {
        installed: "0.11.0",
        latest: "0.11.0",
        notesUrl:
          "https://github.com/Card-Anvil/frames/releases/tag/frame-kit-v0.11.0",
        support: "ok",
        latestSupported: true,
      },
      scaffold: { managed: true, version: 1, latest: 1, pending: [] },
      actions: [],
    });
    mocked(sidecar.updateFrameKit).mockImplementation(async (version) => ({
      from: "0.11.0",
      to: version,
      ran: [],
      changed: [],
    }));
    mocked(sidecar.updateActions).mockResolvedValue({ changed: [] });
    mocked(sidecar.validate).mockResolvedValue({ ok: true, output: "" });
    mocked(sidecar.reinstall).mockResolvedValue(NO_REPO);
    // A frame with no art, so a render of it is quick and empty.
    mocked(getFrame).mockImplementation(async (slug) => ({
      slug,
      id: `ada/${slug}`,
      name: slug,
      revision: 1,
      canvas: { width: 3264, height: 4440 },
      frame: {},
      slots: [],
      sourceFiles: [],
      problems: [],
      stale: false,
    }));
    mocked(getFrames).mockResolvedValue([
      {
        slug: "m15",
        id: "ada/m15",
        name: "M15",
        stale: false,
        layouts: ["normal"],
        private: false,
        errors: 0,
        warnings: 0,
      },
    ]);
    mocked(api.galleryListingUrl).mockResolvedValue(
      "https://github.com/Card-Anvil/frame-gallery/issues/new?template=list-my-frames.yml",
    );
    mocked(api.githubClone).mockImplementation(
      async (_source, parent) => `${parent}\\frames`,
    );
    mocked(sidecar.newFrameOptions).mockResolvedValue({
      layouts: [
        {
          key: "normal",
          group: "Regular",
          label: "Normal",
          description: "Most cards.",
        },
        {
          key: "normal_station",
          group: "Regular",
          label: "Station",
          description: "Spacecraft and Planets.",
        },
        { key: "saga", group: "Sagas", label: "Saga", description: "Sagas." },
      ],
      variants: [
        {
          key: "textless",
          label: "Textless",
          description: "No text box.",
          layouts: ["normal"],
        },
        {
          key: "showcase",
          label: "Showcase",
          description: "Full art.",
          layouts: ["normal_station"],
        },
      ],
      blocked: null,
      owner: "ada",
      author: "Ada Lovelace",
    });
    mocked(sidecar.createFrame).mockImplementation(async (request) => ({
      slug: request.slug,
    }));
    mocked(sidecar.createRepo).mockResolvedValue(NO_REPO);
    mocked(sidecar.scaffoldStatus).mockResolvedValue({
      managed: true,
      version: 1,
      latest: 1,
      pending: [],
    });
    mocked(sidecar.migrateScaffold).mockResolvedValue({
      managed: true,
      version: 1,
      latest: 1,
      pending: [],
    });
    // The sidecar with no repository open; a story opens one with `mocked(sidecar.repo)`.
    mocked(sidecar.repo).mockResolvedValue(NO_REPO);
    mocked(sidecar.openRepo).mockImplementation(async (root) => ({
      ...NO_REPO,
      root,
      preview: {
        dir: PREVIEW_DIR,
        building: true,
        lastBuild: null,
        error: null,
      },
    }));
    mocked(sidecar.closeRepo).mockResolvedValue(NO_REPO);
    mocked(sidecar.retryInstall).mockResolvedValue(NO_REPO);
    mocked(sidecar.subscribe).mockReturnValue(() => {});
    mocked(subscribe).mockReturnValue(() => undefined);
    mocked(api.openInBrowser).mockResolvedValue();
    mocked(check).mockResolvedValue(null);
    mocked(relaunch).mockResolvedValue();
    // The window as on Windows: the app's own title bar, not maximized.
    mocked(windowFrame).mockReturnValue("custom");
    mocked(isWindowMaximized).mockResolvedValue(false);
    mocked(onWindowResized).mockResolvedValue(() => {});
    mocked(minimizeWindow).mockResolvedValue();
    mocked(toggleMaximizeWindow).mockResolvedValue();
    mocked(closeWindow).mockResolvedValue();
    resetUi();
  },
};

export default preview;

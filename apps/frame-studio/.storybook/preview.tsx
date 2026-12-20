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

/** Where a story's preview build writes. */
const PREVIEW_DIR =
  "C:\\Users\\ada\\AppData\\Roaming\\io.github.card-anvil.frames.frame-studio\\preview";

const NO_REPO = {
  root: null,
  previewDir: PREVIEW_DIR,
  preview: null,
  install: null,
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
    mocked(api.linkInCardAnvil).mockResolvedValue();
    // Git installed, and GitHub able to sign in but signed out.
    mocked(api.gitStatus).mockResolvedValue({ version: "2.47.1" });
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: null,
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
    // An open repository already on GitHub, unless a story says it isn't.
    mocked(api.gitRemote).mockResolvedValue(
      "https://github.com/ada/frames.git",
    );
    mocked(api.githubPublish).mockResolvedValue({
      owner: "ada",
      name: "frames",
      htmlUrl: "https://github.com/ada/frames",
    });
    mocked(api.githubClone).mockImplementation(
      async (_source, parent) => `${parent}\\frames`,
    );
    mocked(sidecar.newFrameOptions).mockResolvedValue({
      layouts: [
        {
          key: "normal",
          label: "Normal",
          description: "Most cards.",
          available: true,
        },
        { key: "saga", label: "Saga", description: "Sagas.", available: true },
        {
          key: "normal_station",
          label: "Station",
          description: "Spacecraft and Planets.",
          available: false,
        },
      ],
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

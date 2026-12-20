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
import { system } from "../src/theme.ts";

// Storybook has no Tauri backend, so every module that reaches it is mocked. Each export becomes
// a spy; the defaults below answer as the Rust side would, and a story overrides them with
// `mocked(api.x)` in its `beforeEach`.
sb.mock(import("../src/api.ts"));
sb.mock(import("@tauri-apps/api/core"));
sb.mock(import("@tauri-apps/plugin-dialog"));
sb.mock(import("@tauri-apps/plugin-opener"));
sb.mock(import("@tauri-apps/plugin-process"));
sb.mock(import("@tauri-apps/plugin-updater"));
sb.mock(import("../src/appWindow.ts"));
sb.mock(import("@tauri-apps/api/window"));

const preview: Preview = {
  // The app's own system: the shared theme, and its layer over it (`src/theme.ts`).
  ...previewFor(system),
  beforeEach: () => {
    mocked(api.greet).mockImplementation(async (name) => ({
      message: `Hello, ${name.trim() || "world"}!`,
    }));
    mocked(api.chooseFile).mockResolvedValue(null);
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

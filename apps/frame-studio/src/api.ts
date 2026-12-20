/**
 * Every call into the Rust side. Components import `api`, never `invoke` or a plugin, so Storybook
 * can mock this one module (`.storybook/preview.tsx`) and the stories run without a Tauri backend.
 */
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";

import type { SidecarInfo } from "#/bindings/SidecarInfo";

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
  /** Puts `text` on the clipboard. */
  copyText: (text: string) => navigator.clipboard.writeText(text),
};

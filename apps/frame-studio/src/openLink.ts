import { showError } from "@cardanvil/studio-ui/notify";

import { api } from "#/api";

/**
 * Opens `url` in the user's browser, and says so when it can't, with the link to copy: a button
 * that quietly does nothing leaves the user nowhere to go. What the window may open is in
 * `src-tauri/capabilities/default.json`; a link outside it is refused, and lands here.
 */
export async function openLink(url: string): Promise<void> {
  try {
    await api.openInBrowser(url);
  } catch (error) {
    showError(`Couldn't open your browser at ${url}`, error, {
      action: {
        label: "Copy the link",
        onClick: () => {
          void api.copyText(url);
        },
      },
    });
  }
}

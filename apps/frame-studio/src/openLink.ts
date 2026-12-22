import { showError } from "@cardanvil/studio-ui/notify";

import { api } from "#/api";

/**
 * Opens `url` in the user's browser, and says so when it can't, with the link to copy: a button
 * that quietly does nothing leaves the user nowhere to go. What the window may open is in
 * `src-tauri/capabilities/default.json`; a link outside it is refused, and lands here.
 */
/**
 * Brings the window back to the front once what the user went to their browser for is done, so
 * they needn't find their way back. Failing to is no reason to interrupt: the window already
 * shows the result.
 */
export function returnFromBrowser(): void {
  api.bringToFront().catch(() => undefined);
}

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

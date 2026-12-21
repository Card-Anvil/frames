import { Box, Button } from "@chakra-ui/react";
import { relaunch } from "@tauri-apps/plugin-process";
import { useState } from "react";
import { LuDownload } from "react-icons/lu";

import { type AvailableUpdate, useUpdates } from "#/stores/updates";

/**
 * Offers the newer release the last check found (`stores/updates.ts`: at start-up, every half
 * hour, and from the start screen's button).
 */
export function UpdateButton() {
  const update = useUpdates((state) => state.update);
  return update ? <UpdateOffer update={update} /> : null;
}

/** Offers `update`, and installs it and restarts the app when clicked. */
export function UpdateOffer({ update }: { update: AvailableUpdate }) {
  const [installing, setInstalling] = useState(false);
  const [failure, setFailure] = useState<string>();

  async function install() {
    setInstalling(true);
    setFailure(undefined);
    try {
      // On Windows the installer closes the app itself; elsewhere it's restarted here.
      await update.downloadAndInstall();
      await relaunch();
    } catch (error) {
      setInstalling(false);
      setFailure(String(error));
    }
  }

  return (
    <Button
      size="xs"
      variant="subtle"
      colorPalette={failure ? "red" : undefined}
      title={failure}
      aria-label={failure ? undefined : `Update to ${update.version}`}
      loading={installing}
      loadingText="Updating…"
      onClick={() => void install()}
    >
      <LuDownload />
      {failure ? (
        "Update failed. Try again"
      ) : (
        <>
          Update
          {/* The version only where there's room: the header is the window's title bar. */}
          <Box as="span" srOnly={{ smDown: true }}>
            to {update.version}
          </Box>
        </>
      )}
    </Button>
  );
}

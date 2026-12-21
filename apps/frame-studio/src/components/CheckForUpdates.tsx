import { Button } from "@chakra-ui/react";
import { showError, showInfo, showSuccess } from "@cardanvil/studio-ui/notify";
import { LuRefreshCw } from "react-icons/lu";

import { checkForUpdate, useUpdates } from "#/stores/updates";

/** Asks for a newer release now, and says what it found. */
export function CheckForUpdates() {
  const checking = useUpdates((state) => state.checking);

  const checkNow = async () => {
    if (!import.meta.env.PROD) {
      showInfo("Development builds don't update themselves");
      return;
    }
    try {
      const found = await checkForUpdate();
      if (found) {
        showSuccess(`Frame Studio ${found.version} is ready`, {
          description: "Install it from the button at the top of the window.",
        });
      } else {
        showSuccess("Frame Studio is up to date");
      }
    } catch (error) {
      showError("Couldn't check for updates", error);
    }
  };

  return (
    <Button
      size="sm"
      variant="ghost"
      color="fg.muted"
      loading={checking}
      loadingText="Checking…"
      onClick={() => void checkNow()}
    >
      <LuRefreshCw />
      Check for updates
    </Button>
  );
}

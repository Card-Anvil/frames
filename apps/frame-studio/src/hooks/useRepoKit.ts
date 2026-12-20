import { showWarning } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";

import { drawWith, importWindowKit, missingFrom } from "#/editor/kit";
import { sidecar } from "#/sidecar";
import type { KitState } from "#/sidecarProtocol";

/**
 * Draws with the frame-kit the open repository's studio runs: its own, loaded from the sidecar,
 * or the app's. True once the window can draw with it; until then the editor waits, so it never
 * draws a repository with another's frame-kit.
 */
export function useRepoKit(root: string | null, kit: KitState | null): boolean {
  const key =
    kit?.source === "repository" ? `${root ?? ""}\n${kit.version}` : null;
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (key === null) {
      drawWith(null);
      return;
    }
    let live = true;
    sidecar
      .windowKit()
      .then(importWindowKit)
      .then(
        (module) => {
          if (!live) {
            return;
          }
          const missing = missingFrom(module);
          if (missing.length > 0) {
            // Within the studio API, an older frame-kit may lack what a newer one added; the
            // app's own draws that.
            console.warn(
              "The repository's frame-kit lacks, and Frame Studio's own draws:",
              missing,
            );
          }
          drawWith(module);
          setLoaded(key);
        },
        (error: unknown) => {
          if (!live) {
            return;
          }
          drawWith(null);
          setLoaded(key);
          showWarning("Drawing with Frame Studio's own frame-kit", {
            description: `The repository's couldn't load: ${error instanceof Error ? error.message : String(error)}`,
          });
        },
      );
    return () => {
      live = false;
    };
  }, [key]);

  return key === null || loaded === key;
}

import { showError } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";

import { sidecar } from "#/sidecar";
import type { RepoState } from "#/sidecarProtocol";
import { useRecentRepos } from "#/stores/recentRepos";

export interface UseRepo {
  /** Undefined until the sidecar first answers. */
  readonly state: RepoState | undefined;
  /** The folder being opened, while it loads. */
  readonly opening: string | undefined;
  readonly open: (root: string) => Promise<void>;
  readonly close: () => Promise<void>;
}

/**
 * The open repository and its preview build, kept current from the sidecar's events: opening,
 * closing and every rebuild.
 */
export function useRepo(): UseRepo {
  const [state, setState] = useState<RepoState>();
  const [opening, setOpening] = useState<string>();
  const remember = useRecentRepos((store) => store.remember);

  useEffect(() => {
    let live = true;
    sidecar.repo().then(
      (next) => {
        if (live) {
          setState(next);
        }
      },
      (error: unknown) => {
        showError("Frame Studio's helper didn't start", error);
      },
    );
    const stop = sidecar.subscribe((event) => {
      if (event.type === "preview") {
        setState((current) =>
          current ? { ...current, preview: event.status } : current,
        );
      }
    });
    return () => {
      live = false;
      stop();
    };
  }, []);

  const open = async (root: string) => {
    setOpening(root);
    try {
      setState(await sidecar.openRepo(root));
      remember(root);
    } catch (error) {
      showError("Couldn't open that folder", error);
    } finally {
      setOpening(undefined);
    }
  };

  const close = async () => {
    try {
      setState(await sidecar.closeRepo());
    } catch (error) {
      showError("Couldn't close the repository", error);
    }
  };

  return { state, opening, open, close };
}

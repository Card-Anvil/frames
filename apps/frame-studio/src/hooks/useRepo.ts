import { showError } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";

import { sidecar } from "#/sidecar";
import type { NewRepoRequest, RepoState } from "#/sidecarProtocol";
import { useRecentRepos } from "#/stores/recentRepos";

export interface UseRepo {
  /** Undefined until the sidecar first answers. */
  readonly state: RepoState | undefined;
  /** The folder being opened, while it loads. */
  readonly opening: string | undefined;
  readonly open: (root: string) => Promise<void>;
  /** Makes a new repository and opens it. Rejects, for its form to show, when it can't. */
  readonly create: (request: NewRepoRequest) => Promise<void>;
  readonly close: () => Promise<void>;
  readonly retryInstall: () => Promise<void>;
  /**
   * Goes up each time the sidecar opens, reopens or closes a repository, as after switching
   * branches: what reads the repository's studio starts again from the one now open.
   */
  readonly generation: number;
}

/**
 * The open repository and its preview build, kept current from the sidecar's events: opening,
 * closing, installing its dependencies, and every rebuild.
 */
export function useRepo(): UseRepo {
  const [state, setState] = useState<RepoState>();
  const [opening, setOpening] = useState<string>();
  const [generation, setGeneration] = useState(0);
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
      } else if (event.type === "install") {
        setState((current) =>
          current ? { ...current, install: event.status } : current,
        );
      } else if (event.type === "repo") {
        setGeneration((current) => current + 1);
        // Opened once its dependencies installed, or opened or closed elsewhere: ask again.
        sidecar.repo().then(
          (next) => {
            if (live) {
              setState(next);
            }
          },
          (error: unknown) => {
            showError("Lost touch with Frame Studio's helper", error);
          },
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

  const create = async (request: NewRepoRequest) => {
    setState(await sidecar.createRepo(request));
    remember(request.dir);
  };

  const close = async () => {
    try {
      setState(await sidecar.closeRepo());
    } catch (error) {
      showError("Couldn't close the repository", error);
    }
  };

  const retryInstall = async () => {
    try {
      setState(await sidecar.retryInstall());
    } catch (error) {
      showError("Couldn't install again", error);
    }
  };

  return { state, opening, open, create, close, retryInstall, generation };
}

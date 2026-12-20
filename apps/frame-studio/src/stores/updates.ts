import { check, type Update } from "@tauri-apps/plugin-updater";
import { create } from "zustand";

/** How often an open app asks for a newer release. */
export const CHECK_EVERY_MS = 30 * 60 * 1000;

/** The parts of an update the app uses. */
export type AvailableUpdate = Pick<Update, "version" | "downloadAndInstall">;

/** The newest release, as the last check found it. Not persisted: every run asks again. */
interface UpdatesState {
  /** A newer release, ready to install; null when this one is the newest, or before a check. */
  update: AvailableUpdate | null;
  checking: boolean;
  /** When a check last answered, as an ISO time. */
  checkedAt: string | null;
}

export const useUpdates = create<UpdatesState>()(() => ({
  update: null,
  checking: false,
  checkedAt: null,
}));

let inFlight: Promise<AvailableUpdate | null> | undefined;

/**
 * Asks for a newer release. One check at a time: a second call while one is out gets its answer.
 * Rejects when offline or the endpoint fails; the timer's checks swallow that, a button's don't.
 */
export function checkForUpdate(): Promise<AvailableUpdate | null> {
  inFlight ??= (async () => {
    useUpdates.setState({ checking: true });
    try {
      const found = await check();
      useUpdates.setState({
        update: found,
        checkedAt: new Date().toISOString(),
      });
      return found;
    } finally {
      useUpdates.setState({ checking: false });
      inFlight = undefined;
    }
  })();
  return inFlight;
}

/**
 * Checks now and every half hour. Development builds never do: they'd always find the last
 * release, older or not. Returns how to stop.
 */
export function startUpdateChecks(): () => void {
  if (!import.meta.env.PROD) {
    return () => undefined;
  }
  const quietly = () => {
    // Offline, or no release yet: say nothing.
    checkForUpdate().catch(() => undefined);
  };
  quietly();
  const timer = setInterval(quietly, CHECK_EVERY_MS);
  return () => {
    clearInterval(timer);
  };
}

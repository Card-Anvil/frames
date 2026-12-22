import { useEffect, useEffectEvent } from "react";

/** How often to ask while waiting: GitHub allows a signed-in user 5,000 requests an hour. */
const EVERY_MS = 4000;
/** When to give up waiting: by then the user has gone, and coming back still checks. */
const FOR_MS = 15 * 60 * 1000;

/**
 * Calls `check` every few seconds while `active`, for something the user does in their browser
 * that the window can't be told about, such as giving Frame Studio a repository on GitHub.
 * Asking while they are still away is what lets the window come back to the front by itself once
 * it's done. A check still under way is waited for, never doubled, and it stops after a quarter
 * of an hour, calling `onGiveUp`.
 */
export function useCheckWhile(
  active: boolean,
  check: () => Promise<unknown>,
  onGiveUp?: () => void,
) {
  const handle = useEffectEvent(check);
  const giveUp = useEffectEvent(() => onGiveUp?.());
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    let asking = false;
    const tick = () => {
      if (asking) {
        return;
      }
      asking = true;
      void handle()
        .catch(() => undefined)
        .finally(() => {
          asking = false;
        });
    };
    const timer = setInterval(tick, EVERY_MS);
    const stop = setTimeout(() => {
      clearInterval(timer);
      giveUp();
    }, FOR_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [active]);
}

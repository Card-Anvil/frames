import { useEffect, useEffectEvent } from "react";

/**
 * Calls `onFocus` whenever the window comes back to the front: after the user has been in their
 * browser, say, changing on GitHub what Frame Studio can reach.
 */
export function useOnFocus(onFocus: () => void) {
  const handle = useEffectEvent(onFocus);
  useEffect(() => {
    const listener = () => {
      handle();
    };
    window.addEventListener("focus", listener);
    return () => {
      window.removeEventListener("focus", listener);
    };
  }, []);
}

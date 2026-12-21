/**
 * Dropping files on parts of the window. The webview receives a drop, not the element under the
 * pointer (`api.onFileDrop`), so a target marks itself with `data-file-drop` and is found by the
 * point the drop happened at.
 */
import { useEffect, useId, useRef } from "react";
import { create } from "zustand";

import { api } from "#/api";

type DropHandler = (paths: readonly string[]) => void;

const handlers = new Map<string, DropHandler>();

/** The target files are being dragged over, to light it up. */
const useActiveTarget = create<{ active: string | undefined }>(() => ({
  active: undefined,
}));

/** The drop target at a point in the window, if any. */
function targetAt(x: number, y: number): string | undefined {
  const element = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-file-drop]");
  return element?.dataset.fileDrop;
}

let started = false;

/** Starts listening for drops; once, from `main.tsx`. */
export function startFileDrops(): void {
  if (started) {
    return;
  }
  started = true;
  void api.onFileDrop((drop) => {
    const target = drop.kind === "leave" ? undefined : targetAt(drop.x, drop.y);
    useActiveTarget.setState({
      active: drop.kind === "over" ? target : undefined,
    });
    if (drop.kind === "drop" && target !== undefined && drop.paths.length > 0) {
      handlers.get(target)?.(drop.paths);
    }
  });
}

/**
 * Makes an element a place to drop files: spread `props` on it. `active` is true while files
 * are dragged over it.
 */
export function useFileDropTarget(onDrop: DropHandler): {
  readonly props: { readonly "data-file-drop": string };
  readonly active: boolean;
} {
  const id = useId();
  const latest = useRef(onDrop);
  useEffect(() => {
    latest.current = onDrop;
  });
  useEffect(() => {
    handlers.set(id, (paths) => {
      latest.current(paths);
    });
    return () => {
      handlers.delete(id);
    };
  }, [id]);
  const active = useActiveTarget((state) => state.active === id);
  return { props: { "data-file-drop": id }, active };
}

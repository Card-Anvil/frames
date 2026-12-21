import { create } from "zustand";

interface OpenFrame {
  /** The frame the editor shows, by slug; undefined until the studio lists its frames. */
  readonly slug: string | undefined;
  /** Shows `slug` in the editor. */
  readonly open: (slug: string | undefined) => void;
}

/**
 * Which frame the editor shows. A store, not the editor's own state, so the Frames dashboard can
 * open one.
 */
export const useOpenFrame = create<OpenFrame>()((set) => ({
  slug: undefined,
  open: (slug) => {
    set({ slug });
  },
}));

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** How many folders the start screen offers again. */
export const MAX_RECENT = 8;

/** The frames repositories opened before, newest first, kept between runs. */
interface RecentReposState {
  roots: string[];
  /** Puts `root` first, once. */
  remember: (root: string) => void;
  /** Takes `root` off the list, as when its folder is gone. */
  forget: (root: string) => void;
  reset: () => void;
}

const INITIAL = { roots: [] };

/** Folder paths compared as Windows compares them: case and slash direction aside. */
const sameFolder = (a: string, b: string) =>
  a.replaceAll("\\", "/").toLowerCase() ===
  b.replaceAll("\\", "/").toLowerCase();

export const useRecentRepos = create<RecentReposState>()(
  persist(
    (set) => ({
      ...INITIAL,
      remember: (root) => {
        set((state) => ({
          roots: [
            root,
            ...state.roots.filter((other) => !sameFolder(other, root)),
          ].slice(0, MAX_RECENT),
        }));
      },
      forget: (root) => {
        set((state) => ({
          roots: state.roots.filter((other) => !sameFolder(other, root)),
        }));
      },
      reset: () => {
        set(INITIAL);
      },
    }),
    {
      name: "frame-studio.recent-repos",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ roots: state.roots }),
    },
  ),
);

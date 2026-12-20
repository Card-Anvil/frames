import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Whether the user has been through the setup — Git, and GitHub — kept between runs. */
interface SetupState {
  done: boolean;
  /** Leaves the setup for the start screen. */
  finish: () => void;
  /** Shows the setup again. */
  reopen: () => void;
}

export const useSetup = create<SetupState>()(
  persist(
    (set) => ({
      done: false,
      finish: () => {
        set({ done: true });
      },
      reopen: () => {
        set({ done: false });
      },
    }),
    {
      name: "frame-studio.setup",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ done: state.done }),
    },
  ),
);

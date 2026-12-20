import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { useRecentRepos } from "#/stores/recentRepos";

import { StartScreen } from "./StartScreen";

const meta = {
  component: StartScreen,
  args: {
    opening: undefined,
    onOpen: fn(),
    onCreate: fn(async () => {}),
    onSetup: fn(),
  },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    useRecentRepos.getState().reset();
  },
} satisfies Meta<typeof StartScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing opened before: one button, to the folder picker. */
export const FirstRun: Story = {
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue("C:\\Users\\ada\\frames");
  },
  play: async ({ canvas, args, userEvent }) => {
    await expect(
      canvas.queryByRole("navigation", { name: "Opened before" }),
    ).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", { name: "Open a folder…" }),
    );
    await expect(args.onOpen).toHaveBeenCalledWith("C:\\Users\\ada\\frames");
  },
};

/** Cancelling the picker opens nothing. */
export const CancelsThePicker: Story = {
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Open a folder…" }),
    );
    await expect(args.onOpen).not.toHaveBeenCalled();
  },
};

/** Folders opened before, newest first, each a button. */
export const OpenedBefore: Story = {
  beforeEach: () => {
    useRecentRepos.getState().remember("C:\\Users\\ada\\old-frames");
    useRecentRepos.getState().remember("C:\\Users\\ada\\frames");
  },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "C:\\Users\\ada\\old-frames" }),
    );
    await expect(args.onOpen).toHaveBeenCalledWith(
      "C:\\Users\\ada\\old-frames",
    );
  },
};

/** While a folder loads. */
export const Opening: Story = {
  args: { opening: "C:\\Users\\ada\\frames" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("Loading the frames in C:\\Users\\ada\\frames…"),
    ).toBeVisible();
  },
};

/** New repository and Clone open their dialogs. */
export const MakesOrClones: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "New repository…" }),
    );
    // It fades in.
    const made = await screen.findByRole("dialog", {
      name: "New frames repository",
    });
    await waitFor(() => expect(made).toBeVisible());
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(
      canvas.getByRole("button", { name: "Clone from GitHub…" }),
    );
    // It fades in.
    const cloned = await screen.findByRole("dialog", {
      name: "Clone from GitHub",
    });
    await waitFor(() => expect(cloned).toBeVisible());
  },
};

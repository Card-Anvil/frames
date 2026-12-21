import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";

import { NewRepoDialog } from "./NewRepoDialog";

const meta = {
  component: NewRepoDialog,
  args: { open: true, onOpenChange: fn(), onCreate: fn(async () => {}) },
  beforeEach: () => {
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: { login: "ada", name: "Ada Lovelace", avatarUrl: "" },
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
    mocked(api.chooseFolder).mockResolvedValue("C:\\Users\\ada\\Documents");
  },
} satisfies Meta<typeof NewRepoDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Names it, picks where it goes, and makes it in a folder named for it, licensed to its maker. */
export const Makes: Story = {
  play: async ({ args, userEvent }) => {
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Ada's Frames",
    );
    // The signed-in account's name, to start with.
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Your name" })).toHaveValue(
        "Ada Lovelace",
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Choose…" }));
    await expect(
      await screen.findByText("C:\\Users\\ada\\Documents\\ada-s-frames"),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Make it" }));
    await expect(args.onCreate).toHaveBeenCalledWith({
      dir: "C:\\Users\\ada\\Documents\\ada-s-frames",
      name: "Ada's Frames",
      description: "",
      author: "Ada Lovelace",
    });
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
  },
};

/** A folder that won't do says why, and the dialog stays open. */
export const Refused: Story = {
  args: {
    onCreate: fn(async () => {
      throw new Error("C:\\Users\\ada\\Documents\\frames isn't empty.");
    }),
  },
  play: async ({ args, userEvent }) => {
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "frames",
    );
    await userEvent.click(screen.getByRole("button", { name: "Choose…" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Make it" }),
    );
    await expect(await screen.findByText(/isn't empty/)).toBeVisible();
    await expect(args.onOpenChange).not.toHaveBeenCalled();
  },
};

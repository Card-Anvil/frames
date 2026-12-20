import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, screen } from "storybook/test";

import { api } from "#/api";

import { CloneDialog } from "./CloneDialog";

const meta = {
  component: CloneDialog,
  args: { open: true, onOpenChange: fn(), onCloned: fn() },
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue("C:\\Users\\ada\\Documents");
  },
} satisfies Meta<typeof CloneDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Clones into a folder under the one chosen, then opens it. */
export const Clones: Story = {
  play: async ({ args, userEvent }) => {
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Repository" }),
      "github.com/ada/frames",
    );
    await userEvent.click(screen.getByRole("button", { name: "Choose…" }));
    await userEvent.click(await screen.findByRole("button", { name: "Clone" }));
    await expect(api.githubClone).toHaveBeenCalledWith(
      "github.com/ada/frames",
      "C:\\Users\\ada\\Documents",
    );
    await expect(args.onCloned).toHaveBeenCalledWith(
      "C:\\Users\\ada\\Documents\\frames",
    );
  },
};

/** What Git said, when it fails. */
export const Fails: Story = {
  beforeEach: () => {
    mocked(api.githubClone).mockRejectedValue(
      "git clone failed: Repository not found.",
    );
  },
  play: async ({ args, userEvent }) => {
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Repository" }),
      "ada/missing",
    );
    await userEvent.click(screen.getByRole("button", { name: "Choose…" }));
    await userEvent.click(await screen.findByRole("button", { name: "Clone" }));
    await expect(await screen.findByText(/Repository not found/)).toBeVisible();
    await expect(args.onCloned).not.toHaveBeenCalled();
  },
};

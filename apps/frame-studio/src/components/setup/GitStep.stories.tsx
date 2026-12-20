import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked } from "storybook/test";

import { api } from "#/api";

import { GitStep } from "./GitStep";

const meta = {
  component: GitStep,
} satisfies Meta<typeof GitStep>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Git installed: its version, and nothing to do. */
export const Installed: Story = {
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("Git 2.47.1 is installed."),
    ).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

/** No Git: where to get it, and a check once it's installed. */
export const Missing: Story = {
  beforeEach: () => {
    mocked(api.gitStatus).mockResolvedValueOnce({ version: null });
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText(/Git isn't installed/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Download Git" }));
    await expect(api.openInBrowser).toHaveBeenCalledWith(
      "https://git-scm.com/downloads",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Check again" }));
    await expect(
      await canvas.findByText("Git 2.47.1 is installed."),
    ).toBeVisible();
  },
};

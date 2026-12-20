import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen } from "storybook/test";

import { api } from "#/api";

import { PublishButton } from "./PublishButton";

const ROOT = "C:\\Users\\ada\\Ada's Frames";

const meta = {
  component: PublishButton,
  args: { root: ROOT },
} satisfies Meta<typeof PublishButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A folder already on GitHub has nothing to publish. */
export const AlreadyOnGitHub: Story = {
  play: async ({ canvas }) => {
    await expect(api.gitRemote).toHaveBeenCalledWith(ROOT);
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

/** A folder that isn't: named for the folder, public unless switched, and gone once published. */
export const Publishes: Story = {
  beforeEach: () => {
    mocked(api.gitRemote).mockResolvedValue(null);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Publish to GitHub" }),
    );
    await expect(
      await screen.findByRole("textbox", { name: "Repository name" }),
    ).toHaveValue("ada-s-frames");
    await userEvent.click(screen.getByRole("checkbox", { name: /Private/ }));
    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    await expect(api.githubPublish).toHaveBeenCalledWith(ROOT, {
      name: "ada-s-frames",
      description: "",
      private: true,
    });
    await expect(
      await screen.findByText("On GitHub as ada/frames"),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole("button", { name: "Publish to GitHub" }),
    ).toBeNull();
  },
};

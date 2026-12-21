import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, waitFor } from "storybook/test";

import { api } from "#/api";

import { RepoAccessNotice } from "./RepoAccessNotice";

const ROOT = "C:\\Users\\ada\\frames";
const INSTALL = "https://github.com/apps/frame-studio/installations/new";

const meta = {
  component: RepoAccessNotice,
  args: { root: ROOT },
} satisfies Meta<typeof RepoAccessNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Not given: says so, links to the install page, and checks again once given. */
export const NotGiven: Story = {
  tags: ["screenshot"],
  beforeEach: () => {
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: false,
      installUrl: INSTALL,
    });
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByText("Frame Studio can't reach ada/frames on GitHub"),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Give it access" }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledWith(INSTALL);
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: true,
      installUrl: INSTALL,
    });
    await userEvent.click(canvas.getByRole("button", { name: "Check again" }));
    await waitFor(() => expect(canvas.queryByText(/can't reach/)).toBeNull());
  },
};

/** Given, signed out, or not on GitHub: nothing to say. */
export const Given: Story = {
  play: async ({ canvas }) => {
    await expect(api.githubRepoAccess).toHaveBeenCalledWith(ROOT);
    await expect(canvas.queryByRole("alert")).toBeNull();
    await expect(canvas.queryByText(/can't reach/)).toBeNull();
  },
};

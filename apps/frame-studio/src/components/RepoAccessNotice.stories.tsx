import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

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

/**
 * Sent to GitHub to give it: the notice says it's watching, and once the repository is given it
 * goes away by itself, bringing the window back to the front and saying so.
 */
export const GoesOnceGiven: Story = {
  beforeEach: () => {
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: false,
      installUrl: INSTALL,
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Give it access" }),
    );
    await expect(
      await canvas.findByText(/this goes away, and the window comes back/),
    ).toBeVisible();
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: true,
      installUrl: INSTALL,
    });
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(canvas.queryByText(/can't reach/)).toBeNull());
    await expect(api.bringToFront).toHaveBeenCalled();
    await expect(
      await screen.findByText("Frame Studio can reach ada/frames now"),
    ).toBeInTheDocument();
  },
};

/** Back in the window without having been sent: it asks again, but brings nothing forward. */
export const AsksAgainOnReturn: Story = {
  beforeEach: () => {
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: false,
      installUrl: INSTALL,
    });
  },
  play: async ({ canvas }) => {
    await canvas.findByText("Frame Studio can't reach ada/frames on GitHub");
    mocked(api.githubRepoAccess).mockResolvedValue({
      repo: "ada/frames",
      signedIn: true,
      granted: true,
      installUrl: INSTALL,
    });
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(canvas.queryByText(/can't reach/)).toBeNull());
    await expect(api.bringToFront).not.toHaveBeenCalled();
  },
};

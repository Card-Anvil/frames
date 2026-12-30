import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, waitFor } from "storybook/test";

import { api } from "#/api";
import type { AccessibleRepo } from "#/bindings/AccessibleRepo";

import { GitHubRepos } from "./GitHubRepos";

const FRAMES: AccessibleRepo = {
  owner: "ada",
  name: "frames",
  private: false,
  htmlUrl: "https://github.com/ada/frames",
};
const DRAFTS: AccessibleRepo = {
  owner: "ada",
  name: "frame-drafts",
  private: true,
  htmlUrl: "https://github.com/ada/frame-drafts",
};

const meta = {
  component: GitHubRepos,
} satisfies Meta<typeof GitHubRepos>;

export default meta;
type Story = StoryObj<typeof meta>;

/** How many, and which: private ones marked, each opening on GitHub. */
export const Lists: Story = {
  beforeEach: () => {
    mocked(api.githubRepositories).mockResolvedValue([FRAMES, DRAFTS]);
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByText("Frame Studio can reach 2 repositories"),
    ).toBeVisible();
    const list = canvas.getByRole("list", {
      name: "Repositories Frame Studio can reach",
    });
    await expect(list).toHaveTextContent("ada/frames");
    await expect(
      canvas.getByRole("button", { name: /^ada\/frame-drafts\s*,\s*private$/ }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "ada/frames" }));
    await expect(api.openInBrowser).toHaveBeenCalledWith(FRAMES.htmlUrl);
  },
};

/** None given yet: says so, and where to give one. */
export const NoneYet: Story = {
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("Frame Studio can't reach any repositories yet"),
    ).toBeVisible();
    await expect(canvas.queryByRole("list")).toBeNull();
  },
};

/** None given, with somewhere to make one: a new GitHub account has none to choose. */
export const OffersToCreateOne: Story = {
  args: { onCreate: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await expect(await canvas.findByText(/No repositories\?/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Create one" }));
    await expect(args.onCreate).toHaveBeenCalled();
  },
};

/** Some given: no offer to make one. */
export const NoOfferOnceGiven: Story = {
  args: { onCreate: fn() },
  beforeEach: () => {
    mocked(api.githubRepositories).mockResolvedValue([FRAMES]);
  },
  play: async ({ canvas }) => {
    await canvas.findByText("Frame Studio can reach 1 repository");
    await expect(
      canvas.queryByRole("button", { name: "Create one" }),
    ).toBeNull();
  },
};

/**
 * Back from GitHub, where the user gave it a repository: the window coming to the front asks
 * again.
 */
export const AsksAgainOnReturn: Story = {
  play: async ({ canvas }) => {
    await canvas.findByText("Frame Studio can't reach any repositories yet");
    mocked(api.githubRepositories).mockResolvedValue([FRAMES]);
    window.dispatchEvent(new Event("focus"));
    await expect(
      await canvas.findByText("Frame Studio can reach 1 repository"),
    ).toBeVisible();
  },
};

/** GitHub didn't answer: why, and a way to ask again. */
export const WhenGitHubFails: Story = {
  beforeEach: () => {
    mocked(api.githubRepositories).mockRejectedValue("GitHub is down");
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText(/GitHub is down/)).toBeVisible();
    mocked(api.githubRepositories).mockResolvedValue([FRAMES, DRAFTS]);
    await userEvent.click(canvas.getByRole("button", { name: "Check again" }));
    await waitFor(() =>
      expect(
        canvas.getByText("Frame Studio can reach 2 repositories"),
      ).toBeVisible(),
    );
  },
};

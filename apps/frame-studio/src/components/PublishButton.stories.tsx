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

const NEW_REPO = "https://github.com/new?name=ada-s-frames&visibility=private";
const INSTALL = "https://github.com/apps/frame-studio/installations/new";

/**
 * A folder that isn't: named for the folder, public unless switched. The user makes it on GitHub
 * from a filled-in page and gives Frame Studio access; then it's pushed, and the button goes.
 */
export const Publishes: Story = {
  beforeEach: () => {
    mocked(api.gitRemote).mockResolvedValue(null);
    mocked(api.githubNewRepoUrl).mockResolvedValue(NEW_REPO);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Publish to GitHub" }),
    );
    await expect(
      await screen.findByRole("textbox", { name: "Repository name" }),
    ).toHaveValue("ada-s-frames");
    await userEvent.click(screen.getByRole("checkbox", { name: /Private/ }));
    await userEvent.click(
      screen.getByRole("button", { name: "Make it on GitHub" }),
    );
    await expect(api.githubNewRepoUrl).toHaveBeenCalledWith({
      name: "ada-s-frames",
      description: "",
      private: true,
    });
    await expect(api.openInBrowser).toHaveBeenCalledWith(NEW_REPO);
    await userEvent.click(
      await screen.findByRole("button", { name: "Give Frame Studio access" }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledWith(INSTALL);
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

/** Published before access was given: says so, and the steps stay to finish. */
export const NotGivenYet: Story = {
  beforeEach: () => {
    mocked(api.gitRemote).mockResolvedValue(null);
    mocked(api.githubNewRepoUrl).mockResolvedValue(NEW_REPO);
    mocked(api.githubPublish).mockRejectedValue(
      "Frame Studio can't reach ada/ada-s-frames yet. Make it on GitHub, then give Frame Studio access to it.",
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Publish to GitHub" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Make it on GitHub" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Publish" }),
    );
    await expect(
      await screen.findByText(/can't reach ada\/ada-s-frames yet/),
    ).toBeVisible();
    await expect(
      screen.getByRole("button", { name: "Give Frame Studio access" }),
    ).toBeVisible();
  },
};

/**
 * Sent to GitHub to make the repository and give it: the dialog watches for it among those given
 * to Frame Studio, and once it's there says so and brings the window back to the front.
 */
export const WatchesForTheRepository: Story = {
  beforeEach: () => {
    mocked(api.gitRemote).mockResolvedValue(null);
    mocked(api.githubNewRepoUrl).mockResolvedValue(NEW_REPO);
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: { login: "ada", name: "Ada", avatarUrl: "" },
      installUrl: INSTALL,
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Publish to GitHub" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Make it on GitHub" }),
    );
    await expect(await screen.findByText(/Waiting for GitHub/)).toBeVisible();
    mocked(api.githubRepositories).mockResolvedValue([
      {
        owner: "Ada",
        name: "Ada-S-Frames",
        private: false,
        htmlUrl: "https://github.com/Ada/Ada-S-Frames",
      },
    ]);
    window.dispatchEvent(new Event("focus"));
    await expect(
      await screen.findByText(/^Frame Studio can reach/),
    ).toHaveTextContent("Frame Studio can reach ada/ada-s-frames.");
    await expect(api.bringToFront).toHaveBeenCalled();
    await expect(screen.queryByText(/Waiting for GitHub/)).toBeNull();
  },
};

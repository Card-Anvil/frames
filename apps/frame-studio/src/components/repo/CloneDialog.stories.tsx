import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor } from "storybook/test";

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

/** Signed in: the repositories given to Frame Studio are a click away, and more can be given. */
export const PicksAGivenRepository: Story = {
  beforeEach: () => {
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: { login: "ada", name: "Ada", avatarUrl: "" },
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
    mocked(api.githubRepositories).mockResolvedValue([
      {
        owner: "ada",
        name: "frames",
        private: false,
        htmlUrl: "https://github.com/ada/frames",
      },
      {
        owner: "ada",
        name: "secret-frames",
        private: true,
        htmlUrl: "https://github.com/ada/secret-frames",
      },
    ]);
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /ada\/secret-frames/ }),
    );
    await expect(
      screen.getByRole("textbox", { name: "Repository" }),
    ).toHaveValue("github.com/ada/secret-frames");
    await userEvent.click(
      screen.getByRole("button", {
        name: /Not listed\? Give Frame Studio access/,
      }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledWith(
      "https://github.com/apps/frame-studio/installations/new",
    );
  },
};

/**
 * Sent to GitHub to give it a repository: once one is given, the window comes back to the front
 * with it listed, and chosen when none was.
 */
export const ChoosesTheOneGiven: Story = {
  beforeEach: () => {
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: { login: "ada", name: "Ada", avatarUrl: "" },
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Give Frame Studio access to a repository",
      }),
    );
    await expect(
      await screen.findByText(/Waiting for what you choose on GitHub/),
    ).toBeVisible();
    mocked(api.githubRepositories).mockResolvedValue([
      {
        owner: "ada",
        name: "frames",
        private: false,
        htmlUrl: "https://github.com/ada/frames",
      },
    ]);
    window.dispatchEvent(new Event("focus"));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Repository" })).toHaveValue(
        "github.com/ada/frames",
      ),
    );
    await expect(api.bringToFront).toHaveBeenCalled();
    await expect(
      screen.getByRole("button", { name: "ada/frames" }),
    ).toBeVisible();
  },
};

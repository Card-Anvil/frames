import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import type { GitHubAccount } from "#/bindings/GitHubAccount";

import { GitHubStep } from "./GitHubStep";

const ADA: GitHubAccount = {
  login: "ada",
  name: "Ada Lovelace",
  avatarUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
};

/** GitHub approving the sign-in under way, in a story that waits on it. */
let approve: (account: GitHubAccount) => void = () => undefined;

const meta = {
  component: GitHubStep,
} satisfies Meta<typeof GitHubStep>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Signing in, in one press: the code to enter, copied, and GitHub opened; then who signed in once
 * GitHub says so, with the window brought back to the front.
 */
export const SignsIn: Story = {
  beforeEach: () => {
    mocked(api.githubSignInFinish).mockReturnValue(
      new Promise((resolve) => {
        approve = resolve;
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Sign in with GitHub" }),
    );
    await expect(await canvas.findByLabelText("Your code")).toHaveTextContent(
      "WDJB-MJHT",
    );
    await waitFor(() =>
      expect(api.openInBrowser).toHaveBeenCalledWith(
        "https://github.com/login/device",
      ),
    );
    await expect(api.copyText).toHaveBeenCalledWith("WDJB-MJHT");
    await expect(await canvas.findByText(/Your code is copied/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Open GitHub again" }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledTimes(2);
    await expect(api.bringToFront).not.toHaveBeenCalled();
    approve(ADA);
    await expect(await canvas.findByText(/Signed in as/)).toHaveTextContent(
      "Signed in as ada.",
    );
    await expect(api.bringToFront).toHaveBeenCalled();
  },
};

/**
 * No browser opens (the window may not open the link, or nothing handles it): the address is
 * on the page beside the code, and a toast says so, with the link to copy.
 */
export const WhenTheBrowserWontOpen: Story = {
  beforeEach: () => {
    mocked(api.githubSignInFinish).mockReturnValue(
      new Promise(() => undefined),
    );
    mocked(api.openInBrowser).mockRejectedValue(
      new Error("Not allowed to open url https://github.com/login/device"),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Sign in with GitHub" }),
    );
    await expect(
      await canvas.findByText("https://github.com/login/device"),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.getByText(
          "Couldn't open your browser at https://github.com/login/device",
        ),
      ).toBeVisible(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Copy the link" }),
    );
    await expect(api.copyText).toHaveBeenLastCalledWith(
      "https://github.com/login/device",
    );
  },
};

/**
 * Signed in already: who, and a way out. Sent to choose repositories, it watches for them, and
 * comes back to the front once they change.
 */
export const SignedIn: Story = {
  beforeEach: () => {
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: ADA,
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText(/Signed in as/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Choose repositories" }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledWith(
      "https://github.com/apps/frame-studio/installations/new",
    );
    await expect(
      await canvas.findByText(/Waiting for what you choose on GitHub/),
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
    await expect(
      await canvas.findByText("Frame Studio can reach 1 repository"),
    ).toBeVisible();
    // Noticed once the list has drawn, in an effect.
    await waitFor(() => expect(api.bringToFront).toHaveBeenCalled());
    await expect(canvas.queryByText(/Waiting for what you choose/)).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }));
    await expect(api.githubSignOut).toHaveBeenCalled();
    await expect(
      await canvas.findByRole("button", { name: "Sign in with GitHub" }),
    ).toBeVisible();
  },
};

/**
 * Signed in, with no repository to choose: "Create one" opens GitHub's page for a new one, filled
 * in, and watches for it, since an app given every repository reaches it at once.
 */
export const CreatesARepository: Story = {
  beforeEach: () => {
    mocked(api.githubStatus).mockResolvedValue({
      available: true,
      account: ADA,
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Create one" }),
    );
    await expect(api.githubNewRepoUrl).toHaveBeenCalledWith({
      name: "frames",
      description: "",
      private: false,
    });
    await waitFor(() =>
      expect(api.openInBrowser).toHaveBeenCalledWith(
        "https://github.com/new?name=frames&visibility=public",
      ),
    );
    await expect(
      await canvas.findByText(/Waiting for what you choose on GitHub/),
    ).toBeVisible();
  },
};

/** Cancelling stops the wait, and offers signing in again. */
export const CancelsSigningIn: Story = {
  beforeEach: () => {
    mocked(api.githubSignInFinish).mockReturnValue(
      new Promise((_, reject) => {
        // What Rust answers once the wait is cancelled.
        mocked(api.githubSignInCancel).mockImplementation(async () => {
          reject(new Error("The sign-in was cancelled."));
          return undefined;
        });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Sign in with GitHub" }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Cancel" }),
    );
    await expect(api.githubSignInCancel).toHaveBeenCalled();
    await expect(
      await canvas.findByRole("button", { name: "Sign in with GitHub" }),
    ).toBeVisible();
  },
};

/** A build with no GitHub App, such as a development build: it says so, with nothing to press. */
export const Unavailable: Story = {
  beforeEach: () => {
    mocked(api.githubStatus).mockResolvedValue({
      available: false,
      account: null,
      installUrl: "https://github.com/apps/frame-studio/installations/new",
    });
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText(/can't sign in to GitHub/),
    ).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

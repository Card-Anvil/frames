import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { getFrames } from "#/editor/api/client";

import { ReleaseDialog } from "./ReleaseDialog";

const ROOT = "C:\\Users\\ada\\frames";

const meta = {
  component: ReleaseDialog,
  args: { root: ROOT },
} satisfies Meta<typeof ReleaseDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A new frame since the last release: minor is suggested, and says why. */
export const SuggestsMinor: Story = {
  tags: ["screenshot"],
  beforeEach: () => {
    mocked(getFrames).mockResolvedValue([
      {
        slug: "m15",
        id: "ada/m15",
        name: "M15",
        stale: false,
        layouts: ["normal"],
        private: false,
        errors: 0,
        warnings: 0,
      },
      {
        slug: "showcase",
        id: "ada/showcase",
        name: "Showcase",
        stale: false,
        layouts: ["normal"],
        private: false,
        errors: 0,
        warnings: 0,
      },
    ]);
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Release" }),
    );
    await waitFor(() =>
      expect(screen.getByText("Showcase is new.")).toBeVisible(),
    );
    await waitFor(() =>
      expect(screen.getByText("Next version: v1.3.0")).toBeVisible(),
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: /Notes/ }),
      "A showcase frame.",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Release v1.3.0" }),
    );
    await expect(api.release).toHaveBeenCalledWith(
      ROOT,
      "minor",
      "A showcase frame.",
    );
    await waitFor(() =>
      expect(screen.getByText("Starting on GitHub…")).toBeVisible(),
    );
  },
};

/** The suggestion can be overridden. */
export const Overridden: Story = {
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Release" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/The same frames and layouts/)).toBeVisible(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Major" }));
    await waitFor(() =>
      expect(screen.getByText("Suggested: patch.")).toBeVisible(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Release v2.0.0" }),
    );
    await expect(api.release).toHaveBeenCalledWith(ROOT, "major", "");
  },
};

/** A release that carries its index can be listed in the gallery, by its form, filled in. */
export const ListsInGallery: Story = {
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Release" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "List in the gallery" }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledWith(
      "https://github.com/Card-Anvil/frame-gallery/issues/new?template=list-my-frames.yml",
    );
  },
};

/** Before the first release: minor, no gallery yet, and a note about unpushed work. */
export const FirstRelease: Story = {
  beforeEach: () => {
    mocked(api.releaseStatus).mockResolvedValue({
      owner: "ada",
      name: "frames",
      htmlUrl: "https://github.com/ada/frames",
      defaultBranch: "main",
      latest: null,
      run: null,
      hasWorkflow: true,
    });
    mocked(api.gitChanges).mockResolvedValue({
      branch: "main",
      upstream: "origin/main",
      ahead: 2,
      behind: 0,
      staged: [],
      unstaged: [],
      conflicted: [],
    });
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Release" }),
    );
    await waitFor(() =>
      expect(screen.getByText("Nothing is released yet.")).toBeVisible(),
    );
    await waitFor(() =>
      expect(screen.getByText(/Some commits here aren't pushed/)).toBeVisible(),
    );
    await expect(
      screen.getByRole("button", { name: "Release v0.1.0" }),
    ).toBeEnabled();
    await expect(
      screen.getByRole("button", { name: "List in the gallery" }),
    ).toBeDisabled();
  },
};

/** A run in progress is followed, and linked. */
export const Releasing: Story = {
  beforeEach: () => {
    mocked(api.releaseStatus).mockResolvedValue({
      owner: "ada",
      name: "frames",
      htmlUrl: "https://github.com/ada/frames",
      defaultBranch: "main",
      latest: null,
      run: {
        id: 7,
        status: "in_progress",
        conclusion: null,
        htmlUrl: "https://github.com/ada/frames/actions/runs/7",
        createdAt: "2026-12-20T10:00:00Z",
      },
      hasWorkflow: true,
    });
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Release" }),
    );
    await waitFor(() => expect(screen.getByText("releasing")).toBeVisible());
    await expect(
      screen.getByRole("link", { name: /on GitHub/ }),
    ).toHaveAttribute("href", "https://github.com/ada/frames/actions/runs/7");
    await expect(
      screen.getByRole("button", { name: /^Release v/ }),
    ).toBeDisabled();
  },
};

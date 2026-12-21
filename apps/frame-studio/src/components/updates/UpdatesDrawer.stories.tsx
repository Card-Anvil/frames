import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { getFrame, getFrames } from "#/editor/api/client";
import { sidecar } from "#/sidecar";

import { UpdatesDrawer } from "./UpdatesDrawer";

const ROOT = "C:\\Users\\ada\\frames";
const PREVIEW = "C:\\Users\\ada\\AppData\\Roaming\\frame-studio\\preview";

const meta = {
  component: UpdatesDrawer,
  args: { root: ROOT, previewDir: PREVIEW },
  beforeEach: () => {
    mocked(api.gitRemote).mockResolvedValue(
      "https://github.com/ada/frames.git",
    );
    mocked(sidecar.updates).mockResolvedValue({
      frameKit: {
        installed: "0.11.0",
        latest: "0.11.3",
        notesUrl:
          "https://github.com/Card-Anvil/frames/releases/tag/frame-kit-v0.11.3",
        support: "ok",
        latestSupported: true,
      },
      scaffold: {
        managed: true,
        version: 1,
        latest: 2,
        pending: [{ to: 2, summary: "Run the checks on every pull request" }],
      },
      actions: [
        {
          file: ".github/workflows/validate.yml",
          action: "actions/checkout",
          from: "v6",
          to: "v7",
        },
      ],
    });
    mocked(api.dependabotPulls).mockResolvedValue([
      {
        number: 12,
        title: "Bump sharp from 0.34.1 to 0.34.2",
        htmlUrl: "https://github.com/ada/frames/pull/12",
        author: "dependabot[bot]",
      },
    ]);
  },
} satisfies Meta<typeof UpdatesDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each kind of update, counted on the button. */
export const Lists: Story = {
  tags: ["screenshot"],
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Updates\s*4/ }),
    );
    await waitFor(() =>
      expect(screen.getByText("0.11.0 → 0.11.3")).toBeVisible(),
    );
    await expect(
      screen.getByText("Run the checks on every pull request"),
    ).toBeVisible();
    await expect(screen.getByText("actions/checkout v6 → v7")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: /#12 Bump sharp/ }),
    );
    await expect(api.openInBrowser).toHaveBeenCalledWith(
      "https://github.com/ada/frames/pull/12",
    );
  },
};

/** Update everything: on a branch, then kept as a pull request. */
export const UpdatesEverything: Story = {
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Updates/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Update everything" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Start the update" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/Every frame passed its checks/)).toBeVisible(),
    );
    await expect(api.gitStartBranch).toHaveBeenCalledWith(
      ROOT,
      "update/frame-kit-0.11.3-setup-actions",
    );
    await expect(sidecar.updateFrameKit).toHaveBeenCalledWith("0.11.3");
    await expect(sidecar.migrateScaffold).toHaveBeenCalled();
    await expect(sidecar.updateActions).toHaveBeenCalled();
    await expect(sidecar.openRepo).toHaveBeenCalledWith(ROOT);
    await userEvent.click(
      screen.getByRole("button", { name: "Keep it: open a pull request" }),
    );
    await waitFor(() =>
      expect(api.gitCommit).toHaveBeenCalledWith(
        ROOT,
        "Update frame-kit to 0.11.3, the repository's setup and the workflows' actions",
      ),
    );
    await expect(api.gitPush).toHaveBeenCalledWith(ROOT);
    await expect(api.openPull).toHaveBeenCalled();
  },
};

/** A long review keeps its buttons in sight, at the drawer's foot. */
export const LongReview: Story = {
  beforeEach: () => {
    const slugs = Array.from(
      { length: 12 },
      (_, index) => `frame-${String(index + 1)}`,
    );
    mocked(getFrames).mockResolvedValue(
      slugs.map((slug) => ({
        slug,
        id: `ada/${slug}`,
        name: slug,
        stale: false,
        layouts: ["normal", "saga"],
        private: false,
        errors: 0,
        warnings: 0,
      })),
    );
    mocked(getFrame).mockImplementation(async (slug) => ({
      slug,
      id: `ada/${slug}`,
      name: slug,
      revision: 1,
      canvas: { width: 3264, height: 4440 },
      frame: {},
      slots: ["normal", "saga"].map((layout) => ({
        key: "boxes",
        kind: "boxes" as const,
        required: true,
        variant: null,
        layout,
        path: ["config", "layouts", layout, "boxes"],
      })),
      sourceFiles: [],
      problems: [],
      stale: false,
    }));
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Updates/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Update everything" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Start the update" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/Every frame passed its checks/)).toBeVisible(),
    );
    const keep = screen.getByRole("button", {
      name: "Keep it: open a pull request",
    });
    // The drawer body scrolls in its scroll area's viewport.
    const body = screen
      .getByText(/Every frame passed its checks/)
      .closest(".chakra-scroll-area__viewport");
    await expect(body).not.toBeNull();
    const view = body?.getBoundingClientRect();
    // The review runs past the drawer, and the button is still inside what it shows.
    await expect(body?.scrollHeight ?? 0).toBeGreaterThan(
      body?.clientHeight ?? 0,
    );
    await expect(keep.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      view?.bottom ?? 0,
    );
  },
};

/** A frame that fails its checks stops the update, and undo puts everything back. */
export const FailsAndUndoes: Story = {
  beforeEach: () => {
    mocked(sidecar.validate).mockResolvedValue({
      ok: false,
      output: "frames/m15: config.canvas.width must be a whole number",
    });
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Updates/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Update everything" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Start the update" }),
    );
    await waitFor(() =>
      expect(screen.getByText("The update stopped")).toBeVisible(),
    );
    await expect(screen.getByText(/must be a whole number/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(api.gitAbandonBranch).toHaveBeenCalledWith(
        ROOT,
        expect.stringMatching(/^update\//),
        "main",
      ),
    );
    await expect(sidecar.reinstall).toHaveBeenCalled();
  },
};

/** A repository on a newer frame-kit than this app edits asks for an app update. */
export const NeedsNewerApp: Story = {
  beforeEach: () => {
    mocked(sidecar.updates).mockResolvedValue({
      frameKit: {
        installed: "0.12.0",
        latest: "0.12.0",
        notesUrl: null,
        support: "app-behind",
        latestSupported: false,
      },
      scaffold: { managed: true, version: 1, latest: 1, pending: [] },
      actions: [],
    });
    mocked(api.dependabotPulls).mockResolvedValue([]);
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Updates" }),
    );
    await waitFor(() =>
      expect(
        screen.getByText("This repository needs a newer Frame Studio"),
      ).toBeVisible(),
    );
    await expect(
      screen.getByRole("button", { name: "Update everything" }),
    ).toBeDisabled();
  },
};

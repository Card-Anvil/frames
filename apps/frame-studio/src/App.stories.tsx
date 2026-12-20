import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { sidecar } from "#/sidecar";
import type { RepoState } from "#/sidecarProtocol";
import { useRecentRepos } from "#/stores/recentRepos";

import { App } from "./App";

const PREVIEW_DIR = "C:\\Users\\ada\\AppData\\Roaming\\frame-studio\\preview";
const ROOT = "C:\\Users\\ada\\frames";

const OPEN: RepoState = {
  root: ROOT,
  previewDir: PREVIEW_DIR,
  preview: {
    dir: PREVIEW_DIR,
    building: false,
    lastBuild: {
      frames: ["m15", "retro"],
      problems: [],
      milliseconds: 4200,
      at: "2026-12-20T18:00:00.000Z",
    },
    error: null,
  },
};

const meta = {
  component: App,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    useRecentRepos.getState().reset();
  },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The start screen: nothing open yet, and a folder opened before. */
export const Start: Story = {
  // A scene for `pnpm --filter frame-studio screenshots`, the whole window.
  tags: ["screenshot"],
  beforeEach: () => {
    useRecentRepos.getState().remember(ROOT);
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("navigation", { name: "Opened before" }),
    ).toHaveTextContent(ROOT);
  },
};

/** Opening a folder from the picker loads it, names it in the header and remembers it. */
export const OpensAFolder: Story = {
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue(ROOT);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    );
    await expect(sidecar.openRepo).toHaveBeenCalledWith(ROOT);
    await expect(
      await canvas.findByRole("button", { name: "Close repository" }),
    ).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(
      "frames",
    );
    await expect(useRecentRepos.getState().roots).toEqual([ROOT]);
  },
};

/** A repository open: closing it goes back to the start screen. */
export const ClosesTheRepository: Story = {
  beforeEach: () => {
    mocked(sidecar.repo).mockResolvedValue(OPEN);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Close repository" }),
    );
    await expect(sidecar.closeRepo).toHaveBeenCalled();
    await expect(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
  },
};

/** A folder that won't open says why, and leaves the start screen up. */
export const WhenAFolderWontOpen: Story = {
  beforeEach: () => {
    mocked(api.chooseFolder).mockResolvedValue("C:\\nowhere");
    mocked(sidecar.openRepo).mockRejectedValue(
      new Error("C:\\nowhere is not a folder"),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Open a folder…" }),
    );
    // Toasts render in a portal, outside the story's canvas, and animate in.
    await waitFor(() =>
      expect(screen.getByText("Couldn't open that folder")).toBeVisible(),
    );
    await expect(
      canvas.getByRole("button", { name: "Open a folder…" }),
    ).toBeVisible();
  },
};

/** The helper process that hosts frame-kit didn't start. */
export const WhenTheHelperFails: Story = {
  beforeEach: () => {
    mocked(sidecar.repo).mockRejectedValue(
      new Error("couldn't start node: not found"),
    );
  },
  play: async () => {
    await waitFor(() =>
      expect(
        screen.getByText("Frame Studio's helper didn't start"),
      ).toBeVisible(),
    );
  },
};

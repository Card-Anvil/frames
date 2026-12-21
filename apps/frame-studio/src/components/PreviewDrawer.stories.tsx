import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import type { BuildProblem, PreviewStatus } from "#/sidecarProtocol";

import { PreviewDrawer } from "./PreviewDrawer";

const DIR = "C:\\Users\\ada\\AppData\\Roaming\\frame-studio\\preview";

const built = (problems: BuildProblem[]): PreviewStatus => ({
  dir: DIR,
  building: false,
  lastBuild: {
    frames: ["m15", "retro"],
    problems,
    milliseconds: 4200,
    at: "2026-12-20T18:00:00.000Z",
  },
  error: null,
});

const meta = {
  component: PreviewDrawer,
  args: { previewDir: DIR, status: built([]) },
} satisfies Meta<typeof PreviewDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Built: the folder to link, with a Copy button that copies it. */
export const Built: Story = {
  tags: ["screenshot"],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Preview in Card Anvil" }),
    );
    const drawer = await screen.findByRole("dialog", {
      name: "Preview in Card Anvil",
    });
    await waitFor(() => expect(drawer).toBeVisible());
    await expect(screen.getByText(/Built 2 frames/)).toBeVisible();
    await expect(
      screen.getByRole("textbox", { name: "Preview folder" }),
    ).toHaveValue(DIR);
    await userEvent.click(screen.getByRole("button", { name: "Copy" }));
    await expect(api.copyText).toHaveBeenCalledWith(DIR);
  },
};

/** Card Anvil's link carries the folder; Card Anvil confirms before linking it. */
export const OpensCardAnvil: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Preview in Card Anvil" }),
    );
    const open = await screen.findByRole("button", {
      name: "Open in Card Anvil",
    });
    await waitFor(() => expect(open).toBeVisible());
    await userEvent.click(open);
    await expect(api.linkInCardAnvil).toHaveBeenCalledWith(DIR);
  },
};

/** Building for the first time. */
export const Building: Story = {
  args: {
    status: { dir: DIR, building: true, lastBuild: null, error: null },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Preview in Card Anvil" }),
    );
    const shown = await screen.findByText("Building your frames…");
    await waitFor(() => expect(shown).toBeVisible());
  },
};

/** A frame with a problem isn't built, and says why. */
export const WithProblems: Story = {
  args: {
    status: built([
      {
        severity: "error",
        frame: "retro",
        message: "config.layouts.saga.boxes.title: Required",
      },
    ]),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Preview in Card Anvil" }),
    );
    const shown = await screen.findByText("1 problem, not built");
    await waitFor(() => expect(shown).toBeVisible());
    await expect(
      screen.getByText("config.layouts.saga.boxes.title: Required"),
    ).toBeVisible();
  },
};

/** The build itself failed. */
export const Failed: Story = {
  args: {
    status: {
      dir: DIR,
      building: false,
      lastBuild: null,
      error: "No frames found under C:\\Users\\ada\\frames",
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Preview in Card Anvil" }),
    );
    const shown = await screen.findByText("The build failed");
    await waitFor(() => expect(shown).toBeVisible());
  },
};

/** No repository open: the folder is still there to link ahead of time. */
export const NothingOpen: Story = {
  args: { status: null },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Preview in Card Anvil" }),
    );
    const shown = await screen.findByText(
      "Open a repository to build its frames.",
    );
    await waitFor(() => expect(shown).toBeVisible());
  },
};

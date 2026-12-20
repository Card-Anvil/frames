import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { InstallScreen } from "./InstallScreen";

const ROOT = "C:\\Users\\ada\\my-frames";
const LOG = [
  "Lockfile is up to date, resolution step is skipped",
  "Progress: resolved 214, reused 0, downloaded 96, added 96",
];

const meta = {
  component: InstallScreen,
  parameters: { layout: "fullscreen" },
  args: {
    root: ROOT,
    status: { state: "running", log: LOG, error: null },
    onRetry: fn(),
  },
} satisfies Meta<typeof InstallScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Installing: what's happening, and its output as it comes. */
export const Running: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("Getting this repository ready"),
    ).toBeVisible();
    await expect(canvas.getByRole("log")).toHaveTextContent("downloaded 96");
    await expect(
      canvas.queryByRole("button", { name: "Try again" }),
    ).toBeNull();
  },
};

/** A failed install says so, keeps its output, and can be tried again. */
export const Failed: Story = {
  args: {
    status: {
      state: "failed",
      log: [
        ...LOG,
        "ERR_PNPM_FETCH_404  GET https://registry.npmjs.org/x: Not Found",
      ],
      error: "Installing failed (exit code 1).",
    },
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByText("Couldn't install what this repository needs"),
    ).toBeVisible();
    await expect(canvas.getByRole("log")).toHaveTextContent(
      "ERR_PNPM_FETCH_404",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};

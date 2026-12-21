import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen } from "storybook/test";

import { sidecar } from "#/sidecar";

import { ScaffoldNotice } from "./ScaffoldNotice";

const BEHIND = {
  managed: true,
  version: 0,
  latest: 1,
  pending: [
    { to: 1, summary: "Remove the studio script: Frame Studio is an app now." },
  ],
};

const meta = {
  component: ScaffoldNotice,
} satisfies Meta<typeof ScaffoldNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Up to date: nothing to say. */
export const UpToDate: Story = {
  play: async ({ canvas }) => {
    await expect(sidecar.scaffoldStatus).toHaveBeenCalled();
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};

/** Behind: says what would change, and goes once it has. */
export const Behind: Story = {
  beforeEach: () => {
    mocked(sidecar.scaffoldStatus).mockResolvedValue(BEHIND);
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByText(/Remove the studio script/),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Update it" }));
    await expect(sidecar.migrateScaffold).toHaveBeenCalled();
    await expect(
      await screen.findByText("Updated the repository's setup"),
    ).toBeInTheDocument();
    await expect(canvas.queryByText(/Remove the studio script/)).toBeNull();
  },
};

/** A repository Frame Studio didn't make is left alone. */
export const NotManaged: Story = {
  beforeEach: () => {
    mocked(sidecar.scaffoldStatus).mockResolvedValue({
      ...BEHIND,
      managed: false,
    });
  },
  play: async ({ canvas }) => {
    await expect(sidecar.scaffoldStatus).toHaveBeenCalled();
    await expect(canvas.queryByText(/setup is behind/)).toBeNull();
  },
};

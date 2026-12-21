import type { Meta, StoryObj } from "@storybook/react-vite";
import { check } from "@tauri-apps/plugin-updater";
import { expect, screen, waitFor } from "storybook/test";

import { CheckForUpdates } from "./CheckForUpdates";

const meta = {
  component: CheckForUpdates,
} satisfies Meta<typeof CheckForUpdates>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A development build, as Storybook is, says it doesn't update rather than checking. */
export const InDevelopment: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Check for updates" }),
    );
    const toast = await screen.findByText(
      "Development builds don't update themselves",
    );
    // Toasts slide in.
    await waitFor(() => expect(toast).toBeVisible());
    await expect(check).not.toHaveBeenCalled();
  },
};

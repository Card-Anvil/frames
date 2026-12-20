import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { sidecar } from "#/sidecar";

import { NewFrameDialog } from "./NewFrameDialog";

const meta = {
  component: NewFrameDialog,
} satisfies Meta<typeof NewFrameDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Suggests an id under the repository's GitHub owner, offers only the layouts its frame-kit
 * knows, and makes the frame with the layouts picked.
 */
export const Makes: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New frame" }));
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Old Parchment",
    );
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Id" })).toHaveValue(
        "io.github.ada.old-parchment",
      ),
    );
    await expect(screen.getByRole("textbox", { name: "Made by" })).toHaveValue(
      "Ada Lovelace",
    );
    await expect(
      screen.getByRole("checkbox", { name: /Station/ }),
    ).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Saga/ }));
    await userEvent.click(screen.getByRole("button", { name: "Make it" }));
    await expect(sidecar.createFrame).toHaveBeenCalledWith({
      name: "Old Parchment",
      slug: "old-parchment",
      id: "io.github.ada.old-parchment",
      description: "",
      author: "Ada Lovelace",
      license: "CC-BY-4.0",
      layouts: ["normal", "saga"],
    });
  },
};

/** What the sidecar refused, in its words. */
export const Refused: Story = {
  beforeEach: () => {
    mocked(sidecar.createFrame).mockRejectedValue(
      new Error("A frame called m15 is already here. Pick another name."),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New frame" }));
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "M15",
    );
    await userEvent.click(screen.getByRole("button", { name: "Make it" }));
    await expect(await screen.findByText(/already here/)).toBeVisible();
  },
};

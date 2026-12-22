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
 * Suggests an id under the repository's GitHub owner, lists the example's layouts by family,
 * and makes the frame with the layouts and variants picked.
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
    await expect(screen.getByRole("group", { name: "Sagas" })).toBeVisible();
    // Showcase changes only Station, which isn't picked.
    await expect(
      screen.getByRole("checkbox", { name: /Showcase/ }),
    ).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Saga/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /Textless/ }));
    await userEvent.click(screen.getByRole("button", { name: "Make it" }));
    await expect(sidecar.createFrame).toHaveBeenCalledWith({
      name: "Old Parchment",
      slug: "old-parchment",
      id: "io.github.ada.old-parchment",
      description: "",
      author: "Ada Lovelace",
      license: "CC-BY-4.0",
      layouts: ["normal", "saga"],
      variants: ["textless"],
    });
  },
};

/** Pick all takes every layout, and a variant follows the layouts it changes. */
export const PicksAll: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New frame" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Pick all" }),
    );
    for (const name of [/^Normal/, /^Station/, /^Saga/]) {
      await expect(screen.getByRole("checkbox", { name })).toBeChecked();
    }
    await expect(
      screen.getByRole("checkbox", { name: /Showcase/ }),
    ).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Pick none" }));
    await expect(
      screen.getByRole("button", { name: "Make it" }),
    ).toBeDisabled();
  },
};

/** A repository whose frame-kit is older than the example can't take a frame until it updates. */
export const OldFrameKit: Story = {
  beforeEach: () => {
    mocked(sidecar.newFrameOptions).mockResolvedValue({
      layouts: [
        {
          key: "normal",
          group: "Regular",
          label: "Normal",
          description: "Most cards.",
        },
      ],
      variants: [],
      blocked:
        "This repository has frame-kit 0.11.2, and a new frame needs 0.14.1 or newer. Update frame-kit first, from the Updates drawer.",
      owner: null,
      author: null,
    });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New frame" }));
    await waitFor(() =>
      expect(screen.getByText(/frame-kit 0\.11\.2/)).toBeVisible(),
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: "Name" }),
      "Parchment",
    );
    await expect(
      screen.getByRole("button", { name: "Make it" }),
    ).toBeDisabled();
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

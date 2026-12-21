import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, waitFor } from "storybook/test";

import { SharedEditDialog } from "./SharedEditDialog";

const meta = {
  component: SharedEditDialog,
  args: {
    owner: "token · boxes",
    shared: [
      {
        variant: null,
        layout: "normal",
        boxSet: "boxes",
        path: ["config", "layouts", "normal", "boxes", "title", "x"],
      },
      {
        variant: null,
        layout: "modal_dfc",
        boxSet: "boxes",
        path: ["config", "layouts", "modal_dfc", "boxes", "title", "x"],
      },
      {
        variant: null,
        layout: "modal_dfc",
        boxSet: "backBoxes",
        path: ["config", "layouts", "modal_dfc", "backBoxes", "title", "x"],
      },
    ],
    onConfirm: fn(),
    onFork: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof SharedEditDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A value three other box sets read: change them all, or only the one being edited. */
export const Change: Story = {
  tags: ["screenshot"],
  play: async ({ args, userEvent }) => {
    const dialog = await waitFor(() => screen.getByRole("alertdialog"));
    await expect(dialog).toHaveTextContent("This value is shared");
    await expect(dialog).toHaveTextContent("modal_dfc · backBoxes");
    await userEvent.click(
      screen.getByRole("button", { name: "Only token · boxes" }),
    );
    await expect(args.onFork).toHaveBeenCalled();
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

/** Applying to every box set that reads it. */
export const ApplyToAll: Story = {
  play: async ({ args, userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Apply to all 4" }),
    );
    await expect(args.onConfirm).toHaveBeenCalled();
  },
};

/** Adding a field to a box other box sets read. */
export const Add: Story = {
  args: { action: "add" },
  play: async () => {
    const dialog = await waitFor(() => screen.getByRole("alertdialog"));
    await expect(dialog).toHaveTextContent("This box is shared");
  },
};

/** An added field whose value is an object can't be given to one box set alone. */
export const NoFork: Story = {
  args: { action: "add", onFork: undefined },
  play: async () => {
    await waitFor(() => screen.getByRole("alertdialog"));
    await expect(
      screen.queryByRole("button", { name: /^Only / }),
    ).not.toBeInTheDocument();
    await expect(
      screen.getByText(/give it its own value in the source first/),
    ).toBeInTheDocument();
  },
};

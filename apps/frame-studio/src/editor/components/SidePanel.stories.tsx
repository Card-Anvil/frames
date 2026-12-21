import { Box, Grid, Text } from "@chakra-ui/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { SidePanel } from "./SidePanel";

const meta = {
  component: SidePanel,
  parameters: { layout: "fullscreen" },
  args: {
    side: "end",
    title: "Settings",
    docked: false,
    open: true,
    onClose: fn(),
    children: <Text p="3">Card shape, settings and sample text</Text>,
  },
  // As the editor lays it out: beside the card, or over its edge.
  render: (args) => (
    <Grid
      h="20rem"
      position="relative"
      templateColumns={args.docked ? "minmax(0, 1fr) 300px" : "minmax(0, 1fr)"}
    >
      <Box as="section" bg="bg.muted" aria-label="Card" />
      <SidePanel {...args} />
    </Grid>
  ),
} satisfies Meta<typeof SidePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No room to dock it: a sheet over the card's edge, named and closed from its header. */
export const Sheet: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const sheet = canvas.getByRole("region", { name: "Settings" });
    await expect(sheet).toHaveTextContent(
      "Card shape, settings and sample text",
    );
    await expect(canvas.getByRole("region", { name: "Card" })).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Close settings" }),
    );
    await expect(args.onClose).toHaveBeenCalled();
  },
};

/** A closed sheet takes nothing from the card. */
export const SheetClosed: Story = {
  args: { open: false },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Card shape/)).toBeNull();
  },
};

/** Room for it: a column beside the card, with no header of its own to close it by. */
export const Docked: Story = {
  args: { docked: true, open: false },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("Card shape, settings and sample text"),
    ).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Close/ })).toBeNull();
  },
};

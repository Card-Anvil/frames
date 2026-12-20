import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Avatar } from "./avatar";

const meta = {
  component: Avatar,
  args: { name: "Ada Lovelace" },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No image: the name's initials. */
export const Initials: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AL")).toBeVisible();
  },
};

/** An image that doesn't load falls back to the initials. */
export const BrokenImage: Story = {
  args: { src: "data:image/png;base64,broken" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("AL")).toBeVisible();
  },
};

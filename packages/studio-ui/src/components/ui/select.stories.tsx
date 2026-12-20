import { createListCollection } from "@chakra-ui/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import {
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectRoot,
  SelectTrigger,
  SelectValueText,
} from "./select";

interface Layout {
  value: string;
  label: string;
}

const layouts = createListCollection<Layout>({
  items: [
    { value: "normal", label: "Normal" },
    { value: "saga", label: "Saga" },
    { value: "battle", label: "Battle" },
  ],
});

const meta = {
  component: SelectRoot,
  // `render` supplies the children; `null` satisfies the type.
  args: {
    collection: layouts,
    defaultValue: ["normal"],
    onValueChange: fn(),
    width: "240px",
    children: null,
  },
  render: (args) => (
    <SelectRoot {...args}>
      <SelectLabel>Layout</SelectLabel>
      <SelectTrigger>
        <SelectValueText placeholder="Pick a layout" />
      </SelectTrigger>
      <SelectContent>
        {layouts.items.map((item) => (
          <SelectItem key={item.value} item={item}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </SelectRoot>
  ),
} satisfies Meta<typeof SelectRoot<Layout>>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opens from its trigger, and a choice closes it with the new value. */
export const Default: Story = {
  play: async ({ canvas, args }) => {
    const trigger = canvas.getByRole("combobox", { name: "Layout" });
    await expect(trigger).toHaveTextContent("Normal");
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Saga" }));
    await waitFor(() =>
      expect(args.onValueChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ value: ["saga"] }),
      ),
    );
  },
};

/** Nothing chosen: the placeholder shows. */
export const Empty: Story = {
  args: { defaultValue: [] },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("combobox", { name: "Layout" }),
    ).toHaveTextContent("Pick a layout");
  },
};

export const Small: Story = { args: { size: "sm" } };

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { NativeSelectField, NativeSelectRoot } from "./native-select";

const meta = {
  component: NativeSelectRoot,
  render: () => (
    <NativeSelectRoot>
      <NativeSelectField
        aria-label="Licence"
        defaultValue="MIT"
        items={["CC-BY-4.0", { value: "MIT", label: "MIT" }]}
      />
    </NativeSelectRoot>
  ),
} satisfies Meta<typeof NativeSelectRoot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Chooses: Story = {
  play: async ({ canvas, userEvent }) => {
    const select = canvas.getByRole("combobox", { name: "Licence" });
    await expect(select).toHaveValue("MIT");
    await userEvent.selectOptions(select, "CC-BY-4.0");
    await expect(select).toHaveValue("CC-BY-4.0");
  },
};

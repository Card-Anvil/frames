import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked, screen, waitFor } from "storybook/test";

import { getSchema } from "../api/client";
import type { TextBox } from "../api/types";
import type { JsonSchema } from "../lib/schema";
import { Inspector } from "./Inspector";

/** A text box as frame-kit's schema describes one, small: geometry, an enum, a flag. */
const SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    config: {
      type: "object",
      properties: {
        boxes: {
          type: "object",
          additionalProperties: { $ref: "#/$defs/textBox" },
        },
      },
    },
  },
  $defs: {
    textBox: {
      type: "object",
      properties: {
        x: { type: "number" },
        y: { type: "number" },
        width: { type: "number" },
        height: { type: "number" },
        fontSize: { type: "number" },
        textAlign: { type: "string", enum: ["left", "center", "right"] },
        verticalAlign: { type: "string", enum: ["top", "center"] },
        fontFamily: { type: "string" },
        shadow: { type: "boolean" },
      },
      required: ["x", "y", "width", "height"],
    },
  },
};

const BOX: TextBox = {
  x: 390,
  y: 2766,
  width: 2471,
  height: 1180,
  fontSize: 116,
  textAlign: "left",
  shadow: false,
};

const meta = {
  component: Inspector,
  args: {
    slug: "story",
    boxKey: "rules",
    box: BOX,
    basePath: ["config", "boxes"],
    state: { border: "default", settings: {} },
    editable: true,
    onChange: fn(),
    frame: { config: { boxes: { rules: BOX } } },
    fontFamilies: ["Beleren", "MPlantin"],
  },
  beforeEach: () => {
    mocked(getSchema).mockResolvedValue(SCHEMA);
  },
} satisfies Meta<typeof Inspector>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An enum such as textAlign is a list of its choices; picking one writes it. */
export const EnumIsASelect: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const align = await canvas.findByRole("combobox", { name: "textAlign" });
    await expect(align).toHaveValue("left");
    await userEvent.selectOptions(align, "right");
    await expect(args.onChange).toHaveBeenCalledWith(
      "rules",
      "textAlign",
      "right",
    );
  },
};

/** A number is written once it's typed, not a digit at a time. */
export const NumberWritesOnEnter: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const size = await canvas.findByRole("spinbutton", { name: "fontSize" });
    await userEvent.clear(size);
    await userEvent.type(size, "120");
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await expect(args.onChange).toHaveBeenCalledTimes(1);
    await expect(args.onChange).toHaveBeenCalledWith("rules", "fontSize", 120);
  },
};

/** A flag is a switch. */
export const FlagIsASwitch: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("checkbox", { name: "shadow" }),
    );
    await expect(args.onChange).toHaveBeenCalledWith("rules", "shadow", true);
  },
};

/** Fields the schema allows and the box doesn't write can be added. */
export const AddsAField: Story = {
  play: async ({ canvas }) => {
    const add = await canvas.findByRole("combobox", {
      name: "A field to add to the box",
    });
    await waitFor(() =>
      expect(
        [...(add as HTMLSelectElement).options].map((option) => option.value),
      ).toEqual(["", "verticalAlign", "fontFamily"]),
    );
    await expect(screen.queryByText("read-only")).toBeNull();
  },
};

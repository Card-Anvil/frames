import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { api } from "#/api";
import { sidecar } from "#/sidecar";

import {
  addFont,
  postChange,
  postEdits,
  postMeta,
  putAsset,
} from "../api/client";
import { STORY_PAYLOAD } from "./fixtures";
import { FrameDrawer } from "./FrameDrawer";

const meta = {
  component: FrameDrawer,
  args: {
    payload: STORY_PAYLOAD,
    artSlots: STORY_PAYLOAD.slots,
    editable: true,
  },
} satisfies Meta<typeof FrameDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

const open = async (
  userEvent: { click: (element: Element) => Promise<void> },
  tab?: string,
) => {
  await userEvent.click(
    await screen.findByRole("button", { name: "Frame: Story Frame" }),
  );
  if (tab !== undefined) {
    await userEvent.click(await screen.findByRole("tab", { name: tab }));
  }
};

/** Its name is written in its source as it's left; who made it is saved to its meta file. */
export const Details: Story = {
  play: async ({ userEvent }) => {
    await open(userEvent);
    const name = await screen.findByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Better Frame");
    await userEvent.tab();
    await waitFor(() =>
      expect(postEdits).toHaveBeenCalledWith(
        "story",
        [{ path: ["name"], value: "Better Frame" }],
        expect.anything(),
      ),
    );
    await expect(await screen.findByText("ada/story")).toBeVisible();
    const author = screen.getByRole("textbox", { name: "Made by" });
    await userEvent.clear(author);
    await userEvent.type(author, "Ada Lovelace");
    await userEvent.click(screen.getByRole("button", { name: "Save details" }));
    await waitFor(() =>
      expect(postMeta).toHaveBeenCalledWith("story", {
        author: { name: "Ada Lovelace", url: "https://example.com" },
        license: "CC-BY-4.0",
        homepage: null,
        private: null,
      }),
    );
  },
};

/** A tag is added to the end of the list, and one is taken out by its place in it. */
export const Tags: Story = {
  play: async ({ userEvent }) => {
    await open(userEvent);
    await userEvent.type(
      await screen.findByRole("textbox", { name: "A tag to add" }),
      "retro",
    );
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() =>
      expect(postChange).toHaveBeenCalledWith("story", {
        op: "append",
        path: ["tags"],
        value: "retro",
      }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Remove the tag showcase" }),
    );
    await waitFor(() =>
      expect(postChange).toHaveBeenCalledWith("story", {
        op: "remove",
        path: ["tags", "1"],
      }),
    );
  },
};

/** Each of the layout's images, with a place to choose another. Chosen PNGs are trimmed. */
export const Art: Story = {
  beforeEach: () => {
    mocked(api.chooseFile).mockResolvedValue("C:\\art\\white.png");
  },
  play: async ({ userEvent }) => {
    await open(userEvent, "Art");
    await expect(
      await screen.findByRole("img", { name: "Preview image" }),
    ).toBeVisible();
    // The layout's art set is open already; its families are sections.
    await userEvent.click(await screen.findByRole("button", { name: /base/ }));
    await expect(await screen.findByRole("img", { name: "w" })).toBeVisible();
    // The preview image's button comes first, then white's.
    const [, white] = screen.getAllByRole("button", { name: "Replace…" });
    if (!white) {
      throw new Error("No Replace… for w");
    }
    await userEvent.click(white);
    await waitFor(() =>
      expect(putAsset).toHaveBeenCalledWith(
        "story",
        ["config", "frameAssets", "base", "w"],
        "C:\\art\\white.png",
        true,
      ),
    );
  },
};

/** A dropped or chosen font is named from its file, and added with what its name says. */
export const Fonts: Story = {
  beforeEach: () => {
    mocked(api.chooseFile).mockResolvedValue(
      "C:\\fonts\\OldStyle-BoldItalic.woff2",
    );
  },
  play: async ({ userEvent }) => {
    await open(userEvent, "Fonts");
    await expect(await screen.findByText("Story Serif")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Choose a font…" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Family" })).toHaveValue(
        "Old Style",
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Add the font" }));
    await waitFor(() =>
      expect(addFont).toHaveBeenCalledWith("story", {
        from: "C:\\fonts\\OldStyle-BoldItalic.woff2",
        family: "Old Style",
        weight: "bold",
        style: "italic",
      }),
    );
  },
};

/** Every field the schema allows: an optional one is added with a value to start from. */
export const AllFields: Story = {
  play: async ({ userEvent }) => {
    await open(userEvent, "All fields");
    await userEvent.click(
      await screen.findByRole("button", { name: /config/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /frameAssets/ }),
    );
    await expect(
      screen.getByRole("combobox", { name: "A field to add to frameAssets" }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: /canvas/ }));
    const width = await screen.findByRole("spinbutton", { name: "width" });
    await userEvent.clear(width);
    await userEvent.type(width, "3000{Enter}");
    await waitFor(() =>
      expect(postEdits).toHaveBeenCalledWith(
        "story",
        [{ path: ["config", "canvas", "width"], value: 3000 }],
        expect.anything(),
      ),
    );
  },
};

/** With no recipe, it offers to start one beside the frame. */
export const PsdWithoutRecipe: Story = {
  play: async ({ userEvent }) => {
    await open(userEvent, "PSD");
    await userEvent.click(
      await screen.findByRole("button", { name: "Start a recipe" }),
    );
    await expect(sidecar.createPsdRecipe).toHaveBeenCalledWith("story");
    await expect(
      await screen.findByText("frames/story/psd-recipe.json"),
    ).toBeVisible();
  },
};

/** Building the art needs no Photoshop; it shows what frame-kit printed. */
export const PsdBuildsArt: Story = {
  beforeEach: () => {
    mocked(sidecar.psdRecipes).mockResolvedValue([
      {
        slug: "story",
        file: "frames/story/psd-recipe.json",
        frame: "story",
        renders: 12,
      },
    ]);
    mocked(sidecar.runPsd).mockResolvedValue({
      ok: true,
      output: "Wrote 12 sheets.",
    });
  },
  play: async ({ userEvent }) => {
    await open(userEvent, "PSD");
    await expect(await screen.findByText("12 renders")).toBeVisible();
    await expect(
      screen.getByRole("button", { name: "Export the renders" }),
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Build the art" }),
    );
    await expect(await screen.findByText("Wrote 12 sheets.")).toBeVisible();
    await expect(sidecar.runPsd).toHaveBeenCalledWith({
      recipe: "frames/story/psd-recipe.json",
      step: "assets",
    });
  },
};

/** Read-only: everything is shown, nothing can change. */
export const ReadOnly: Story = {
  args: { editable: false },
  play: async ({ userEvent }) => {
    await open(userEvent);
    await expect(
      await screen.findByRole("textbox", { name: "Name" }),
    ).toBeDisabled();
    await expect(
      screen.getByRole("button", { name: "Save details" }),
    ).toBeDisabled();
  },
};

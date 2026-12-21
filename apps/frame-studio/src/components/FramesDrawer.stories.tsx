import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";

import { getFrame, getFrames } from "#/editor/api/client";
import { useOpenFrame } from "#/stores/openFrame";

import { FramesDrawer } from "./FramesDrawer";

const meta = {
  component: FramesDrawer,
  beforeEach: () => {
    useOpenFrame.setState({ slug: "m15" });
    mocked(getFrames).mockResolvedValue([
      {
        slug: "m15",
        id: "ada/m15",
        name: "M15",
        stale: false,
        layouts: ["normal", "saga"],
        private: false,
        errors: 0,
        warnings: 0,
      },
      {
        slug: "showcase",
        id: "ada/showcase",
        name: "Showcase",
        stale: true,
        layouts: ["normal"],
        private: false,
        errors: 1,
        warnings: 0,
      },
      {
        slug: "draft",
        id: "ada/draft",
        name: "Draft",
        stale: false,
        layouts: ["normal"],
        private: true,
        errors: 0,
        warnings: 2,
      },
    ]);
    mocked(getFrame).mockImplementation(async (slug) => ({
      slug,
      id: `ada/${slug}`,
      name: slug,
      revision: 1,
      canvas: { width: 3264, height: 4440 },
      frame: {},
      slots: [],
      sourceFiles: [],
      problems: [],
      stale: true,
      staleProblems: [
        {
          severity: "error",
          frame: slug,
          path: "config.layouts.normal.boxes.title",
          message: "title needs a height",
        },
      ],
    }));
  },
} satisfies Meta<typeof FramesDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every frame and how it's doing; a failing one shows what's wrong, and opens in the editor. */
export const Lists: Story = {
  tags: ["screenshot"],
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: /Frames\s*1/ }),
    );
    await waitFor(() => expect(screen.getByText("1 error")).toBeVisible());
    await expect(screen.getByText("ready")).toBeVisible();
    await expect(screen.getByText("2 warnings")).toBeVisible();
    await expect(
      screen.getByText("showing its last good version"),
    ).toBeVisible();
    await expect(screen.getByText("private")).toBeVisible();
    const [showcaseProblems] = screen.getAllByRole("button", {
      name: "Show problems",
    });
    if (!showcaseProblems) {
      throw new Error("No Show problems");
    }
    await userEvent.click(showcaseProblems);
    await waitFor(() =>
      expect(screen.getByText("title needs a height")).toBeVisible(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Open Showcase" }),
    );
    await expect(useOpenFrame.getState().slug).toBe("showcase");
  },
};

/** A repository with no frames says how to add one. */
export const Empty: Story = {
  beforeEach: () => {
    mocked(getFrames).mockResolvedValue([]);
  },
  play: async ({ userEvent }) => {
    await userEvent.click(
      await screen.findByRole("button", { name: "Frames" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/No frames yet/)).toBeVisible(),
    );
  },
};

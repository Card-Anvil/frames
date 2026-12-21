import { Badge } from "@chakra-ui/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  LuFolderClosed,
  LuGitCommitHorizontal,
  LuLayoutGrid,
  LuPlus,
} from "react-icons/lu";
import { expect, fn, screen, waitFor } from "storybook/test";

import { BarButton } from "./BarButton";
import { RepoBar } from "./RepoBar";

const onClose = fn();

const meta = {
  component: RepoBar,
  parameters: { layout: "fullscreen" },
  args: {
    start: (
      <>
        <BarButton icon={<LuLayoutGrid />} label="Frames" />
        <BarButton icon={<LuPlus />} label="New frame" />
      </>
    ),
    end: (
      <>
        <BarButton
          icon={<LuGitCommitHorizontal />}
          label="Changes"
          badge={
            <Badge size="sm" colorPalette="teal" variant="solid">
              3
            </Badge>
          }
        />
        <BarButton
          icon={<LuFolderClosed />}
          label="Close repository"
          onClick={onClose}
        />
      </>
    ),
  },
} satisfies Meta<typeof RepoBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Wide enough: every button says what it does. */
export const Wide: Story = {
  parameters: {
    viewport: {
      options: {
        desktop: {
          name: "Desktop",
          styles: { width: "1400px", height: "900px" },
        },
      },
    },
  },
  globals: { viewport: { value: "desktop" } },
  play: async ({ canvas, userEvent }) => {
    const label = canvas.getByText("Close repository");
    await expect(label.getBoundingClientRect().width).toBeGreaterThan(40);
    await userEvent.hover(
      canvas.getByRole("button", { name: "Close repository" }),
    );
    await new Promise((resolve) => setTimeout(resolve, 600));
    await expect(screen.queryByRole("tooltip")).toBeNull();
  },
};

/**
 * A phone-narrow window, narrower than the app allows: every button is its icon, still named
 * by its label (count included) and showing it in a tooltip, and the bar still fits.
 */
export const Narrow: Story = {
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas, userEvent }) => {
    const bar = canvas.getByRole("navigation", { name: "Repository" });
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    await expect(
      canvas.getByRole("button", { name: /Changes\s*3/ }),
    ).toBeVisible();

    const close = canvas.getByRole("button", { name: "Close repository" });
    await userEvent.hover(close);
    await waitFor(() =>
      expect(screen.getByRole("tooltip")).toHaveTextContent("Close repository"),
    );
    await userEvent.click(close);
    await expect(onClose).toHaveBeenCalled();
  },
};

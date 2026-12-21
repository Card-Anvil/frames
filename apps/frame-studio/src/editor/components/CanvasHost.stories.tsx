import { Box, Button, Stack } from "@chakra-ui/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { CanvasHost } from "./CanvasHost";

/**
 * A window's worth of editor around the host, and a stand-in for Konva's stage: a fixed-size
 * box, as Konva draws, at the size the host had when it was drawn.
 */
function Shrinking() {
  const [width, setWidth] = useState(800);
  return (
    <Stack>
      <Button
        alignSelf="start"
        onClick={() => {
          setWidth(300);
        }}
      >
        Shrink the window
      </Button>
      <Box
        data-testid="window"
        display="grid"
        gridTemplateColumns="minmax(0, 1fr)"
        gridTemplateRows="minmax(0, 1fr)"
        w={`${String(width)}px`}
        h="400px"
      >
        <CanvasHost
          ref={(layer) => {
            if (layer && layer.childElementCount === 0) {
              const stage = document.createElement("div");
              stage.style.width = `${String(layer.clientWidth)}px`;
              stage.style.height = `${String(layer.clientHeight)}px`;
              layer.append(stage);
            }
          }}
        />
      </Box>
    </Stack>
  );
}

const meta = {
  component: CanvasHost,
  render: () => <Shrinking />,
} satisfies Meta<typeof CanvasHost>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The window shrinks: the host shrinks with it, not held open by the stage it last drew. */
export const ShrinksWithTheWindow: Story = {
  args: { ref: null },
  play: async ({ canvas, userEvent }) => {
    const host = canvas.getByTestId("canvas-host");
    await expect(host.clientWidth).toBe(800);
    await userEvent.click(
      canvas.getByRole("button", { name: "Shrink the window" }),
    );
    const window = canvas.getByTestId("window");
    await waitFor(() => expect(host.clientWidth).toBe(300));
    await expect(window.scrollWidth).toBeLessThanOrEqual(window.clientWidth);
  },
};

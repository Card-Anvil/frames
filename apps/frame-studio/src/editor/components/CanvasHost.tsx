import { Box } from "@chakra-ui/react";
import type { Ref } from "react";

/**
 * Where the canvas's Konva stage is drawn: a layer laid over the box, out of the layout. The
 * stage is sized from the box (\`fit\`), so the box mustn't be sized from the stage: in the
 * layout, the stage it last drew would hold it open, and the editor would stay as large as the
 * window once was, scrolling the whole app, header and all.
 */
export function CanvasHost({ ref }: { readonly ref: Ref<HTMLDivElement> }) {
  return (
    <Box
      position="relative"
      minW="0"
      minH="0"
      overflow="hidden"
      bg="bg.muted"
      data-testid="canvas-host"
    >
      <Box ref={ref} position="absolute" inset="0" />
    </Box>
  );
}

import { Box, Flex, Text } from "@chakra-ui/react";
import { CloseButton } from "@cardanvil/studio-ui/close-button";
import type { ReactNode } from "react";

export interface SidePanelProps {
  /** Which edge of the editor it's on. */
  readonly side: "start" | "end";
  /** What it's called on its sheet, and on the toolbar button that opens it. */
  readonly title: string;
  /** In the editor's grid, beside the canvas; otherwise a sheet over the canvas's edge. */
  readonly docked: boolean;
  /** Whether its sheet is open. Ignored when docked. */
  readonly open: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * One of the editor's side panels. Docked, it's a column of the editor's grid. Where the window
 * is too narrow for that it's a sheet over the canvas's edge, opened from the toolbar. Not a
 * drawer: it covers only the editor, never the toolbar or the app's bars, and isn't modal, so
 * the card beside it changes as its settings do and stays clickable.
 */
export function SidePanel({
  side,
  title,
  docked,
  open,
  onClose,
  children,
}: SidePanelProps) {
  const edge = side === "start" ? "borderRightWidth" : "borderLeftWidth";
  if (docked) {
    return (
      // Positioned, so its scroll holds what's absolutely positioned inside, such as a select's
      // hidden parts: unpositioned, they'd escape it and stretch the page downward.
      <Box {...{ [edge]: "1px" }} overflowY="auto" minH="0" position="relative">
        {children}
      </Box>
    );
  }
  if (!open) {
    return null;
  }
  return (
    <Flex
      as="section"
      aria-label={title}
      direction="column"
      position="absolute"
      insetY="0"
      {...(side === "start" ? { insetStart: "0" } : { insetEnd: "0" })}
      w="min(20rem, 90%)"
      bg="bg.panel"
      boxShadow="lg"
      {...{ [edge]: "1px" }}
      zIndex="docked"
    >
      <Flex
        align="center"
        justify="space-between"
        ps="3"
        pe="1"
        py="1"
        borderBottomWidth="1px"
      >
        <Text fontSize="sm" fontWeight="medium">
          {title}
        </Text>
        <CloseButton
          size="xs"
          aria-label={`Close ${title.toLowerCase()}`}
          onClick={onClose}
        />
      </Flex>
      <Box flex="1" minH="0" overflowY="auto" position="relative">
        {children}
      </Box>
    </Flex>
  );
}

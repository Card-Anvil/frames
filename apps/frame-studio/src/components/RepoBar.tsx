import { HStack } from "@chakra-ui/react";
import type { ReactNode } from "react";

export interface RepoBarProps {
  /** What works on the repository as a whole: its frames, the preview and Card Anvil. */
  readonly start: ReactNode;
  /** What takes it elsewhere: Git, GitHub, updates and closing it. */
  readonly end: ReactNode;
}

/**
 * The open repository's actions, under the app's header. Its buttons (`BarButton`) are labelled
 * from `xl` up and icons below, so the bar fits the narrowest window; it scrolls rather than
 * clip if it ever doesn't.
 */
export function RepoBar({ start, end }: RepoBarProps) {
  return (
    <HStack
      as="nav"
      aria-label="Repository"
      gap="1"
      px="2"
      py="1"
      borderBottomWidth="1px"
      overflowX="auto"
      flexShrink="0"
      position="relative"
      scrollbarWidth="thin"
    >
      {start}
      <HStack gap="1" ms="auto">
        {end}
      </HStack>
    </HStack>
  );
}

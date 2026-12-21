import { Heading, HStack, Text } from "@chakra-ui/react";
import { ColorModeButton } from "@cardanvil/studio-ui/color-mode";
import type { ReactNode } from "react";
import { UpdateButton } from "#/components/UpdateButton";
import { windowFrame } from "#/appWindow";
import { WindowControls } from "#/components/WindowControls";
import { HEADER_HEIGHT, headerProps } from "#/layout";

/** Controls at the end of the header, before the color mode's. */
const HEADER_ACTIONS: ReactNode[] = [<UpdateButton key="update" />];

export interface AppHeaderProps {
  /** The open repository's name, shown after the app's. */
  readonly subtitle?: string;
}

/**
 * The app's header: its name, then the app's own buttons. It's the window's title bar, so it
 * holds only what belongs to the app; the open repository's actions are in `RepoBar` below it.
 */
export function AppHeader({ subtitle }: AppHeaderProps) {
  const frame = windowFrame();
  return (
    <HStack
      as="header"
      gap="0"
      align="stretch"
      bg="bg.subtle"
      borderBottomWidth="1px"
      {...headerProps}
      h={HEADER_HEIGHT}
      py={0}
      // The bar is all there is to drag the window by: anywhere on it but its buttons.
      data-tauri-drag-region="deep"
      // Room for macOS's traffic lights.
      ps={frame === "mac" ? "20" : undefined}
    >
      <Heading
        as="h1"
        size="md"
        flex="1"
        display="flex"
        alignItems="center"
        gap="3"
        px="4"
        py="2"
        minW="0"
      >
        {/* Below `sm`, the repository's name has the room; the app's is still the heading's. */}
        <Text
          as="span"
          flexShrink="0"
          srOnly={subtitle === undefined ? undefined : { smDown: true }}
        >
          Frame Studio
        </Text>
        {subtitle !== undefined && (
          <Text as="span" fontWeight="normal" color="fg.muted" truncate>
            {subtitle}
          </Text>
        )}
      </Heading>
      <HStack gap="2" pe={{ base: "2", sm: "4" }} flexShrink="0">
        {HEADER_ACTIONS}
        <ColorModeButton />
      </HStack>
      {/* What follows the buttons, at the header's very end. */}
      {[frame === "custom" && <WindowControls key="window-controls" />]}
    </HStack>
  );
}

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
  /** The open repository's buttons, before the app's own. */
  readonly children?: ReactNode;
}

/** The app's header: its name, then its buttons. */
export function AppHeader({ subtitle, children }: AppHeaderProps) {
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
        Frame Studio
        {subtitle !== undefined && (
          <Text as="span" fontWeight="normal" color="fg.muted" truncate>
            {subtitle}
          </Text>
        )}
      </Heading>
      <HStack gap="2" pe="4">
        {children}
        {HEADER_ACTIONS}
        <ColorModeButton />
      </HStack>
      {/* What follows the buttons, at the header's very end. */}
      {[frame === "custom" && <WindowControls key="window-controls" />]}
    </HStack>
  );
}

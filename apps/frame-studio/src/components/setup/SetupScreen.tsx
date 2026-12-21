import { Button, Center, Heading, Stack, Text } from "@chakra-ui/react";

import { GitHubStep } from "./GitHubStep";
import { GitStep } from "./GitStep";

export interface SetupScreenProps {
  readonly onDone: () => void;
}

/**
 * What a first run shows before the start screen: the tools Frame Studio needs beyond itself.
 * Node and the package manager come with the app; Git and a GitHub account don't. Either can be
 * left for later.
 */
export function SetupScreen({ onDone }: SetupScreenProps) {
  return (
    <Center minH="full" p="8" overflowY="auto">
      <Stack gap="5" w="full" maxW="xl">
        <Stack gap="1">
          <Heading as="h2" size="xl">
            Set up Frame Studio
          </Heading>
          <Text color="fg.muted">
            Two things, once. You can come back to them from the start screen.
          </Text>
        </Stack>
        <GitStep />
        <GitHubStep />
        <Button alignSelf="end" onClick={onDone}>
          Continue
        </Button>
      </Stack>
    </Center>
  );
}

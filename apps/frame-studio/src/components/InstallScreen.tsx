import {
  Box,
  Button,
  Center,
  Code,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { LuRotateCw } from "react-icons/lu";

import type { InstallStatus } from "#/sidecarProtocol";

export interface InstallScreenProps {
  readonly root: string;
  readonly status: InstallStatus;
  readonly onRetry: () => void;
}

/**
 * What the window shows while a repository's dependencies install, before its frames can load:
 * a repository fresh from GitHub has none. The install's output is there to read, and to copy
 * into a question when it fails.
 */
export function InstallScreen({ root, status, onRetry }: InstallScreenProps) {
  const failed = status.state === "failed";
  return (
    <Center h="full" p="8">
      <Stack gap="4" w="full" maxW="2xl">
        {failed ? (
          <Alert
            status="error"
            title="Couldn't install what this repository needs"
          >
            Check your internet connection, then try again. The output below
            says what went wrong.
          </Alert>
        ) : (
          <Stack direction="row" align="center" gap="3">
            <Spinner />
            <Stack gap="0">
              <Text fontWeight="medium">Getting this repository ready</Text>
              <Text fontSize="sm" color="fg.muted">
                Installing what the frames in {root} need. This happens once,
                and takes a minute or two.
              </Text>
            </Stack>
          </Stack>
        )}
        {status.log.length > 0 && (
          <Box
            as="pre"
            aria-label="Install output"
            role="log"
            bg="bg.muted"
            rounded="l2"
            p="3"
            maxH="sm"
            overflow="auto"
            fontSize="xs"
          >
            <Code bg="transparent" whiteSpace="pre-wrap" wordBreak="break-all">
              {status.log.join("\n")}
            </Code>
          </Box>
        )}
        {failed && (
          <Button alignSelf="start" onClick={onRetry}>
            <LuRotateCw />
            Try again
          </Button>
        )}
      </Stack>
    </Center>
  );
}

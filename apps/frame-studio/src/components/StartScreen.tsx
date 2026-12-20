import { Button, Center, Spinner, Stack, Text } from "@chakra-ui/react";
import { EmptyState } from "@cardanvil/studio-ui/empty-state";
import { showError } from "@cardanvil/studio-ui/notify";
import { LuFolderOpen } from "react-icons/lu";

import { api } from "#/api";
import { useRecentRepos } from "#/stores/recentRepos";

export interface StartScreenProps {
  /** The folder being opened, while it loads. */
  readonly opening: string | undefined;
  readonly onOpen: (root: string) => void;
}

/** What the window shows with no repository open: open a folder, or one opened before. */
export function StartScreen({ opening, onOpen }: StartScreenProps) {
  const roots = useRecentRepos((store) => store.roots);

  if (opening !== undefined) {
    return (
      <Center h="full">
        <Stack align="center" gap="3">
          <Spinner size="lg" />
          <Text>Loading the frames in {opening}…</Text>
        </Stack>
      </Center>
    );
  }

  const choose = async () => {
    try {
      const folder = await api.chooseFolder("Open a frames repository");
      if (folder !== null) {
        onOpen(folder);
      }
    } catch (error) {
      showError("Couldn't open the folder picker", error);
    }
  };

  return (
    <Center h="full" p="8">
      <EmptyState
        icon={<LuFolderOpen />}
        title="Open a frames repository"
        description="The folder you cloned your frames into: the one with package.json and a folder for each frame."
      >
        <Stack gap="4" align="center" w="full" maxW="lg">
          <Button onClick={() => void choose()}>Open a folder…</Button>
          {roots.length > 0 && (
            <Stack as="nav" aria-label="Opened before" gap="1" w="full">
              <Text fontSize="sm" color="fg.muted">
                Opened before
              </Text>
              {roots.map((root) => (
                <Button
                  key={root}
                  variant="ghost"
                  justifyContent="start"
                  fontFamily="mono"
                  fontSize="sm"
                  onClick={() => onOpen(root)}
                >
                  <Text truncate>{root}</Text>
                </Button>
              ))}
            </Stack>
          )}
        </Stack>
      </EmptyState>
    </Center>
  );
}

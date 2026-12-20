import { Button, Center, HStack, Spinner, Stack, Text } from "@chakra-ui/react";
import { EmptyState } from "@cardanvil/studio-ui/empty-state";
import { showError } from "@cardanvil/studio-ui/notify";
import { useState } from "react";
import { LuFolderOpen, LuGithub, LuPlus, LuSettings } from "react-icons/lu";

import { api } from "#/api";
import { CheckForUpdates } from "#/components/CheckForUpdates";
import { CloneDialog } from "#/components/repo/CloneDialog";
import { NewRepoDialog } from "#/components/repo/NewRepoDialog";
import type { NewRepoRequest } from "#/sidecarProtocol";
import { useRecentRepos } from "#/stores/recentRepos";

export interface StartScreenProps {
  /** The folder being opened, while it loads. */
  readonly opening: string | undefined;
  readonly onOpen: (root: string) => void;
  /** Makes a new repository and opens it; rejects with why it couldn't. */
  readonly onCreate: (request: NewRepoRequest) => Promise<void>;
  /** Shows the setup again: Git, and GitHub. */
  readonly onSetup: () => void;
}

/** What the window shows with no repository open: open a folder, or one opened before. */
export function StartScreen({
  opening,
  onOpen,
  onCreate,
  onSetup,
}: StartScreenProps) {
  const roots = useRecentRepos((store) => store.roots);
  const [dialog, setDialog] = useState<"new" | "clone">();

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
        description="Open the folder your frames are in, make a new repository, or clone one from GitHub."
      >
        <Stack gap="4" align="center" w="full" maxW="lg">
          <HStack gap="2" wrap="wrap" justify="center">
            <Button onClick={() => void choose()}>Open a folder…</Button>
            <Button
              variant="outline"
              onClick={() => {
                setDialog("new");
              }}
            >
              <LuPlus />
              New repository…
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setDialog("clone");
              }}
            >
              <LuGithub />
              Clone from GitHub…
            </Button>
          </HStack>
          <NewRepoDialog
            open={dialog === "new"}
            onOpenChange={(next) => {
              setDialog(next ? "new" : undefined);
            }}
            onCreate={onCreate}
          />
          <CloneDialog
            open={dialog === "clone"}
            onOpenChange={(next) => {
              setDialog(next ? "clone" : undefined);
            }}
            onCloned={onOpen}
          />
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
          <HStack gap="1">
            <Button
              size="sm"
              variant="ghost"
              color="fg.muted"
              onClick={onSetup}
            >
              <LuSettings />
              Git and GitHub setup
            </Button>
            <CheckForUpdates />
          </HStack>
        </Stack>
      </EmptyState>
    </Center>
  );
}

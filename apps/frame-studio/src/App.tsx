import { Box, Center, Flex, Grid, Spinner, Text } from "@chakra-ui/react";
import { LuFolderClosed } from "react-icons/lu";

import { AppHeader } from "#/components/AppHeader";
import { BarButton } from "#/components/BarButton";
import { ChangesDrawer } from "#/components/changes/ChangesDrawer";
import { FramesDrawer } from "#/components/FramesDrawer";
import { ReleaseDialog } from "#/components/release/ReleaseDialog";
import { UpdatesDrawer } from "#/components/updates/UpdatesDrawer";
import { InstallScreen } from "#/components/InstallScreen";
import { NewFrameDialog } from "#/components/NewFrameDialog";
import { PublishButton } from "#/components/PublishButton";
import { RepoAccessNotice } from "#/components/RepoAccessNotice";
import { ScaffoldNotice } from "#/components/ScaffoldNotice";
import { PreviewDrawer } from "#/components/PreviewDrawer";
import { RepoBar } from "#/components/RepoBar";
import { SetupScreen } from "#/components/setup/SetupScreen";
import { StartScreen } from "#/components/StartScreen";
import { Editor } from "#/editor/Editor";
import { useRepo } from "#/hooks/useRepo";
import { useRepoKit } from "#/hooks/useRepoKit";
import { useSetup } from "#/stores/setup";

/** The last part of a folder's path: what a repository is called in the header. */
const folderName = (root: string) =>
  root.split(/[\\/]/).findLast((part) => part !== "") ?? root;

export function App() {
  const repo = useRepo();
  const setup = useSetup();
  const root = repo.state?.root ?? null;
  const kitReady = useRepoKit(root, repo.state?.kit ?? null);

  return (
    // The header stays put; the rest fills the window under it.
    // The window, exactly: what's inside shrinks or scrolls within it, and nothing scrolls the
    // header away. Positioned, so that holds for what's absolutely positioned too, such as a
    // select's hidden parts, which an unpositioned clip lets through to stretch the page.
    <Grid
      templateRows="auto minmax(0, 1fr)"
      templateColumns="minmax(0, 1fr)"
      h="100dvh"
      overflow="hidden"
      position="relative"
    >
      <AppHeader subtitle={root === null ? undefined : folderName(root)} />
      <Flex
        as="main"
        direction="column"
        minH="0"
        overflow="hidden"
        position="relative"
      >
        {root !== null && repo.state && (
          // Its frames' actions wait for them to load: until then the sidecar has no repository
          // to change.
          <RepoBar
            start={
              repo.state.preview != null && (
                <>
                  <FramesDrawer key={`frames-${root}`} />
                  <NewFrameDialog />
                  <PreviewDrawer
                    previewDir={repo.state.previewDir}
                    status={repo.state.preview}
                  />
                </>
              )
            }
            end={
              <>
                {/* Only Git's: there from the start, and through a switch of branches. */}
                <ChangesDrawer key={`changes-${root}`} root={root} />
                {repo.state.preview != null && (
                  <>
                    <PublishButton key={root} root={root} />
                    <ReleaseDialog key={`release-${root}`} root={root} />
                    <UpdatesDrawer
                      key={`updates-${root}`}
                      root={root}
                      previewDir={repo.state.previewDir}
                    />
                  </>
                )}
                <BarButton
                  icon={<LuFolderClosed />}
                  label="Close repository"
                  onClick={() => void repo.close()}
                />
              </>
            }
          />
        )}
        <Box flex="1" minH="0">
          {repo.state === undefined ? (
            <Center h="full">
              <Spinner size="lg" />
            </Center>
          ) : root === null && !setup.done ? (
            <SetupScreen onDone={setup.finish} />
          ) : root === null ? (
            <StartScreen
              onSetup={setup.reopen}
              onCreate={repo.create}
              opening={repo.opening}
              onOpen={(next) => void repo.open(next)}
            />
          ) : repo.state.install ? (
            <InstallScreen
              root={root}
              status={repo.state.install}
              onRetry={() => void repo.retryInstall()}
            />
          ) : !kitReady ? (
            <Center h="full" gap="3">
              <Spinner size="sm" />
              <Text>Loading the repository&apos;s frame-kit…</Text>
            </Center>
          ) : (
            // Keyed by folder and opening: another repository, or this one opened again on
            // another branch, starts the editor afresh.
            <Flex
              key={`${root}#${String(repo.generation)}`}
              direction="column"
              h="full"
            >
              {repo.state.preview !== null && <ScaffoldNotice />}
              <RepoAccessNotice root={root} />
              <Box flex="1" minH="0">
                <Editor />
              </Box>
            </Flex>
          )}
        </Box>
      </Flex>
    </Grid>
  );
}

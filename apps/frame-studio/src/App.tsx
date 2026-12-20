import { Box, Button, Center, Grid, Spinner } from "@chakra-ui/react";
import { LuFolderClosed } from "react-icons/lu";

import { AppHeader } from "#/components/AppHeader";
import { PreviewDrawer } from "#/components/PreviewDrawer";
import { StartScreen } from "#/components/StartScreen";
import { Editor } from "#/editor/Editor";
import { useRepo } from "#/hooks/useRepo";

/** The last part of a folder's path: what a repository is called in the header. */
const folderName = (root: string) =>
  root.split(/[\\/]/).findLast((part) => part !== "") ?? root;

export function App() {
  const repo = useRepo();
  const root = repo.state?.root ?? null;

  return (
    // The header stays put; the rest fills the window under it.
    <Grid templateRows="auto 1fr" h="100dvh">
      <AppHeader subtitle={root === null ? undefined : folderName(root)}>
        {repo.state && (
          <PreviewDrawer
            previewDir={repo.state.previewDir}
            status={repo.state.preview}
          />
        )}
        {root !== null && (
          <Button size="sm" variant="ghost" onClick={() => void repo.close()}>
            <LuFolderClosed />
            Close repository
          </Button>
        )}
      </AppHeader>
      <Box as="main" minH="0" overflow="hidden">
        {repo.state === undefined ? (
          <Center h="full">
            <Spinner size="lg" />
          </Center>
        ) : root === null ? (
          <StartScreen
            opening={repo.opening}
            onOpen={(next) => void repo.open(next)}
          />
        ) : (
          // Keyed by folder: another repository starts the editor afresh.
          <Editor key={root} />
        )}
      </Box>
    </Grid>
  );
}

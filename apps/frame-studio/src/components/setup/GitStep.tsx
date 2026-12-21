import { Button, HStack, Spinner, Text } from "@chakra-ui/react";
import { Card } from "@cardanvil/studio-ui/card";
import { showError } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import {
  LuCircleCheck,
  LuDownload,
  LuGitBranch,
  LuRefreshCw,
} from "react-icons/lu";

import { api } from "#/api";
import { openLink } from "#/openLink";
import type { GitStatus } from "#/bindings/GitStatus";

const DOWNLOAD = "https://git-scm.com/downloads";

/** Finds Git, or says where to get it: the one tool Frame Studio doesn't carry. */
export function GitStep() {
  const [status, setStatus] = useState<GitStatus>();
  const [checks, setChecks] = useState(0);

  useEffect(() => {
    let live = true;
    api.gitStatus().then(
      (next) => {
        if (live) {
          setStatus(next);
        }
      },
      (error: unknown) => {
        showError("Couldn't look for Git", error);
      },
    );
    return () => {
      live = false;
    };
  }, [checks]);

  const found = status?.version ?? null;
  return (
    <Card
      icon={<LuGitBranch />}
      title="Git"
      description="Keeps your frames' history, and sends them to GitHub."
      footer={
        status !== undefined &&
        found === null && (
          <HStack>
            <Button size="sm" onClick={() => void openLink(DOWNLOAD)}>
              <LuDownload />
              Download Git
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setStatus(undefined);
                setChecks((count) => count + 1);
              }}
            >
              <LuRefreshCw />
              Check again
            </Button>
          </HStack>
        )
      }
    >
      {status === undefined ? (
        <HStack>
          <Spinner size="sm" />
          <Text>Looking for Git…</Text>
        </HStack>
      ) : found === null ? (
        <Text>
          Git isn't installed. Download it, run its installer with the choices
          it suggests, then check again.
        </Text>
      ) : (
        <HStack color="fg.success">
          <LuCircleCheck />
          <Text>Git {found} is installed.</Text>
        </HStack>
      )}
    </Card>
  );
}

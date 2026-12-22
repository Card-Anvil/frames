import {
  Badge,
  Button,
  HStack,
  Input,
  Spinner,
  Stack,
  Text,
  Wrap,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuFolderGit2, LuLock } from "react-icons/lu";

import { api } from "#/api";
import { useCheckWhile } from "#/hooks/useCheckWhile";
import { useOnFocus } from "#/hooks/useOnFocus";
import { addedRepos } from "#/lib/repos";
import { openLink, returnFromBrowser } from "#/openLink";
import type { AccessibleRepo } from "#/bindings/AccessibleRepo";
import {
  DialogActionTrigger,
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "#/components/ui/dialog";

import { FolderField } from "./FolderField";

export interface CloneDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Opens the folder the repository was cloned into. */
  readonly onCloned: (dir: string) => void;
}

/**
 * Copies a frames repository from GitHub onto this computer, then opens it. Offers the
 * repositories the user gave Frame Studio, asked again when the window comes back to the front;
 * any public one can be pasted. One given while the user was sent to give it is chosen, and the
 * window brought back.
 */
export function CloneDialog({
  open,
  onOpenChange,
  onCloned,
}: CloneDialogProps) {
  const [source, setSource] = useState("");
  const [parent, setParent] = useState("");
  const [cloning, setCloning] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [repos, setRepos] = useState<readonly AccessibleRepo[]>([]);
  const [installUrl, setInstallUrl] = useState<string>();
  /** Whether the user was sent to GitHub to give Frame Studio a repository. */
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let live = true;
    if (open) {
      Promise.all([api.githubRepositories(), api.githubStatus()]).then(
        ([granted, status]) => {
          if (live) {
            setRepos(granted);
            setInstallUrl(status.account ? status.installUrl : undefined);
          }
        },
        // Signed out or offline: a pasted address still clones a public repository.
        () => undefined,
      );
    }
    return () => {
      live = false;
    };
  }, [open]);

  // Asks again for the repositories given. One just given while the user was sent to give it
  // is chosen, unless they've chosen one already, and brings the window back.
  const refresh = async () => {
    const granted = await api.githubRepositories();
    const added = addedRepos(repos, granted);
    setRepos(granted);
    if (waiting && added.length > 0) {
      setWaiting(false);
      returnFromBrowser();
      const [first] = added;
      if (first && source.trim() === "") {
        setSource(`github.com/${first.owner}/${first.name}`);
      }
    }
  };
  useCheckWhile(open && waiting, refresh, () => {
    setWaiting(false);
  });
  useOnFocus(() => {
    if (open) {
      refresh().catch(() => undefined);
    }
  });

  const giveAccess = async (url: string) => {
    await openLink(url);
    setWaiting(true);
  };

  const clone = async () => {
    setCloning(true);
    setFailure(undefined);
    try {
      const dir = await api.githubClone(source.trim(), parent);
      setWaiting(false);
      onOpenChange(false);
      onCloned(dir);
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setCloning(false);
    }
  };

  return (
    <DialogRoot
      open={open}
      onOpenChange={(event) => {
        if (!event.open) {
          setWaiting(false);
        }
        onOpenChange(event.open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clone from GitHub</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap="4">
            {repos.length > 0 && (
              <Stack gap="2">
                <Text fontSize="sm" fontWeight="medium">
                  Your repositories
                </Text>
                <Wrap gap="2">
                  {repos.map((repo) => {
                    const address = `github.com/${repo.owner}/${repo.name}`;
                    return (
                      <Button
                        key={address}
                        size="xs"
                        variant={source === address ? "solid" : "outline"}
                        onClick={() => {
                          setSource(address);
                        }}
                      >
                        {repo.owner}/{repo.name}
                        {repo.private && (
                          <Badge size="xs" variant="plain" aria-label="private">
                            <LuLock />
                          </Badge>
                        )}
                      </Button>
                    );
                  })}
                </Wrap>
              </Stack>
            )}
            {installUrl !== undefined && (
              <Button
                size="xs"
                variant="ghost"
                alignSelf="start"
                onClick={() => void giveAccess(installUrl)}
              >
                <LuFolderGit2 />
                {repos.length > 0
                  ? "Not listed? Give Frame Studio access"
                  : "Give Frame Studio access to a repository"}
              </Button>
            )}
            {waiting && (
              <HStack as="output" color="fg.muted">
                <Spinner size="xs" />
                <Text fontSize="sm">
                  Waiting for what you choose on GitHub: this window comes back
                  once you have.
                </Text>
              </HStack>
            )}
            <Field
              label="Repository"
              helperText="Its address on GitHub, such as github.com/you/my-card-frames."
              required
            >
              <Input
                value={source}
                placeholder="github.com/you/my-card-frames"
                onChange={(event) => {
                  setSource(event.target.value);
                }}
              />
            </Field>
            <FolderField
              label="Where to put it"
              helperText="A folder named for the repository is made inside this one."
              value={parent}
              onChange={setParent}
              pickerTitle="Where to put the repository"
            />
            {failure !== undefined && (
              <Alert status="error" title="Couldn't clone it">
                {failure}
              </Alert>
            )}
          </Stack>
        </DialogBody>
        <DialogFooter>
          <DialogActionTrigger asChild>
            <Button variant="outline">Cancel</Button>
          </DialogActionTrigger>
          <Button
            disabled={source.trim() === "" || parent === ""}
            loading={cloning}
            onClick={() => void clone()}
          >
            Clone
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  );
}

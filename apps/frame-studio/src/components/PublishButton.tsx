import {
  Button,
  HStack,
  Input,
  List,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText, showSuccess } from "@cardanvil/studio-ui/notify";
import { Switch } from "@cardanvil/studio-ui/switch";
import { useEffect, useState } from "react";
import { LuExternalLink, LuFolderGit2, LuUpload } from "react-icons/lu";

import { BarButton } from "#/components/BarButton";
import { api } from "#/api";
import { useCheckWhile } from "#/hooks/useCheckWhile";
import { useOnFocus } from "#/hooks/useOnFocus";
import { repoKey } from "#/lib/repos";
import { openLink, returnFromBrowser } from "#/openLink";
import { folderNameFor } from "#/components/repo/NewRepoDialog";
import {
  DialogActionTrigger,
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog";

/** The last part of a folder's path. */
const lastPart = (dir: string) =>
  dir.split(/[\\/]/).findLast((part) => part !== "") ?? dir;

/**
 * Puts the open repository on GitHub, for a folder that isn't there yet. Frame Studio can't make
 * a repository (that permission would let it delete one too), so the user makes it on GitHub from
 * a filled-in page and gives Frame Studio access to it; the dialog watches for that, and brings
 * the window back once it can reach it. Then the app commits everything and pushes. Shows nothing
 * once the folder has a remote.
 */
export function PublishButton({ root }: { readonly root: string }) {
  const [remote, setRemote] = useState<string | null>();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(() => folderNameFor(lastPart(root)));
  const [description, setDescription] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [failure, setFailure] = useState<string>();
  /** Whether the user was sent to GitHub to make it. */
  const [made, setMade] = useState(false);
  const [installUrl, setInstallUrl] = useState<string>();
  /** Who is signed in, whose account the repository is made in. */
  const [login, setLogin] = useState<string>();
  /** Whether Frame Studio can reach the repository made, so it can be published. */
  const [ready, setReady] = useState(false);

  // Once the user was sent to make the repository, looks for it among those given to Frame
  // Studio, which it can only be once it's made, and brings the window back when it's there.
  const watching = open && made && !ready && login !== undefined;
  const lookForIt = async () => {
    if (login === undefined) {
      return;
    }
    const wanted = repoKey({ owner: login, name });
    const repos = await api.githubRepositories();
    if (repos.some((repo) => repoKey(repo) === wanted)) {
      setReady(true);
      returnFromBrowser();
    }
  };
  useCheckWhile(watching, lookForIt);
  useOnFocus(() => {
    if (watching) {
      lookForIt().catch(() => undefined);
    }
  });

  useEffect(() => {
    let live = true;
    api.gitRemote(root).then(
      (url) => {
        if (live) {
          setRemote(url);
        }
      },
      // No Git: nothing to offer here; the setup says how to get it.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [root]);

  if (remote !== null) {
    return null;
  }

  const makeOnGitHub = async () => {
    setFailure(undefined);
    try {
      await openLink(
        await api.githubNewRepoUrl({ name, description, private: isPrivate }),
      );
      setMade(true);
      const status = await api.githubStatus();
      setInstallUrl(status.installUrl);
      setLogin(status.account?.login);
    } catch (error) {
      setFailure(errorText(error));
    }
  };

  const publish = async () => {
    setPublishing(true);
    setFailure(undefined);
    try {
      const repo = await api.githubPublish(root, {
        name,
        description,
        private: isPrivate,
      });
      setOpen(false);
      setRemote(repo.htmlUrl);
      showSuccess(`On GitHub as ${repo.owner}/${repo.name}`, {
        description: repo.htmlUrl,
      });
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <DialogRoot
      open={open}
      onOpenChange={(event) => {
        setOpen(event.open);
        if (!event.open) {
          setMade(false);
          setReady(false);
          setFailure(undefined);
        }
      }}
    >
      <DialogTrigger asChild>
        <BarButton icon={<LuUpload />} label="Publish to GitHub" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish to GitHub</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap="4">
            {made ? (
              <List.Root as="ol" gap="3" ps="5">
                <List.Item>
                  On GitHub, press <b>Create repository</b>. Leave it empty: no
                  README, licence or .gitignore.
                </List.Item>
                <List.Item>
                  <Stack gap="2" align="start">
                    <Text>
                      Give Frame Studio access to <b>{name}</b>: choose it under{" "}
                      <b>Only select repositories</b>.
                    </Text>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={installUrl === undefined}
                      onClick={() => installUrl && void openLink(installUrl)}
                    >
                      <LuFolderGit2 />
                      Give Frame Studio access
                    </Button>
                  </Stack>
                </List.Item>
                <List.Item>
                  {ready ? (
                    <>
                      Frame Studio can reach{" "}
                      <b>
                        {login}/{name}
                      </b>
                      . Press <b>Publish</b>: everything in the folder is
                      committed and pushed to its main branch.
                    </>
                  ) : (
                    <>
                      Press <b>Publish</b>: everything in the folder is
                      committed and pushed to its main branch.
                    </>
                  )}
                </List.Item>
              </List.Root>
            ) : (
              <>
                <Field
                  label="Repository name"
                  helperText="Letters, digits, dots, dashes and underscores."
                  required
                >
                  <Input
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                    }}
                  />
                </Field>
                <Field label="Description" optionalText="Optional">
                  <Input
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                    }}
                  />
                </Field>
                <Switch
                  checked={isPrivate}
                  onCheckedChange={(event) => {
                    setPrivate(event.checked);
                  }}
                >
                  Private: only you, and who you invite, can see it
                </Switch>
                <Text fontSize="sm" color="fg.muted">
                  You make the repository on GitHub, from a page filled in with
                  these, and choose to let Frame Studio reach it. It can&apos;t
                  reach your other repositories.
                </Text>
              </>
            )}
            {watching && (
              <HStack as="output" color="fg.muted">
                <Spinner size="xs" />
                <Text fontSize="sm">
                  Waiting for GitHub: this window comes back once Frame Studio
                  can reach it.
                </Text>
              </HStack>
            )}
            {failure !== undefined && (
              <Alert status="error" title="Couldn't publish it">
                {failure}
              </Alert>
            )}
          </Stack>
        </DialogBody>
        <DialogFooter>
          <DialogActionTrigger asChild>
            <Button variant="outline">Cancel</Button>
          </DialogActionTrigger>
          {made ? (
            <Button loading={publishing} onClick={() => void publish()}>
              <LuUpload />
              Publish
            </Button>
          ) : (
            <Button disabled={name === ""} onClick={() => void makeOnGitHub()}>
              <LuExternalLink />
              Make it on GitHub
            </Button>
          )}
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  );
}

import { Button, Input, Stack, Text } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText, showSuccess } from "@cardanvil/studio-ui/notify";
import { Switch } from "@cardanvil/studio-ui/switch";
import { useEffect, useState } from "react";
import { LuUpload } from "react-icons/lu";

import { api } from "#/api";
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
 * Puts the open repository on GitHub, for a folder that isn't there yet: makes the repository
 * under the signed-in account, commits everything, and pushes. Shows nothing once it has a remote.
 */
export function PublishButton({ root }: { readonly root: string }) {
  const [remote, setRemote] = useState<string | null>();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(() => folderNameFor(lastPart(root)));
  const [description, setDescription] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [failure, setFailure] = useState<string>();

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
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <LuUpload />
          Publish to GitHub
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish to GitHub</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap="4">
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
            {failure !== undefined && (
              <Alert status="error" title="Couldn't publish it">
                {failure}
              </Alert>
            )}
            <Text fontSize="sm" color="fg.muted">
              Everything in the folder is committed and pushed to the new
              repository&apos;s main branch.
            </Text>
          </Stack>
        </DialogBody>
        <DialogFooter>
          <DialogActionTrigger asChild>
            <Button variant="outline">Cancel</Button>
          </DialogActionTrigger>
          <Button
            disabled={name === ""}
            loading={publishing}
            onClick={() => void publish()}
          >
            Publish
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  );
}

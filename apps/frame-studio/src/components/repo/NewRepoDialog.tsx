import { Button, Input, Stack, Text } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";

import { api } from "#/api";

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
import type { NewRepoRequest } from "#/sidecarProtocol";

import { FolderField, joinFolder } from "./FolderField";

/** A repository's name as a folder and package name: lower-case kebab. */
export const folderNameFor = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

export interface NewRepoDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Makes the repository; rejects with why it couldn't. */
  readonly onCreate: (request: NewRepoRequest) => Promise<void>;
}

/**
 * Makes a new frames repository on this computer: the template Frame Studio carries, and an
 * example frame. Putting it on GitHub comes after, from the header.
 */
export function NewRepoDialog({
  open,
  onOpenChange,
  onCreate,
}: NewRepoDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [author, setAuthor] = useState("");
  // The signed-in account's name, until the user types their own.
  const [accountName, setAccountName] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }
    let live = true;
    api.githubStatus().then(
      (status) => {
        if (live) {
          setAccountName(status.account?.name ?? status.account?.login ?? "");
        }
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [open]);
  const authorValue = author || accountName;
  const [parent, setParent] = useState("");
  const [creating, setCreating] = useState(false);
  const [failure, setFailure] = useState<string>();

  const folder = folderNameFor(name);
  const dir = parent !== "" && folder !== "" ? joinFolder(parent, folder) : "";
  const ready = dir !== "" && authorValue.trim() !== "";

  const create = async () => {
    setCreating(true);
    setFailure(undefined);
    try {
      await onCreate({
        dir,
        name: name.trim(),
        description,
        author: authorValue.trim(),
      });
      onOpenChange(false);
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setCreating(false);
    }
  };

  return (
    <DialogRoot
      open={open}
      onOpenChange={(event) => {
        onOpenChange(event.open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New frames repository</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap="4">
            <Field label="Name" required>
              <Input
                value={name}
                placeholder="My card frames"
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
            <Field
              label="Your name"
              helperText="The licence names you as the copyright holder."
              required
            >
              <Input
                value={authorValue}
                onChange={(event) => {
                  setAuthor(event.target.value);
                }}
              />
            </Field>
            <FolderField
              label="Where to put it"
              helperText="A new folder named for the repository is made inside this one."
              value={parent}
              onChange={setParent}
              pickerTitle="Where to put the new repository"
            />
            {dir !== "" && (
              <Text fontSize="sm" color="fg.muted">
                It goes in{" "}
                <Text as="span" fontFamily="mono">
                  {dir}
                </Text>
              </Text>
            )}
            {failure !== undefined && (
              <Alert status="error" title="Couldn't make the repository">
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
            disabled={!ready}
            loading={creating}
            onClick={() => void create()}
          >
            Make it
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  );
}

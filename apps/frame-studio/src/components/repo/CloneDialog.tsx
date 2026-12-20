import { Button, Input, Stack } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useState } from "react";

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

import { FolderField } from "./FolderField";

export interface CloneDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Opens the folder the repository was cloned into. */
  readonly onCloned: (dir: string) => void;
}

/** Copies a frames repository from GitHub onto this computer, then opens it. */
export function CloneDialog({
  open,
  onOpenChange,
  onCloned,
}: CloneDialogProps) {
  const [source, setSource] = useState("");
  const [parent, setParent] = useState("");
  const [cloning, setCloning] = useState(false);
  const [failure, setFailure] = useState<string>();

  const clone = async () => {
    setCloning(true);
    setFailure(undefined);
    try {
      const dir = await api.githubClone(source.trim(), parent);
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
        onOpenChange(event.open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clone from GitHub</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap="4">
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

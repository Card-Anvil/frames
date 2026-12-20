import { Button, HStack, Input } from "@chakra-ui/react";
import { Field } from "@cardanvil/studio-ui/field";
import { showError } from "@cardanvil/studio-ui/notify";
import { LuFolderOpen } from "react-icons/lu";

import { api } from "#/api";

export interface FolderFieldProps {
  readonly label: string;
  readonly helperText: string;
  readonly value: string;
  readonly onChange: (folder: string) => void;
  /** The folder picker's title. */
  readonly pickerTitle: string;
}

/** A folder, chosen with the system's picker or pasted. */
export function FolderField({
  label,
  helperText,
  value,
  onChange,
  pickerTitle,
}: FolderFieldProps) {
  const choose = async () => {
    try {
      const folder = await api.chooseFolder(pickerTitle);
      if (folder !== null) {
        onChange(folder);
      }
    } catch (error) {
      showError("Couldn't open the folder picker", error);
    }
  };
  return (
    <Field label={label} helperText={helperText} required>
      <HStack w="full">
        <Input
          value={value}
          fontFamily="mono"
          fontSize="sm"
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
        <Button variant="outline" onClick={() => void choose()}>
          <LuFolderOpen />
          Choose…
        </Button>
      </HStack>
    </Field>
  );
}

/** `parent` joined with `name`, with the separator `parent` already uses. */
export function joinFolder(parent: string, name: string): string {
  const separator = parent.includes("\\") ? "\\" : "/";
  return `${parent.replace(/[\\/]+$/, "")}${separator}${name}`;
}

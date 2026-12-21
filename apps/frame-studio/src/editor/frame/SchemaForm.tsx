import {
  Box,
  Button,
  Code,
  HStack,
  IconButton,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@cardanvil/studio-ui/native-select";
import { showError } from "@cardanvil/studio-ui/notify";
import { Switch } from "@cardanvil/studio-ui/switch";
import { useState } from "react";
import {
  LuChevronDown,
  LuChevronRight,
  LuPlus,
  LuTrash2,
} from "react-icons/lu";

import { api } from "#/api";

import {
  type JsonSchema,
  childSchema,
  choices,
  isRequired,
  kindOf,
  missingFields,
  recordKeys,
  starterValue,
} from "../lib/schema.js";
import { AssetDrop, IMAGE_EXTENSIONS } from "./AssetDrop.js";
import { applyChange, placeAsset, setValue } from "./writes.js";

interface Shared {
  readonly root: JsonSchema;
  readonly slug: string;
  readonly editable: boolean;
}

const entriesOf = (value: unknown): [string, unknown][] =>
  value !== null && typeof value === "object" ? Object.entries(value) : [];

const isScalar = (value: unknown): value is string | number | boolean =>
  typeof value === "string" ||
  typeof value === "number" ||
  typeof value === "boolean";

/** The button that takes an optional field, or a list entry, out of the source. */
function RemoveButton({
  shared,
  path,
  label,
}: {
  readonly shared: Shared;
  readonly path: readonly string[];
  readonly label: string;
}) {
  return (
    <IconButton
      size="2xs"
      variant="ghost"
      aria-label={`Remove ${label}`}
      title={`Remove ${label}`}
      disabled={!shared.editable}
      onClick={() =>
        void applyChange(shared.slug, { op: "remove", path: [...path] })
      }
    >
      <LuTrash2 />
    </IconButton>
  );
}

/** A text or number field that writes when it loses focus or Enter is pressed. */
function TextValue({
  shared,
  path,
  label,
  value,
}: {
  readonly shared: Shared;
  readonly path: readonly string[];
  readonly label: string;
  readonly value: string | number;
}) {
  const [draft, setDraft] = useState<string>();
  const shown = draft ?? String(value);
  const commit = () => {
    if (draft === undefined || draft === String(value)) {
      setDraft(undefined);
      return;
    }
    const next = typeof value === "number" ? Number(draft) : draft;
    if (typeof next === "number" && Number.isNaN(next)) {
      showError(`Couldn't change ${label}`, `${draft} isn't a number.`);
      setDraft(undefined);
      return;
    }
    void setValue(shared.slug, path, next).finally(() => {
      setDraft(undefined);
    });
  };
  return (
    <Input
      size="xs"
      aria-label={label}
      type={typeof value === "number" ? "number" : "text"}
      value={shown}
      disabled={!shared.editable}
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          commit();
        } else if (event.key === "Escape") {
          setDraft(undefined);
        }
      }}
    />
  );
}

/** One field: a value to edit in place, or a section holding more. */
function FieldNode({
  shared,
  schema,
  value,
  path,
  name,
  removable,
}: {
  readonly shared: Shared;
  readonly schema: JsonSchema;
  readonly value: unknown;
  readonly path: readonly string[];
  readonly name: string;
  readonly removable: boolean;
}) {
  const { root, slug, editable } = shared;
  const kind = kindOf(root, schema);

  if (kind === "asset") {
    return (
      <HStack align="start" gap="1">
        <Box flex="1" minW="0">
          <AssetDrop
            slug={slug}
            path={path}
            label={name}
            url={typeof value === "string" ? value : undefined}
            editable={editable}
          />
        </Box>
        {removable && <RemoveButton shared={shared} path={path} label={name} />}
      </HStack>
    );
  }

  if (kind === "object" || kind === "record" || kind === "array") {
    return (
      <Section
        shared={shared}
        schema={schema}
        value={value}
        path={path}
        name={name}
        removable={removable}
      />
    );
  }

  let control: React.ReactNode;
  const options = kind === "enum" ? choices(root, schema) : undefined;
  if (options && isScalar(value)) {
    control = (
      <NativeSelectRoot size="xs" disabled={!editable}>
        <NativeSelectField
          aria-label={name}
          value={String(value)}
          items={options.map(String)}
          onChange={(event) => {
            const picked = options.find(
              (option) => String(option) === event.target.value,
            );
            if (picked !== undefined) {
              void setValue(slug, path, picked);
            }
          }}
        />
      </NativeSelectRoot>
    );
  } else if (typeof value === "boolean") {
    control = (
      <Switch
        size="sm"
        aria-label={name}
        checked={value}
        disabled={!editable}
        onCheckedChange={(event) => {
          void setValue(slug, path, event.checked);
        }}
      />
    );
  } else if (typeof value === "string" || typeof value === "number") {
    control = (
      <TextValue shared={shared} path={path} label={name} value={value} />
    );
  } else {
    control = (
      <Code fontSize="xs" truncate title={JSON.stringify(value)}>
        {JSON.stringify(value)}
      </Code>
    );
  }

  return (
    <HStack gap="2">
      <Text
        fontSize="xs"
        color="fg.muted"
        w="32"
        flexShrink="0"
        truncate
        title={name}
      >
        {name}
      </Text>
      <Box flex="1" minW="0">
        {control}
      </Box>
      {removable ? (
        <RemoveButton shared={shared} path={path} label={name} />
      ) : (
        <Box w="6" flexShrink="0" />
      )}
    </HStack>
  );
}

/** An object, record or list: collapsed to its name until opened. */
function Section({
  shared,
  schema,
  value,
  path,
  name,
  removable,
  startOpen = false,
}: {
  readonly shared: Shared;
  readonly schema: JsonSchema;
  readonly value: unknown;
  readonly path: readonly string[];
  readonly name: string;
  readonly removable: boolean;
  readonly startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const count = entriesOf(value).length;
  return (
    <Stack gap="1">
      <HStack gap="1">
        <Button
          size="xs"
          variant="ghost"
          flex="1"
          justifyContent="start"
          aria-expanded={open}
          onClick={() => {
            setOpen((now) => !now);
          }}
        >
          {open ? <LuChevronDown /> : <LuChevronRight />}
          <Text as="span" truncate>
            {name}
          </Text>
          <Text as="span" color="fg.muted" fontWeight="normal">
            {count}
          </Text>
        </Button>
        {removable && <RemoveButton shared={shared} path={path} label={name} />}
      </HStack>
      {open && (
        <Box ps="4" borderStartWidth="1px" ms="2">
          <Fields shared={shared} schema={schema} value={value} path={path} />
        </Box>
      )}
    </Stack>
  );
}

/** An object's or list's fields, and the way to add one. */
function Fields({
  shared,
  schema,
  value,
  path,
}: {
  readonly shared: Shared;
  readonly schema: JsonSchema;
  readonly value: unknown;
  readonly path: readonly string[];
}) {
  const { root } = shared;
  const kind = kindOf(root, schema);
  const list = kind === "array";
  return (
    <Stack gap="1.5" py="1">
      {entriesOf(value).map(([key, item]) => {
        const child = childSchema(root, schema, value, key);
        if (!child) {
          return null;
        }
        return (
          <FieldNode
            key={key}
            shared={shared}
            schema={child}
            value={item}
            path={[...path, key]}
            name={list ? `#${String(Number(key) + 1)}` : key}
            removable={list || !isRequired(root, schema, value, key)}
          />
        );
      })}
      {entriesOf(value).length === 0 && (
        <Text fontSize="xs" color="fg.muted">
          Nothing here yet.
        </Text>
      )}
      <AddField shared={shared} schema={schema} value={value} path={path} />
    </Stack>
  );
}

/** Adds a field the object could have, a key to a record, or an entry to a list. */
function AddField({
  shared,
  schema,
  value,
  path,
}: {
  readonly shared: Shared;
  readonly schema: JsonSchema;
  readonly value: unknown;
  readonly path: readonly string[];
}) {
  const { root, slug, editable } = shared;
  const kind = kindOf(root, schema);
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);

  const present = entriesOf(value).map(([key]) => key);
  const options =
    kind === "object"
      ? missingFields(root, schema, value)
      : kind === "record"
        ? recordKeys(root, schema)?.filter((key) => !present.includes(key))
        : undefined;
  if (kind === "object" && options?.length === 0) {
    return null;
  }

  const add = async (key: string | undefined) => {
    const child =
      kind === "array"
        ? childSchema(root, schema, value, "0")
        : key === undefined
          ? undefined
          : childSchema(root, schema, value, key);
    if (!child) {
      return;
    }
    setBusy(true);
    try {
      const target = key === undefined ? [...path] : [...path, key];
      if (kindOf(root, child) === "asset") {
        if (key === undefined) {
          return;
        }
        const file = await api.chooseFile(
          `An image for ${key}`,
          "Images",
          IMAGE_EXTENSIONS,
        );
        if (file !== null) {
          await placeAsset(slug, target, file, true);
        }
        return;
      }
      const start = starterValue(root, child);
      if (start === undefined) {
        showError(
          `Couldn't add ${key ?? "an entry"}`,
          "It needs a file or a choice the form can't make for you: add it in the frame's source.",
        );
        return;
      }
      const ok =
        kind === "array"
          ? await applyChange(slug, {
              op: "append",
              path: target,
              value: start,
            })
          : await applyChange(slug, {
              op: "insert",
              path: target,
              value: start,
            });
      if (ok) {
        setPicked("");
      }
    } catch (error) {
      showError(`Couldn't add ${key ?? "an entry"}`, error);
    } finally {
      setBusy(false);
    }
  };

  if (kind === "array") {
    return (
      <Box>
        <Button
          size="2xs"
          variant="outline"
          disabled={!editable}
          loading={busy}
          onClick={() => void add(undefined)}
        >
          <LuPlus /> Add an entry
        </Button>
      </Box>
    );
  }

  const key = picked.trim();
  return (
    <HStack gap="2">
      {options ? (
        <NativeSelectRoot size="xs" disabled={!editable} flex="1">
          <NativeSelectField
            aria-label={`A field to add to ${path.at(-1) ?? "the frame"}`}
            value={picked}
            onChange={(event) => {
              setPicked(event.target.value);
            }}
          >
            <option value="">Add a field…</option>
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </NativeSelectField>
        </NativeSelectRoot>
      ) : (
        <Input
          size="xs"
          flex="1"
          placeholder="A new key"
          aria-label={`A key to add to ${path.at(-1) ?? "the frame"}`}
          value={picked}
          disabled={!editable}
          onChange={(event) => {
            setPicked(event.target.value);
          }}
        />
      )}
      <Button
        size="2xs"
        variant="outline"
        disabled={!editable || key === "" || present.includes(key)}
        loading={busy}
        onClick={() => void add(key)}
      >
        <LuPlus /> Add
      </Button>
    </HStack>
  );
}

export interface SchemaFormProps {
  readonly slug: string;
  /** The frame's whole schema: the root its `$ref`s point into. */
  readonly root: JsonSchema;
  /** The schema of the value at `path`. */
  readonly schema: JsonSchema;
  /** The value at `path`, as loaded. */
  readonly value: unknown;
  readonly path: readonly string[];
  readonly editable: boolean;
}

/**
 * Every field of the value at `path`, as its schema describes it: values to edit in place, the
 * fields it could have but doesn't to add, and the optional ones to take out. A field written as
 * something other than a literal is refused by the studio, which says where it is written.
 */
export function SchemaForm({
  slug,
  root,
  schema,
  value,
  path,
  editable,
}: SchemaFormProps) {
  return (
    <Fields
      shared={{ root, slug, editable }}
      schema={schema}
      value={value}
      path={path}
    />
  );
}

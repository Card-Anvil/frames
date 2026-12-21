import {
  Badge,
  Box,
  Button,
  Grid,
  HStack,
  IconButton,
  Input,
  Text,
  VStack,
} from "@chakra-ui/react";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@cardanvil/studio-ui/native-select";
import { showError } from "@cardanvil/studio-ui/notify";
import { Switch } from "@cardanvil/studio-ui/switch";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import { useEffect, useState } from "react";

import type { TextBoxOverride } from "@cardanvil/frame-kit";
import type { InsertValue } from "@cardanvil/frame-kit/studio";
import type { OverrideState } from "@cardanvil/frame-kit/layout";

import { getSchema, getSource } from "../api/client.js";
import { applyChange } from "../frame/writes.js";
import {
  type JsonSchema,
  childSchema,
  choices,
  isRequired,
  kindOf,
  missingFields,
  schemaAt,
  starterValue,
} from "../lib/schema.js";
import type { Provenance, TextBox } from "../api/types.js";
import { kitLayout } from "#/editor/kit";

export interface InspectorProps {
  slug: string;
  boxKey: string | undefined;
  box: TextBox | undefined;
  basePath: readonly string[];
  /** The border and settings the canvas is showing, to mark active overrides. */
  state: OverrideState;
  editable: boolean;
  /**
   * Writes `field` of the box `boxKey`: the box the value was edited on, which a text field
   * committed as it loses focus may no longer be the selected one.
   */
  onChange: (
    boxKey: string,
    field: string,
    value: number | string | boolean,
  ) => void;
  /**
   * Adds a field the box doesn't write, resolving to whether it was taken up:
   * written, or waiting on the shared-value question. Without it, a field is
   * added straight to the source.
   */
  onAdd?: (field: string, value: InsertValue) => Promise<boolean>;
  /** The frame as loaded, for the fields its schema lets a box add. */
  frame?: unknown;
  /** The families a box can name: the frame's own fonts, then the studio's. */
  fontFamilies?: readonly string[];
}

/** The frame's schema, asked for once a box is inspected. */
function useSchema(): JsonSchema | undefined {
  const [schema, setSchema] = useState<JsonSchema>();
  useEffect(() => {
    let live = true;
    getSchema().then(
      (next) => {
        if (live) {
          setSchema(next);
        }
      },
      // No schema: the inspector edits what is there, as before.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);
  return schema;
}

/** Adds a field the box's schema allows and it doesn't write, with a starting value. */
function AddBoxField({
  slug,
  path,
  options,
  root,
  boxSchema,
  editable,
  onAdd,
}: {
  slug: string;
  path: readonly string[];
  options: readonly string[];
  root: JsonSchema;
  boxSchema: JsonSchema;
  editable: boolean;
  onAdd: InspectorProps["onAdd"];
}) {
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const child =
    picked === "" ? undefined : childSchema(root, boxSchema, {}, picked);
  const start = child ? starterValue(root, child) : undefined;
  return (
    <HStack gap="2" pt="1">
      <NativeSelectRoot size="xs" disabled={!editable} flex="1">
        <NativeSelectField
          aria-label="A field to add to the box"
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
      <Button
        size="2xs"
        variant="outline"
        disabled={!editable || start === undefined}
        loading={busy}
        onClick={() => {
          if (start === undefined) {
            return;
          }
          setBusy(true);
          void (
            onAdd
              ? onAdd(picked, start)
              : applyChange(slug, {
                  op: "insert",
                  path: [...path, picked],
                  value: start,
                })
          ).then((ok) => {
            setBusy(false);
            if (ok) {
              setPicked("");
            }
          });
        }}
      >
        <LuPlus /> Add
      </Button>
    </HStack>
  );
}

type Scalar = string | number | boolean;

const isScalar = (value: unknown): value is Scalar =>
  typeof value === "string" ||
  typeof value === "number" ||
  typeof value === "boolean";

/**
 * A text or number field written when it loses focus or Enter is pressed, not on every key: a
 * value typed a character at a time passes through ones the schema refuses (an empty string, a
 * half-typed number) on its way.
 */
function DraftInput({
  label,
  target,
  value,
  disabled,
  list,
  onCommit,
}: {
  readonly label: string;
  /** What the value belongs to: a draft is shown only on what it was typed for. */
  readonly target: string;
  readonly value: string | number;
  readonly disabled: boolean;
  readonly list?: string;
  readonly onCommit: (value: string | number) => void;
}) {
  // A draft keeps what it was typed over and where it goes: clicking another box on the canvas
  // selects it before this field loses focus, and the draft still belongs to the first.
  const [draft, setDraft] = useState<{
    text: string;
    target: string;
    base: string | number;
    commit: (value: string | number) => void;
  }>();
  const commit = () => {
    if (draft === undefined) {
      return;
    }
    setDraft(undefined);
    const { text, base } = draft;
    if (text === String(base)) {
      return;
    }
    if (typeof base === "number") {
      const next = Number(text);
      if (text.trim() === "" || Number.isNaN(next)) {
        showError(`Couldn't change ${label}`, `${text} isn't a number.`);
        return;
      }
      draft.commit(next);
      return;
    }
    draft.commit(text);
  };
  return (
    <Input
      size="xs"
      aria-label={label}
      type={typeof value === "number" ? "number" : "text"}
      list={list}
      value={draft?.target === target ? draft.text : String(value)}
      disabled={disabled}
      onChange={(event) => {
        const text = event.target.value;
        setDraft((current) =>
          current?.target === target
            ? { ...current, text }
            : { text, target, base: value, commit: onCommit },
        );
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

/**
 * The control for one of a box's fields, as its schema describes it: a list of choices for an
 * enum such as `textAlign`, a switch for a flag, and a text or number field otherwise.
 */
function FieldControl({
  field,
  target,
  value,
  options,
  disabled,
  list,
  onCommit,
}: {
  readonly field: string;
  /** The box it belongs to. */
  readonly target: string;
  readonly value: Scalar;
  /** The values the schema allows, when it names them. */
  readonly options: readonly Scalar[] | undefined;
  readonly disabled: boolean;
  readonly list?: string;
  readonly onCommit: (value: Scalar) => void;
}) {
  if (options) {
    // A value the schema doesn't name still shows as what's written, rather than as another.
    const shown = options.includes(value) ? options : [value, ...options];
    return (
      <NativeSelectRoot size="xs" disabled={disabled}>
        <NativeSelectField
          aria-label={field}
          value={String(value)}
          items={shown.map(String)}
          onChange={(event) => {
            const picked = shown.find(
              (option) => String(option) === event.target.value,
            );
            if (picked !== undefined && picked !== value) {
              onCommit(picked);
            }
          }}
        />
      </NativeSelectRoot>
    );
  }
  if (typeof value === "boolean") {
    return (
      <Switch
        size="sm"
        aria-label={field}
        checked={value}
        disabled={disabled}
        onCheckedChange={(event) => {
          onCommit(event.checked);
        }}
      />
    );
  }
  return (
    <DraftInput
      label={field}
      target={target}
      value={value}
      disabled={disabled}
      list={list}
      onCommit={onCommit}
    />
  );
}

/** The fields edited one input apiece: the box's scalars, not its `overrides`. */
const scalarFields = (box: TextBox): string[] =>
  Object.entries(box)
    .filter(([, value]) => isScalar(value))
    .map(([field]) => field);

/** One value or any of several, as a condition writes it. */
const anyOf = (value: string | readonly string[]): string =>
  typeof value === "string" ? value : value.join(" | ");

type PinlinesWhen = NonNullable<TextBoxOverride["when"]["pinlines"]>;

/** Whether a `pinlines` condition names whole values rather than positions. */
const isWholeValue = (
  pinlines: PinlinesWhen,
): pinlines is string | readonly string[] =>
  typeof pinlines === "string" || Array.isArray(pinlines);

/** A `pinlines` condition: `pinlines br`, or `pinlines[0] b`. */
function describePinlines(pinlines: PinlinesWhen): string[] {
  if (isWholeValue(pinlines)) {
    return [`pinlines ${anyOf(pinlines)}`];
  }
  return Object.entries(pinlines).map(
    ([index, colors]) => `pinlines[${index}] ${anyOf(colors)}`,
  );
}

function describeWhen(when: TextBoxOverride["when"]): string {
  const parts = [
    ...(when.border === undefined ? [] : [`border ${anyOf(when.border)}`]),
    ...(when.frameColor === undefined
      ? []
      : [`frameColor ${anyOf(when.frameColor)}`]),
    ...(when.pinlines === undefined ? [] : describePinlines(when.pinlines)),
    ...Object.entries(when.settings ?? {}).map(
      ([key, value]) => `${key} = ${String(value)}`,
    ),
  ];
  return parts.length > 0 ? parts.join(", ") : "always";
}

const describeStyle = (style: TextBoxOverride["style"]): string =>
  Object.entries(style)
    .map(([field, value]) => `${field} ${String(value)}`)
    .join(", ");

/**
 * A box's conditional restyles, read-only: which rule applies is the point,
 * and the rules are written in the frame's source. The ones that match the
 * border and settings on the canvas are marked, and are what it draws.
 */
function OverrideList(props: {
  overrides: readonly TextBoxOverride[];
  state: OverrideState;
}): React.JSX.Element {
  const { overrides, state } = props;
  return (
    <VStack align="stretch" gap="1" pt="2" borderTopWidth="1px">
      <Text fontSize="xs" textTransform="uppercase" color="fg.muted">
        Overrides
      </Text>
      {overrides.length === 0 && (
        <Text fontSize="xs" color="fg.muted">
          None: this box keeps its own style whatever the border does.
        </Text>
      )}
      {overrides.map((override, index) => {
        const active = kitLayout.overrideMatches(override.when, state);
        return (
          <HStack
            // Rules have no identity beyond their position in the list.
            key={index}
            gap="2"
            align="start"
            opacity={active ? 1 : 0.5}
          >
            <Badge
              size="sm"
              colorPalette={active ? "teal" : "gray"}
              variant={active ? "solid" : "outline"}
            >
              {active ? "active" : "idle"}
            </Badge>
            <Text fontSize="xs">
              {describeWhen(override.when)} → {describeStyle(override.style)}
            </Text>
          </HStack>
        );
      })}
    </VStack>
  );
}

/** Order the contract declares, with geometry first. */
const FIELD_ORDER = [
  "x",
  "y",
  "width",
  "height",
  "fontSize",
  "color",
  "outlineColor",
  "outlineWidth",
  "opacity",
  "textAlign",
  "verticalAlign",
  "fontFamily",
  "shadow",
];

function ProvenanceBadge({ value }: { value: Provenance | undefined }) {
  if (!value) {
    return null;
  }
  if (value.editable) {
    const shared = value.shared.length;
    const where = `${value.file}:${String(value.line)}`;
    return (
      <Text
        fontSize="10px"
        color={shared > 0 ? "fg.warning" : "fg.success"}
        truncate
        title={
          shared > 0
            ? `${where} — also read by ${String(shared)} other box ${
                shared === 1 ? "set" : "sets"
              }: ${value.shared
                .map((impact) => `${impact.layout}.${impact.boxSet}`)
                .join(", ")}`
            : where
        }
      >
        {value.file.split("/").pop()}:{value.line}
        {shared > 0 ? ` · shared ×${String(shared + 1)}` : ""}
        {value.sharedDefault ? " · default" : ""}
      </Text>
    );
  }
  return (
    <Text fontSize="10px" color="fg.warning" truncate title={value.detail}>
      🔒 {value.reason}
    </Text>
  );
}

/** No answers yet: the start of every request. */
const NO_PROVENANCE: Readonly<Record<string, Provenance>> = {};

export function Inspector(props: InspectorProps): React.JSX.Element {
  const {
    slug,
    boxKey,
    box,
    basePath,
    state,
    editable,
    onChange,
    onAdd,
    frame,
    fontFamilies = [],
  } = props;
  const schema = useSchema();
  // Answers are kept with the box they were asked for, so another box shows none until its own
  // come back, without resetting state in an effect.
  const [answered, setAnswered] = useState<{
    box: unknown;
    boxKey: string;
    provenance: Record<string, Provenance>;
  }>();
  const provenance =
    answered !== undefined && answered.box === box && answered.boxKey === boxKey
      ? answered.provenance
      : NO_PROVENANCE;

  // Ask the server where each field is written, so a locked value is visible
  // before the user tries to drag it.
  useEffect(() => {
    if (!boxKey || !box) {
      return;
    }
    let cancelled = false;
    const fields = scalarFields(box);
    void Promise.all(
      fields.map(async (field) => {
        try {
          return [
            field,
            await getSource(slug, [...basePath, boxKey, field], true),
          ] as const;
        } catch {
          return undefined;
        }
      }),
    ).then((entries) => {
      if (cancelled) {
        return;
      }
      setAnswered({
        box,
        boxKey,
        provenance: Object.fromEntries(
          entries.filter((entry) => entry !== undefined),
        ),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [slug, boxKey, box, basePath]);

  if (!boxKey || !box) {
    return (
      <Box p="3">
        <Text fontSize="xs" color="fg.muted">
          Select a box to edit it.
        </Text>
      </Box>
    );
  }

  const boxPath = [...basePath, boxKey];
  const boxSchema =
    schema && frame !== undefined
      ? schemaAt(schema, frame, boxPath)
      : undefined;
  const addable =
    schema && boxSchema ? missingFields(schema, boxSchema, box) : [];
  const fields = scalarFields(box);
  const present = FIELD_ORDER.filter((field) => fields.includes(field)).concat(
    fields.filter((field) => !FIELD_ORDER.includes(field)),
  );

  return (
    <VStack align="stretch" gap="2" p="3">
      {/* Whether the frame is read-only is the toolbar's to say, once for every box. */}
      <Text fontWeight="600">{boxKey}</Text>

      {present.map((field) => {
        const value = (box as unknown as Record<string, unknown>)[field];
        if (!isScalar(value)) {
          return null;
        }
        const source = provenance[field];
        const locked = !editable || (source !== undefined && !source.editable);
        const fieldSchema =
          schema && boxSchema
            ? childSchema(schema, boxSchema, box, field)
            : undefined;
        const options =
          schema && fieldSchema && kindOf(schema, fieldSchema) === "enum"
            ? choices(schema, fieldSchema)
            : undefined;
        return (
          <Grid
            key={field}
            templateColumns="90px 1fr"
            gap="2"
            alignItems="center"
          >
            <Text fontSize="xs" color="fg.muted" truncate title={field}>
              {field}
            </Text>
            <VStack align="stretch" gap="0">
              <HStack gap="1">
                <Box flex="1" minW="0">
                  <FieldControl
                    field={field}
                    target={boxKey}
                    value={value}
                    options={options}
                    disabled={locked}
                    list={
                      field === "fontFamily"
                        ? "inspector-font-families"
                        : undefined
                    }
                    onCommit={(next) => {
                      onChange(boxKey, field, next);
                    }}
                  />
                </Box>
                {schema &&
                  boxSchema &&
                  !isRequired(schema, boxSchema, box, field) && (
                    <IconButton
                      size="2xs"
                      variant="ghost"
                      aria-label={`Remove ${field}`}
                      title={`Remove ${field}`}
                      disabled={locked}
                      onClick={() =>
                        void applyChange(slug, {
                          op: "remove",
                          path: [...boxPath, field],
                        })
                      }
                    >
                      <LuTrash2 />
                    </IconButton>
                  )}
              </HStack>
              <ProvenanceBadge value={source} />
            </VStack>
          </Grid>
        );
      })}

      <datalist id="inspector-font-families">
        {fontFamilies.map((family) => (
          <option key={family} value={family}>
            {family}
          </option>
        ))}
      </datalist>

      {schema && boxSchema && addable.length > 0 && (
        <AddBoxField
          slug={slug}
          path={boxPath}
          options={addable}
          root={schema}
          boxSchema={boxSchema}
          editable={editable}
          onAdd={onAdd}
        />
      )}

      {box.overrides !== undefined && (
        <OverrideList overrides={box.overrides} state={state} />
      )}
    </VStack>
  );
}

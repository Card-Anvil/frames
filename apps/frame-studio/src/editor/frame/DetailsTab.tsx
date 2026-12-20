import {
  Badge,
  Button,
  Code,
  HStack,
  Input,
  Separator,
  Stack,
  Text,
  Textarea,
  Wrap,
} from "@chakra-ui/react";
import { Field } from "@cardanvil/studio-ui/field";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@cardanvil/studio-ui/native-select";
import { errorText, showError, showSuccess } from "@cardanvil/studio-ui/notify";
import { Switch } from "@cardanvil/studio-ui/switch";
import { useEffect, useState } from "react";
import { LuPlus, LuX } from "react-icons/lu";

import { LICENSES } from "#/components/NewFrameDialog";

import { type FrameMetaFile, getMeta, postMeta } from "../api/client.js";
import { applyChange, setValue } from "./writes.js";

export interface DetailsTabProps {
  readonly slug: string;
  /** The frame as loaded: its name, description and tags. */
  readonly frame: {
    readonly name?: unknown;
    readonly description?: unknown;
    readonly tags?: unknown;
  };
  readonly editable: boolean;
}

/** What the meta form edits, as typed: blank fields are taken out. */
interface MetaDraft {
  authorName: string;
  authorUrl: string;
  license: string;
  homepage: string;
  private: boolean;
}

const draftOf = (meta: FrameMetaFile): MetaDraft => ({
  authorName: meta.author.name,
  authorUrl: meta.author.url ?? "",
  license: meta.license,
  homepage: meta.homepage ?? "",
  private: meta.private === true,
});

/** The meta file's changes for a draft: blank optional fields come out (null). */
const changesOf = (draft: MetaDraft): Record<string, unknown> => ({
  author: {
    name: draft.authorName.trim(),
    ...(draft.authorUrl.trim() === "" ? {} : { url: draft.authorUrl.trim() }),
  },
  license: draft.license.trim(),
  homepage: draft.homepage.trim() === "" ? null : draft.homepage.trim(),
  private: draft.private ? true : null,
});

/** A text field that writes a frame literal when it loses focus. */
function FrameText({
  slug,
  field,
  value,
  editable,
  multiline = false,
}: {
  readonly slug: string;
  readonly field: string;
  readonly value: string;
  readonly editable: boolean;
  readonly multiline?: boolean;
}) {
  const [draft, setDraft] = useState<string>();
  const commit = () => {
    if (draft !== undefined && draft !== value) {
      void setValue(slug, [field], draft).finally(() => {
        setDraft(undefined);
      });
    } else {
      setDraft(undefined);
    }
  };
  const props = {
    value: draft ?? value,
    disabled: !editable,
    onBlur: commit,
  };
  return multiline ? (
    <Textarea
      {...props}
      size="sm"
      autoresize
      onChange={(event) => {
        setDraft(event.target.value);
      }}
    />
  ) : (
    <Input
      {...props}
      size="sm"
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          commit();
        }
      }}
    />
  );
}

/**
 * What the frame is: its name, description and tags (written in its source), and who made it,
 * its licence and whether it is released (its `frame.meta.json`). Its id is shown, not edited:
 * Card Anvil keeps every card made with the frame by it.
 */
export function DetailsTab({ slug, frame, editable }: DetailsTabProps) {
  const [meta, setMeta] = useState<FrameMetaFile>();
  const [draft, setDraft] = useState<MetaDraft>();
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [tag, setTag] = useState("");

  useEffect(() => {
    let live = true;
    getMeta(slug).then(
      (next) => {
        if (live) {
          setMeta(next);
          setDraft(draftOf(next));
          setFailure(undefined);
        }
      },
      (error: unknown) => {
        if (live) {
          setFailure(errorText(error));
        }
      },
    );
    return () => {
      live = false;
    };
  }, [slug]);

  const tags = Array.isArray(frame.tags)
    ? frame.tags.filter((item): item is string => typeof item === "string")
    : [];

  const save = async () => {
    if (!draft) {
      return;
    }
    setSaving(true);
    try {
      const saved = await postMeta(slug, changesOf(draft));
      setMeta(saved.meta);
      setDraft(draftOf(saved.meta));
      showSuccess("Saved the frame's details");
    } catch (error) {
      showError("Couldn't save the frame's details", error);
    } finally {
      setSaving(false);
    }
  };

  const licenses =
    draft && !LICENSES.some((license) => license.value === draft.license)
      ? [{ value: draft.license, label: draft.license }, ...LICENSES]
      : LICENSES;

  return (
    <Stack gap="4">
      <Field label="Name">
        <FrameText
          slug={slug}
          field="name"
          value={typeof frame.name === "string" ? frame.name : ""}
          editable={editable}
        />
      </Field>
      <Field label="Description">
        <FrameText
          slug={slug}
          field="description"
          value={typeof frame.description === "string" ? frame.description : ""}
          editable={editable}
          multiline
        />
      </Field>
      <Field label="Tags" helperText="How the gallery groups the frame.">
        <Stack gap="2" w="full">
          <Wrap gap="1">
            {tags.map((name, index) => (
              <Badge
                key={`${name}-${String(index)}`}
                size="md"
                variant="subtle"
              >
                {name}
                <Button
                  size="2xs"
                  variant="plain"
                  p="0"
                  minW="0"
                  h="auto"
                  aria-label={`Remove the tag ${name}`}
                  disabled={!editable}
                  onClick={() =>
                    void applyChange(slug, {
                      op: "remove",
                      path: ["tags", String(index)],
                    })
                  }
                >
                  <LuX />
                </Button>
              </Badge>
            ))}
          </Wrap>
          <HStack gap="2">
            <Input
              size="sm"
              placeholder="A tag"
              aria-label="A tag to add"
              value={tag}
              disabled={!editable}
              onChange={(event) => {
                setTag(event.target.value);
              }}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={
                !editable || tag.trim() === "" || tags.includes(tag.trim())
              }
              onClick={() => {
                void applyChange(slug, {
                  op: "append",
                  path: ["tags"],
                  value: tag.trim(),
                }).then((ok) => {
                  if (ok) {
                    setTag("");
                  }
                });
              }}
            >
              <LuPlus /> Add
            </Button>
          </HStack>
        </Stack>
      </Field>

      <Separator />

      {failure !== undefined && (
        <Text fontSize="sm" color="fg.error">
          Couldn&apos;t read frame.meta.json: {failure}
        </Text>
      )}
      {meta && draft && (
        <Stack gap="4">
          <Field
            label="Id"
            helperText="How Card Anvil knows this frame. It can't change once the frame is released."
          >
            <Code>{meta.id}</Code>
          </Field>
          <Field label="Made by" required>
            <Input
              size="sm"
              value={draft.authorName}
              disabled={!editable}
              onChange={(event) => {
                setDraft({ ...draft, authorName: event.target.value });
              }}
            />
          </Field>
          <Field label="Their page" optionalText="Optional">
            <Input
              size="sm"
              type="url"
              placeholder="https://"
              value={draft.authorUrl}
              disabled={!editable}
              onChange={(event) => {
                setDraft({ ...draft, authorUrl: event.target.value });
              }}
            />
          </Field>
          <Field label="Licence">
            <NativeSelectRoot size="sm" disabled={!editable}>
              <NativeSelectField
                value={draft.license}
                items={licenses}
                onChange={(event) => {
                  setDraft({ ...draft, license: event.target.value });
                }}
              />
            </NativeSelectRoot>
          </Field>
          <Field label="Homepage" optionalText="Optional">
            <Input
              size="sm"
              type="url"
              placeholder="https://"
              value={draft.homepage}
              disabled={!editable}
              onChange={(event) => {
                setDraft({ ...draft, homepage: event.target.value });
              }}
            />
          </Field>
          <Switch
            checked={draft.private}
            disabled={!editable}
            onCheckedChange={(event) => {
              setDraft({ ...draft, private: event.checked });
            }}
          >
            Private: checked, but never released
          </Switch>
          <HStack justify="end">
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setDraft(draftOf(meta));
              }}
            >
              Undo changes
            </Button>
            <Button
              size="sm"
              loading={saving}
              disabled={!editable || draft.authorName.trim() === ""}
              onClick={() => void save()}
            >
              Save details
            </Button>
          </HStack>
        </Stack>
      )}
    </Stack>
  );
}

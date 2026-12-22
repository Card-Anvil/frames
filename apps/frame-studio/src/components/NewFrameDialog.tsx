import { Button, HStack, Input, Stack, Text } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Checkbox } from "@cardanvil/studio-ui/checkbox";
import { Field } from "@cardanvil/studio-ui/field";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@cardanvil/studio-ui/native-select";
import { errorText, showSuccess } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuPlus } from "react-icons/lu";

import { BarButton } from "#/components/BarButton";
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
import { sidecar } from "#/sidecar";
import type {
  LayoutChoice,
  NewFrameLayout,
  NewFrameOptions,
  NewFrameVariant,
} from "#/sidecarProtocol";

/** The licences a frame is usually released under; Creative Commons first, as art is. */
export const LICENSES = [
  { value: "CC-BY-4.0", label: "CC BY 4.0: anyone may use it, crediting you" },
  {
    value: "CC-BY-SA-4.0",
    label: "CC BY-SA 4.0: as CC BY, and changes share alike",
  },
  { value: "CC-BY-NC-4.0", label: "CC BY-NC 4.0: as CC BY, not commercially" },
  { value: "CC0-1.0", label: "CC0: no rights reserved" },
  { value: "MIT", label: "MIT" },
];

/**
 * The id a frame is suggested: reverse-DNS under the repository's GitHub owner, which is theirs
 * alone, or under example.com until the repository is on GitHub.
 */
export function suggestedId(owner: string | null, slug: string): string {
  const prefix =
    owner === null
      ? "com.example"
      : `io.github.${owner.toLowerCase().replace(/[^a-z0-9-]/g, "-")}`;
  return `${prefix}.${slug || "frame"}`;
}

/** `layouts` by family, in the order they come. */
function byGroup(layouts: readonly LayoutChoice[]): [string, LayoutChoice[]][] {
  const groups = new Map<string, LayoutChoice[]>();
  for (const layout of layouts) {
    groups.set(layout.group, [...(groups.get(layout.group) ?? []), layout]);
  }
  return [...groups];
}

/**
 * Adds a frame to the open repository: its name and id, who made it and its licence, and the
 * layouts and variants of Frame Studio's example it starts from, with boxes and placeholder art
 * that already render.
 */
export function NewFrameDialog() {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<NewFrameOptions>();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [author, setAuthor] = useState<string>();
  const [idEdit, setIdEdit] = useState<string>();
  const [license, setLicense] = useState("CC-BY-4.0");
  const [layouts, setLayouts] = useState<readonly NewFrameLayout[]>(["normal"]);
  const [variants, setVariants] = useState<readonly NewFrameVariant[]>([]);
  const [creating, setCreating] = useState(false);
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    if (!open) {
      return;
    }
    let live = true;
    sidecar.newFrameOptions().then(
      (next) => {
        if (live) {
          setOptions(next);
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
  }, [open]);

  const slug = folderNameFor(name);
  const id = idEdit ?? suggestedId(options?.owner ?? null, slug);
  const authorValue = author ?? options?.author ?? "";
  const labelOf = (key: NewFrameLayout) =>
    options?.layouts.find((layout) => layout.key === key)?.label ?? key;
  /** A variant counts only with a layout it changes; one without is left out. */
  const applies = (key: NewFrameVariant) =>
    options?.variants
      .find((variant) => variant.key === key)
      ?.layouts.some((layout) => layouts.includes(layout)) === true;

  const reset = () => {
    setName("");
    setDescription("");
    setIdEdit(undefined);
    setLayouts(["normal"]);
    setVariants([]);
    setFailure(undefined);
  };

  const create = async () => {
    setCreating(true);
    setFailure(undefined);
    try {
      await sidecar.createFrame({
        name: name.trim(),
        slug,
        id,
        description: description.trim(),
        author: authorValue.trim(),
        license,
        layouts,
        variants: variants.filter(applies),
      });
      showSuccess(`Made ${name.trim()}`, {
        description: `Its files are in frames/${slug}. Replace the placeholder art one image at a time.`,
      });
      setOpen(false);
      reset();
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setCreating(false);
    }
  };

  const toggle = (key: NewFrameLayout, on: boolean) => {
    setLayouts((current) =>
      on ? [...current, key] : current.filter((layout) => layout !== key),
    );
  };
  const toggleVariant = (key: NewFrameVariant, on: boolean) => {
    setVariants((current) =>
      on ? [...current, key] : current.filter((variant) => variant !== key),
    );
  };
  const allPicked =
    options !== undefined && layouts.length === options.layouts.length;

  return (
    <DialogRoot
      size="lg"
      scrollBehavior="inside"
      open={open}
      onOpenChange={(event) => {
        setOpen(event.open);
      }}
    >
      <DialogTrigger asChild>
        <BarButton icon={<LuPlus />} label="New frame" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New frame</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap="4">
            <Field label="Name" required>
              <Input
                value={name}
                placeholder="Parchment"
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
              label="Id"
              helperText="How Card Anvil knows this frame. It can't change once the frame is released."
              required
            >
              <Input
                value={id}
                fontFamily="mono"
                fontSize="sm"
                onChange={(event) => {
                  setIdEdit(event.target.value);
                }}
              />
            </Field>
            <Field label="Made by" required>
              <Input
                value={authorValue}
                onChange={(event) => {
                  setAuthor(event.target.value);
                }}
              />
            </Field>
            <Field label="Licence">
              <NativeSelectRoot>
                <NativeSelectField
                  value={license}
                  items={LICENSES}
                  onChange={(event) => {
                    setLicense(event.target.value);
                  }}
                />
              </NativeSelectRoot>
            </Field>
            {options?.blocked != null && (
              <Alert status="warning" title="frame-kit is out of date">
                {options.blocked}
              </Alert>
            )}
            <Stack gap="3">
              <HStack justify="space-between">
                <Text fontWeight="medium" fontSize="sm">
                  Layouts
                </Text>
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={options === undefined}
                  onClick={() => {
                    setLayouts(
                      allPicked
                        ? []
                        : (options?.layouts.map((layout) => layout.key) ?? []),
                    );
                  }}
                >
                  {allPicked ? "Pick none" : "Pick all"}
                </Button>
              </HStack>
              {byGroup(options?.layouts ?? []).map(([group, choices]) => (
                <Stack key={group} as="fieldset" gap="1.5">
                  <Text
                    as="legend"
                    fontSize="xs"
                    color="fg.muted"
                    fontWeight="medium"
                    mb="1.5"
                  >
                    {group}
                  </Text>
                  {choices.map((layout) => (
                    <Checkbox
                      key={layout.key}
                      checked={layouts.includes(layout.key)}
                      onCheckedChange={(event) => {
                        toggle(layout.key, event.checked === true);
                      }}
                    >
                      {layout.label}
                      <Text as="span" color="fg.muted">
                        {" "}
                        — {layout.description}
                      </Text>
                    </Checkbox>
                  ))}
                </Stack>
              ))}
            </Stack>
            {options !== undefined && options.variants.length > 0 && (
              <Stack as="fieldset" gap="1.5">
                <Text as="legend" fontWeight="medium" fontSize="sm" mb="2">
                  Variants
                </Text>
                <Text fontSize="xs" color="fg.muted">
                  Kept as values of the frame's "Frame variant" setting, for the
                  layouts they change.
                </Text>
                {options.variants.map((variant) => (
                  <Checkbox
                    key={variant.key}
                    checked={
                      variants.includes(variant.key) && applies(variant.key)
                    }
                    disabled={!applies(variant.key)}
                    onCheckedChange={(event) => {
                      toggleVariant(variant.key, event.checked === true);
                    }}
                  >
                    {variant.label}
                    <Text as="span" color="fg.muted">
                      {" "}
                      — {variant.description} For{" "}
                      {variant.layouts.map(labelOf).join(", ")}.
                    </Text>
                  </Checkbox>
                ))}
              </Stack>
            )}
            {failure !== undefined && (
              <Alert status="error" title="Couldn't make the frame">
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
            disabled={
              slug === "" || layouts.length === 0 || options?.blocked != null
            }
            loading={creating}
            loadingText="Drawing its art…"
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

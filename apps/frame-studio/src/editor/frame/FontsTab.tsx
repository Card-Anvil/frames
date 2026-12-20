import {
  Badge,
  Box,
  Button,
  HStack,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Field } from "@cardanvil/studio-ui/field";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@cardanvil/studio-ui/native-select";
import { showError } from "@cardanvil/studio-ui/notify";
import { useState } from "react";
import { LuType } from "react-icons/lu";

import { api } from "#/api";
import { useFileDropTarget } from "#/hooks/fileDrop";

import { applyChange, placeFont } from "./writes.js";

/** Fonts a frame can ship. frame-kit's `FONT_EXTENSIONS`, kept here for the window's picker. */
export const FONT_EXTENSIONS = [".ttf", ".otf", ".woff", ".woff2"];

/** A frame's `fonts` entry, as loaded. */
export interface LoadedFont {
  readonly family: string;
  readonly src: string;
  readonly weight?: "normal" | "bold";
  readonly style?: "normal" | "italic";
  readonly postScriptName?: string;
}

const STYLE_WORDS =
  /\b(regular|bold|italic|oblique|medium|book|roman|semibold|light)\b/gi;

/** A family name from a font's file name: `OldStyle-BoldItalic.woff2` is "Old Style". */
export function familyFromFile(file: string): string {
  const name = file.split(/[\\/]/).pop() ?? file;
  const stem = name.replace(/\.[^.]+$/, "");
  return (
    stem
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[-_]+/g, " ")
      .replace(STYLE_WORDS, "")
      .replace(/\s+/g, " ")
      .trim() || stem
  );
}

/** The weight and style a font's file name says. */
function faceFromFile(file: string): {
  weight: "normal" | "bold";
  style: "normal" | "italic";
} {
  const name = file.toLowerCase();
  return {
    weight: name.includes("bold") ? "bold" : "normal",
    style:
      name.includes("italic") || name.includes("oblique") ? "italic" : "normal",
  };
}

export interface FontsTabProps {
  readonly slug: string;
  readonly fonts: readonly LoadedFont[];
  readonly editable: boolean;
}

/**
 * The fonts a frame ships: one entry per family, weight and style. A dropped font is copied into
 * the frame's `fonts` folder, and its family is then one the boxes' `fontFamily` can name.
 */
export function FontsTab({ slug, fonts, editable }: FontsTabProps) {
  const [file, setFile] = useState<string>();
  const [family, setFamily] = useState("");
  const [weight, setWeight] = useState<"normal" | "bold">("normal");
  const [style, setStyle] = useState<"normal" | "italic">("normal");
  const [postScriptName, setPostScriptName] = useState("");
  const [busy, setBusy] = useState(false);

  const pick = (next: string) => {
    if (!FONT_EXTENSIONS.some((ext) => next.toLowerCase().endsWith(ext))) {
      showError(
        "Couldn't use that file",
        `Drop a font: ${FONT_EXTENSIONS.join(", ")}.`,
      );
      return;
    }
    const face = faceFromFile(next);
    setFile(next);
    setFamily(familyFromFile(next));
    setWeight(face.weight);
    setStyle(face.style);
    setPostScriptName("");
  };

  const drop = useFileDropTarget((paths) => {
    const [first] = paths;
    if (editable && first !== undefined) {
      pick(first);
    }
  });

  const choose = async () => {
    try {
      const next = await api.chooseFile(
        "A font for the frame",
        "Fonts",
        FONT_EXTENSIONS,
      );
      if (next !== null) {
        pick(next);
      }
    } catch (error) {
      showError("Couldn't open the file picker", error);
    }
  };

  const add = async () => {
    if (file === undefined) {
      return;
    }
    setBusy(true);
    try {
      const ok = await placeFont(slug, {
        from: file,
        family: family.trim(),
        weight,
        style,
        ...(postScriptName.trim() === ""
          ? {}
          : { postScriptName: postScriptName.trim() }),
      });
      if (ok) {
        setFile(undefined);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack gap="4">
      <Stack gap="2">
        {fonts.length === 0 && (
          <Text fontSize="sm" color="fg.muted">
            This frame ships no fonts: its text uses Card Anvil&apos;s.
          </Text>
        )}
        {fonts.map((font, index) => (
          <HStack
            // A font has no identity beyond its place in the list.
            key={index}
            gap="2"
            p="2"
            borderWidth="1px"
            rounded="l2"
          >
            <LuType aria-hidden />
            <Text fontSize="sm" fontWeight="medium" flex="1" truncate>
              {font.family}
            </Text>
            {font.weight === "bold" && <Badge size="sm">bold</Badge>}
            {font.style === "italic" && <Badge size="sm">italic</Badge>}
            <Button
              size="2xs"
              variant="ghost"
              disabled={!editable}
              aria-label={`Remove ${font.family}`}
              onClick={() =>
                void applyChange(slug, {
                  op: "remove",
                  path: ["fonts", String(index)],
                })
              }
            >
              Remove
            </Button>
          </HStack>
        ))}
      </Stack>

      <Box
        {...drop.props}
        p="4"
        borderWidth="1px"
        borderStyle="dashed"
        rounded="l2"
        colorPalette="teal"
        borderColor={drop.active ? "colorPalette.solid" : "border"}
        bg={drop.active ? "colorPalette.subtle" : undefined}
      >
        {file === undefined ? (
          <Stack gap="2" align="center" textAlign="center">
            <Text fontSize="sm">Drop a font here to add it</Text>
            <Text fontSize="xs" color="fg.muted">
              Ship only a font whose licence lets you share it.
            </Text>
            <Button
              size="xs"
              variant="outline"
              disabled={!editable}
              onClick={() => void choose()}
            >
              Choose a font…
            </Button>
          </Stack>
        ) : (
          <Stack gap="3">
            <Text fontSize="sm" truncate title={file}>
              {file.split(/[\\/]/).pop()}
            </Text>
            <Field
              label="Family"
              helperText="What the frame's text boxes name it by."
              required
            >
              <Input
                size="sm"
                value={family}
                onChange={(event) => {
                  setFamily(event.target.value);
                }}
              />
            </Field>
            <HStack gap="3">
              <Field label="Weight">
                <NativeSelectRoot size="sm">
                  <NativeSelectField
                    value={weight}
                    items={["normal", "bold"]}
                    onChange={(event) => {
                      setWeight(
                        event.target.value === "bold" ? "bold" : "normal",
                      );
                    }}
                  />
                </NativeSelectRoot>
              </Field>
              <Field label="Style">
                <NativeSelectRoot size="sm">
                  <NativeSelectField
                    value={style}
                    items={["normal", "italic"]}
                    onChange={(event) => {
                      setStyle(
                        event.target.value === "italic" ? "italic" : "normal",
                      );
                    }}
                  />
                </NativeSelectRoot>
              </Field>
            </HStack>
            <Field
              label="PostScript name"
              optionalText="Optional"
              helperText="Lets a PSD export keep this font's text as text."
            >
              <Input
                size="sm"
                value={postScriptName}
                onChange={(event) => {
                  setPostScriptName(event.target.value);
                }}
              />
            </Field>
            <HStack justify="end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setFile(undefined);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={family.trim() === ""}
                loading={busy}
                onClick={() => void add()}
              >
                Add the font
              </Button>
            </HStack>
          </Stack>
        )}
      </Box>
    </Stack>
  );
}

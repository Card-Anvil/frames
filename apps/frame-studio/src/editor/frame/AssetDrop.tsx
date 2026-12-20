import { Box, Button, HStack, Image, Stack, Text } from "@chakra-ui/react";
import { Checkbox } from "@cardanvil/studio-ui/checkbox";
import { showError } from "@cardanvil/studio-ui/notify";
import { useState } from "react";
import { LuImage, LuImagePlus } from "react-icons/lu";

import { api } from "#/api";
import { useFileDropTarget } from "#/hooks/fileDrop";

import { placeAsset } from "./writes.js";

/** Images a frame can draw. frame-kit's `IMAGE_EXTENSIONS`, kept here for the window's picker. */
export const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".avif"];

export interface AssetDropProps {
  readonly slug: string;
  /** The field's path in the frame. */
  readonly path: readonly string[];
  /** What the field is called, as a label. */
  readonly label: string;
  /** The image it draws now, if it draws one. */
  readonly url: string | undefined;
  readonly editable: boolean;
}

/**
 * One image field: what it draws now, and a place to drop or choose the image to draw instead.
 * A PNG can be trimmed to what it shows as it goes in; it keeps its place on the sheet.
 */
export function AssetDrop({
  slug,
  path,
  label,
  url,
  editable,
}: AssetDropProps) {
  const [trim, setTrim] = useState(true);
  const [busy, setBusy] = useState(false);

  const use = async (file: string) => {
    setBusy(true);
    try {
      await placeAsset(slug, path, file, trim);
    } finally {
      setBusy(false);
    }
  };

  const drop = useFileDropTarget((paths) => {
    const [file] = paths;
    if (!editable || file === undefined) {
      return;
    }
    if (!IMAGE_EXTENSIONS.some((ext) => file.toLowerCase().endsWith(ext))) {
      showError(
        `Couldn't use that file for ${label}`,
        `Drop an image: ${IMAGE_EXTENSIONS.join(", ")}.`,
      );
      return;
    }
    void use(file);
  });

  const choose = async () => {
    try {
      const file = await api.chooseFile(
        `An image for ${label}`,
        "Images",
        IMAGE_EXTENSIONS,
      );
      if (file !== null) {
        await use(file);
      }
    } catch (error) {
      showError("Couldn't open the file picker", error);
    }
  };

  return (
    <HStack
      {...drop.props}
      gap="3"
      p="2"
      borderWidth="1px"
      borderStyle={drop.active ? "dashed" : "solid"}
      borderColor={drop.active ? "colorPalette.solid" : "border"}
      colorPalette="teal"
      bg={drop.active ? "colorPalette.subtle" : undefined}
      rounded="l2"
      align="center"
    >
      <Box
        w="16"
        h="20"
        flexShrink="0"
        display="grid"
        placeItems="center"
        bg="bg.muted"
        rounded="l1"
        overflow="hidden"
      >
        {url === undefined ? (
          <LuImage aria-hidden />
        ) : (
          <Image
            src={url}
            alt={label}
            maxW="full"
            maxH="full"
            objectFit="contain"
          />
        )}
      </Box>
      <Stack gap="1" flex="1" minW="0">
        <Text fontSize="sm" fontWeight="medium" truncate title={path.join(".")}>
          {label}
        </Text>
        <Text fontSize="xs" color="fg.muted">
          {url === undefined
            ? "No image yet."
            : "Drop an image here to replace it."}
        </Text>
        <HStack gap="3">
          <Button
            size="xs"
            variant="outline"
            disabled={!editable}
            loading={busy}
            onClick={() => void choose()}
          >
            <LuImagePlus />
            {url === undefined ? "Add…" : "Replace…"}
          </Button>
          <Checkbox
            size="sm"
            checked={trim}
            disabled={!editable}
            onCheckedChange={(event) => {
              setTrim(event.checked === true);
            }}
          >
            Trim a PNG
          </Checkbox>
        </HStack>
      </Stack>
    </HStack>
  );
}

import { Button, Heading, Stack, Tabs, Text } from "@chakra-ui/react";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuSlidersHorizontal } from "react-icons/lu";

import {
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "#/components/ui/drawer";

import { getSchema } from "../api/client.js";
import type { FramePayload, FrameSlot } from "../api/types.js";
import { type JsonSchema, schemaAt } from "../lib/schema.js";
import { AssetDrop } from "./AssetDrop.js";
import { DetailsTab } from "./DetailsTab.js";
import { FontsTab, type LoadedFont } from "./FontsTab.js";
import { PsdTab } from "./PsdTab.js";
import { SchemaForm } from "./SchemaForm.js";

/** The value at `path` in `value`. */
const valueAt = (value: unknown, path: readonly string[]): unknown => {
  let current = value;
  for (const key of path) {
    current =
      current !== null && typeof current === "object"
        ? (Reflect.get(current, key) as unknown)
        : undefined;
  }
  return current;
};

export interface FrameDrawerProps {
  readonly payload: FramePayload;
  /** The asset and mask sets of the layout on the canvas, for the Art tab. */
  readonly artSlots: readonly FrameSlot[];
  readonly editable: boolean;
}

/**
 * Everything about a frame the canvas doesn't show: its details and licence, its art and fonts,
 * every other field its schema allows, and building its art from a PSD. Each change is written to
 * the frame's source, and the canvas follows when the studio reloads it.
 */
export function FrameDrawer({ payload, artSlots, editable }: FrameDrawerProps) {
  const [schema, setSchema] = useState<JsonSchema>();
  const [failure, setFailure] = useState<string>();
  const { slug, frame } = payload;

  useEffect(() => {
    let live = true;
    getSchema().then(
      (next) => {
        if (live) {
          setSchema(next);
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
  }, []);

  const loaded = frame as {
    name?: unknown;
    description?: unknown;
    tags?: unknown;
    previewImage?: unknown;
    fonts?: readonly LoadedFont[];
  };

  return (
    <DrawerRoot size="md">
      <DrawerTrigger asChild>
        {/* Named for the frame: with the Frames drawer choosing it, this is where the editor says
            which frame is open. */}
        <Button
          size="xs"
          variant="outline"
          maxW="14rem"
          aria-label={`Frame: ${payload.name}`}
          title={`${payload.name}: its details, art, fonts and every field`}
        >
          <LuSlidersHorizontal />
          <Text as="span" truncate>
            {payload.name}
          </Text>
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{payload.name}</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>
          <Tabs.Root defaultValue="details" size="sm" lazyMount unmountOnExit>
            <Tabs.List>
              <Tabs.Trigger value="details">Details</Tabs.Trigger>
              <Tabs.Trigger value="art">Art</Tabs.Trigger>
              <Tabs.Trigger value="fonts">Fonts</Tabs.Trigger>
              <Tabs.Trigger value="fields">All fields</Tabs.Trigger>
              <Tabs.Trigger value="psd">PSD</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="details">
              <DetailsTab slug={slug} frame={loaded} editable={editable} />
            </Tabs.Content>
            <Tabs.Content value="art">
              <Stack gap="4">
                <AssetDrop
                  slug={slug}
                  path={["previewImage"]}
                  label="Preview image"
                  url={
                    typeof loaded.previewImage === "string"
                      ? loaded.previewImage
                      : undefined
                  }
                  editable={editable}
                />
                {schema &&
                  artSlots.map((slot) => {
                    const slotSchema = schemaAt(schema, frame, slot.path);
                    return slotSchema ? (
                      <Stack key={slot.path.join(".")} gap="2">
                        <Heading size="sm">{slot.key}</Heading>
                        <SchemaForm
                          slug={slug}
                          root={schema}
                          schema={slotSchema}
                          value={valueAt(frame, slot.path)}
                          path={slot.path}
                          editable={editable}
                        />
                      </Stack>
                    ) : null;
                  })}
              </Stack>
            </Tabs.Content>
            <Tabs.Content value="fonts">
              <FontsTab
                slug={slug}
                fonts={loaded.fonts ?? []}
                editable={editable}
              />
            </Tabs.Content>
            <Tabs.Content value="fields">
              {schema ? (
                <SchemaForm
                  slug={slug}
                  root={schema}
                  schema={schema}
                  value={frame}
                  path={[]}
                  editable={editable}
                />
              ) : (
                <Text fontSize="sm" color={failure ? "fg.error" : "fg.muted"}>
                  {failure ?? "Reading the frame's schema…"}
                </Text>
              )}
            </Tabs.Content>
            <Tabs.Content value="psd">
              <PsdTab slug={slug} editable={editable} />
            </Tabs.Content>
          </Tabs.Root>
        </DrawerBody>
        <DrawerCloseTrigger />
      </DrawerContent>
    </DrawerRoot>
  );
}

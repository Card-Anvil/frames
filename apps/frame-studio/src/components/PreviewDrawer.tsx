import {
  Badge,
  Button,
  HStack,
  Input,
  List,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Field } from "@cardanvil/studio-ui/field";
import { showError, showSuccess } from "@cardanvil/studio-ui/notify";
import { LuCopy, LuExternalLink, LuMonitorUp } from "react-icons/lu";

import { api } from "#/api";
import {
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "#/components/ui/drawer";
import type { PreviewStatus } from "#/sidecarProtocol";
import { BarButton } from "#/components/BarButton";

export interface PreviewDrawerProps {
  /** The folder the preview build writes to, the same for every repository. */
  readonly previewDir: string;
  /** The open repository's build, or null with none open. */
  readonly status: PreviewStatus | null;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "medium" });

/** What the build last did, in a line. */
function BuildSummary({ status }: { status: PreviewStatus | null }) {
  if (status === null) {
    return <Text color="fg.muted">Open a repository to build its frames.</Text>;
  }
  if (status.building) {
    return (
      <HStack gap="2">
        <Spinner size="sm" />
        <Text>Building your frames…</Text>
      </HStack>
    );
  }
  if (status.error !== null) {
    return (
      <Stack gap="1">
        <Badge colorPalette="red" alignSelf="start">
          The build failed
        </Badge>
        <Text fontFamily="mono" fontSize="sm" whiteSpace="pre-wrap">
          {status.error}
        </Text>
      </Stack>
    );
  }
  const build = status.lastBuild;
  if (build === null) {
    return null;
  }
  const errors = build.problems.filter(
    (problem) => problem.severity === "error",
  );
  return (
    <Stack gap="2">
      <Text>
        Built {build.frames.length} frame{build.frames.length === 1 ? "" : "s"}{" "}
        at {timeFormat.format(new Date(build.at))}. Card Anvil picks them up by
        itself.
      </Text>
      {errors.length > 0 && (
        <Stack gap="1">
          <Badge colorPalette="red" alignSelf="start">
            {errors.length} problem{errors.length === 1 ? "" : "s"}, not built
          </Badge>
          <List.Root fontSize="sm" ps="4">
            {errors.map((problem) => (
              <List.Item
                key={`${problem.frame ?? ""}:${problem.file ?? ""}:${problem.message}`}
              >
                {problem.frame !== undefined && <b>{problem.frame}: </b>}
                {problem.message}
              </List.Item>
            ))}
          </List.Root>
        </Stack>
      )}
    </Stack>
  );
}

/**
 * Seeing your frames in Card Anvil: the preview folder to link there, how to link it, and what the
 * build last did. The folder is the same for every repository, so it is linked once per computer.
 */
export function PreviewDrawer({ previewDir, status }: PreviewDrawerProps) {
  const link = async () => {
    try {
      await api.linkInCardAnvil(previewDir);
    } catch (error) {
      showError("Couldn't open Card Anvil", error);
    }
  };

  const copy = async () => {
    try {
      await api.copyText(previewDir);
      showSuccess("Copied the folder's path");
    } catch (error) {
      showError("Couldn't copy the path", error);
    }
  };

  return (
    <DrawerRoot size="md">
      <DrawerTrigger asChild>
        <BarButton
          variant="outline"
          icon={<LuMonitorUp />}
          label="Preview in Card Anvil"
        />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Preview in Card Anvil</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>
          <Stack gap="6">
            <BuildSummary status={status} />
            <Stack gap="3">
              <Text>
                Frame Studio builds the open repository's frames into one
                folder, the same one for every repository. Link Card Anvil's
                desktop app to it once.
              </Text>
              <Button alignSelf="start" onClick={() => void link()}>
                <LuExternalLink />
                Open in Card Anvil
              </Button>
              <Text fontSize="sm" color="fg.muted">
                Card Anvil asks before it links the folder. If yours is too old
                to answer, link it by hand:
              </Text>
              <List.Root as="ol" ps="5" gap="1">
                <List.Item>
                  In Card Anvil, open the Frame Gallery and its <b>Linked</b>{" "}
                  tab.
                </List.Item>
                <List.Item>
                  Under <b>Frame Folder</b>, choose <b>Choose Folder…</b> and
                  paste this path into the folder picker's address bar.
                </List.Item>
                <List.Item>
                  Your frames appear in Card Anvil's frame list, and update as
                  you save.
                </List.Item>
              </List.Root>
              <Field label="Preview folder">
                <HStack w="full" gap="2">
                  <Input readOnly value={previewDir} fontFamily="mono" />
                  <Button onClick={() => void copy()}>
                    <LuCopy />
                    Copy
                  </Button>
                </HStack>
              </Field>
            </Stack>
          </Stack>
        </DrawerBody>
        <DrawerCloseTrigger />
      </DrawerContent>
    </DrawerRoot>
  );
}

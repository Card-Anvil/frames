import {
  Badge,
  Box,
  Button,
  HStack,
  List,
  Stack,
  Text,
  Wrap,
} from "@chakra-ui/react";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuLayoutGrid } from "react-icons/lu";

import {
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "#/components/ui/drawer";
import { getFrame, getFrames, subscribe } from "#/editor/api/client";
import type { FrameSummary, Problem } from "#/editor/api/types";
import { useOpenFrame } from "#/stores/openFrame";
import { BarButton } from "#/components/BarButton";

/** How a frame's newest load went, in a word and a colour. */
export function statusOf(frame: FrameSummary): {
  label: string;
  palette: string;
} {
  if (frame.errors > 0) {
    return {
      label: `${String(frame.errors)} ${frame.errors === 1 ? "error" : "errors"}`,
      palette: "red",
    };
  }
  if (frame.warnings > 0) {
    return {
      label: `${String(frame.warnings)} ${frame.warnings === 1 ? "warning" : "warnings"}`,
      palette: "orange",
    };
  }
  return { label: "ready", palette: "green" };
}

/** A frame's problems, read when its row is opened. */
function Problems({ slug }: { readonly slug: string }) {
  const [problems, setProblems] = useState<readonly Problem[]>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    let live = true;
    getFrame(slug).then(
      (payload) => {
        if (live) {
          setProblems(
            payload.stale ? (payload.staleProblems ?? []) : payload.problems,
          );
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
  if (failure !== undefined) {
    return (
      <Text fontSize="sm" color="fg.error">
        {failure}
      </Text>
    );
  }
  if (!problems || problems.length === 0) {
    return null;
  }
  return (
    <List.Root fontSize="sm" ps="4" gap="1">
      {problems.map((problem) => (
        <List.Item
          key={`${problem.file ?? ""}:${problem.path ?? ""}:${problem.message}`}
        >
          <Text
            as="span"
            color={problem.severity === "error" ? "fg.error" : "fg.warning"}
          >
            {problem.message}
          </Text>
          {(problem.path ?? problem.file) !== undefined && (
            <Text as="span" color="fg.muted" fontFamily="mono" fontSize="xs">
              {" "}
              {problem.path ?? problem.file}
            </Text>
          )}
        </List.Item>
      ))}
    </List.Root>
  );
}

/**
 * The repository at a glance: every frame, whether it loads and passes its checks, and what's
 * wrong when it doesn't, kept current as files change. Opening one shows it in the editor.
 */
export function FramesDrawer() {
  const [open, setOpen] = useState(false);
  const [frames, setFrames] = useState<readonly FrameSummary[]>();
  const [failure, setFailure] = useState<string>();
  const [expanded, setExpanded] = useState<string>();
  const openFrame = useOpenFrame((state) => state.open);
  const current = useOpenFrame((state) => state.slug);

  // Read now, and again whenever the studio reloads a frame.
  useEffect(() => {
    let live = true;
    const read = () => {
      getFrames().then(
        (list) => {
          if (live) {
            setFrames(list);
            setFailure(undefined);
          }
        },
        (error: unknown) => {
          if (live) {
            setFailure(errorText(error));
          }
        },
      );
    };
    read();
    const stop = subscribe(read);
    return () => {
      live = false;
      stop();
    };
  }, []);

  const failing = frames?.filter((frame) => frame.errors > 0).length ?? 0;

  return (
    <DrawerRoot
      size="md"
      open={open}
      onOpenChange={(event) => {
        setOpen(event.open);
      }}
    >
      <DrawerTrigger asChild>
        <BarButton
          icon={<LuLayoutGrid />}
          label="Frames"
          badge={
            failing > 0 && (
              <Badge size="sm" colorPalette="red" variant="solid">
                {failing}
              </Badge>
            )
          }
        />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Frames</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>
          {failure !== undefined && (
            <Text fontSize="sm" color="fg.error">
              Couldn&apos;t list the frames: {failure}
            </Text>
          )}
          {frames?.length === 0 && (
            <Text fontSize="sm" color="fg.muted">
              No frames yet: add one with New frame.
            </Text>
          )}
          <Stack gap="2">
            {frames?.map((frame) => {
              const status = statusOf(frame);
              const showing = expanded === frame.slug;
              return (
                <Box
                  key={frame.slug}
                  borderWidth="1px"
                  rounded="l2"
                  p="3"
                  borderColor={
                    frame.slug === current ? "colorPalette.solid" : undefined
                  }
                  colorPalette="teal"
                >
                  <HStack gap="2" align="start">
                    <Stack gap="0.5" flex="1" minW="0">
                      <Text fontWeight="medium" truncate>
                        {frame.name}
                      </Text>
                      <Text
                        fontSize="xs"
                        color="fg.muted"
                        fontFamily="mono"
                        truncate
                      >
                        {frame.id}
                      </Text>
                    </Stack>
                    <Badge colorPalette={status.palette}>{status.label}</Badge>
                  </HStack>
                  <Wrap gap="1" mt="2">
                    {frame.layouts.map((layout) => (
                      <Badge key={layout} size="sm" variant="outline">
                        {layout}
                      </Badge>
                    ))}
                    {frame.private && (
                      <Badge size="sm" colorPalette="gray">
                        private
                      </Badge>
                    )}
                    {frame.stale && (
                      <Badge size="sm" colorPalette="orange">
                        showing its last good version
                      </Badge>
                    )}
                  </Wrap>
                  {showing && (
                    <Box mt="2">
                      <Problems slug={frame.slug} />
                    </Box>
                  )}
                  <HStack mt="2" justify="end" gap="2">
                    {frame.errors + frame.warnings > 0 && (
                      <Button
                        size="xs"
                        variant="ghost"
                        aria-expanded={showing}
                        onClick={() => {
                          setExpanded(showing ? undefined : frame.slug);
                        }}
                      >
                        {showing ? "Hide problems" : "Show problems"}
                      </Button>
                    )}
                    {frame.slug === current ? (
                      <Button size="xs" variant="outline" disabled>
                        In the editor
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        variant="outline"
                        aria-label={`Open ${frame.name}`}
                        onClick={() => {
                          openFrame(frame.slug);
                          setOpen(false);
                        }}
                      >
                        Open
                      </Button>
                    )}
                  </HStack>
                </Box>
              );
            })}
          </Stack>
        </DrawerBody>
        <DrawerCloseTrigger />
      </DrawerContent>
    </DrawerRoot>
  );
}

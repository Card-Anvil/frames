import { Box, Stack, Text } from "@chakra-ui/react";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";

import { api } from "#/api";

/** How a diff's line is drawn. */
function lineStyle(line: string): { color?: string; bg?: string } {
  if (line.startsWith("+++") || line.startsWith("---")) {
    return { color: "fg.muted" };
  }
  if (line.startsWith("+")) {
    return { color: "green.fg", bg: "green.subtle" };
  }
  if (line.startsWith("-")) {
    return { color: "red.fg", bg: "red.subtle" };
  }
  if (line.startsWith("@@")) {
    return { color: "blue.fg" };
  }
  return {};
}

/** The lines a reader cares about: the change, without Git's bookkeeping headers. */
export function visibleLines(diff: string): string[] {
  const lines = diff.split("\n");
  const start = lines.findIndex(
    (line) => line.startsWith("@@") || line.startsWith("Binary"),
  );
  return (start === -1 ? lines : lines.slice(start)).filter(
    (line, index, all) => !(index === all.length - 1 && line === ""),
  );
}

export interface DiffViewProps {
  readonly root: string;
  readonly path: string;
  readonly staged: boolean;
  readonly untracked: boolean;
}

/** One file's change, line by line. An image or other binary file says only that it changed. */
export function DiffView({ root, path, staged, untracked }: DiffViewProps) {
  const [diff, setDiff] = useState<string>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    let live = true;
    api.gitDiff(root, path, staged, untracked).then(
      (text) => {
        if (live) {
          setDiff(text);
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
  }, [root, path, staged, untracked]);

  const lines = diff === undefined ? [] : visibleLines(diff);
  const binary = lines.some((line) => line.startsWith("Binary"));

  return (
    <Stack gap="1">
      <Text fontSize="sm" fontWeight="medium" truncate title={path}>
        {path}
      </Text>
      {failure !== undefined && (
        <Text fontSize="sm" color="fg.error">
          {failure}
        </Text>
      )}
      {diff !== undefined && (binary || lines.length === 0) && (
        <Text fontSize="sm" color="fg.muted">
          {binary
            ? "An image or other file that isn't text: it changed."
            : "No change to show."}
        </Text>
      )}
      {!binary && lines.length > 0 && (
        <Box
          as="pre"
          fontFamily="mono"
          fontSize="xs"
          bg="bg.subtle"
          rounded="l2"
          overflow="auto"
          maxH="96"
          py="1"
        >
          {lines.map((line, index) => (
            <Box
              // Lines repeat; their place is what they are.
              key={index}
              px="2"
              whiteSpace="pre"
              {...lineStyle(line)}
            >
              {line === "" ? " " : line}
            </Box>
          ))}
        </Box>
      )}
    </Stack>
  );
}

import {
  Badge,
  Box,
  Button,
  HStack,
  IconButton,
  Separator,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { errorText, showError, showSuccess } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import {
  LuArrowDown,
  LuArrowUp,
  LuGitCommitHorizontal,
  LuMinus,
  LuPlus,
  LuRefreshCw,
} from "react-icons/lu";

import { BarButton } from "#/components/BarButton";
import { BranchPicker } from "#/components/changes/BranchPicker";
import { api } from "#/api";
import type { ChangeKind } from "#/bindings/ChangeKind";
import type { FileChange } from "#/bindings/FileChange";
import type { RepoChanges } from "#/bindings/RepoChanges";
import {
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "#/components/ui/drawer";

import { DiffView } from "./DiffView";

const KIND: Record<
  ChangeKind,
  { letter: string; label: string; palette: string }
> = {
  added: { letter: "A", label: "added", palette: "green" },
  untracked: { letter: "N", label: "new", palette: "green" },
  modified: { letter: "M", label: "changed", palette: "blue" },
  renamed: { letter: "R", label: "renamed", palette: "purple" },
  deleted: { letter: "D", label: "deleted", palette: "red" },
  conflicted: { letter: "!", label: "in conflict", palette: "orange" },
};

/** The file a diff is shown for, and on which side. */
interface Selected {
  readonly path: string;
  readonly staged: boolean;
  readonly untracked: boolean;
}

function FileRow({
  file,
  staged,
  selected,
  busy,
  onSelect,
  onMove,
}: {
  readonly file: FileChange;
  readonly staged: boolean;
  readonly selected: boolean;
  readonly busy: boolean;
  readonly onSelect: () => void;
  readonly onMove: () => void;
}) {
  const kind = KIND[file.kind];
  const name = file.path.split("/").pop() ?? file.path;
  const folder = file.path.slice(0, file.path.length - name.length);
  return (
    <HStack
      gap="2"
      px="2"
      py="1"
      rounded="l1"
      bg={selected ? "bg.emphasized" : undefined}
      _hover={{ bg: selected ? "bg.emphasized" : "bg.muted" }}
    >
      <Badge
        size="sm"
        colorPalette={kind.palette}
        title={kind.label}
        fontFamily="mono"
      >
        {kind.letter}
      </Badge>
      <Button
        variant="plain"
        size="xs"
        flex="1"
        minW="0"
        justifyContent="start"
        px="0"
        aria-pressed={selected}
        onClick={onSelect}
        title={file.previous ? `${file.previous} → ${file.path}` : file.path}
      >
        <Text as="span" truncate>
          {name}
        </Text>
        <Text as="span" color="fg.muted" fontWeight="normal" truncate>
          {folder}
        </Text>
      </Button>
      {file.kind !== "conflicted" && (
        <IconButton
          size="2xs"
          variant="ghost"
          aria-label={
            staged ? `Leave ${file.path} out` : `Include ${file.path}`
          }
          title={
            staged ? "Leave it out of the commit" : "Include it in the commit"
          }
          disabled={busy}
          onClick={onMove}
        >
          {staged ? <LuMinus /> : <LuPlus />}
        </IconButton>
      )}
    </HStack>
  );
}

export interface ChangesDrawerProps {
  readonly root: string;
}

/**
 * The open repository's changes, and getting them to GitHub: see what changed in each file, pick
 * what goes in the commit, write what it does (drafted from the frames changed), commit, pull
 * and push.
 */
export function ChangesDrawer({ root }: ChangesDrawerProps) {
  const [open, setOpen] = useState(false);
  const [changes, setChanges] = useState<RepoChanges>();
  const [failure, setFailure] = useState<string>();
  const [selected, setSelected] = useState<Selected>();
  const [message, setMessage] = useState("");
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState<
    "stage" | "commit" | "pull" | "push" | "load"
  >();

  const load = async (fetch: boolean) => {
    setBusy("load");
    try {
      const next = await api.gitChanges(root, fetch);
      setChanges(next);
      setFailure(undefined);
      if (!edited) {
        setMessage(
          next.staged.length === 0
            ? ""
            : await api.gitSuggestMessage(next.staged),
        );
      }
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setBusy(undefined);
    }
  };

  // Asked once a minute while closed, for the count on the button; on opening, GitHub too.
  useEffect(() => {
    let live = true;
    const count = () => {
      api.gitChanges(root, false).then(
        (next) => {
          if (live) {
            setChanges(next);
          }
        },
        () => undefined,
      );
    };
    count();
    const timer = setInterval(count, 60_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [root]);

  const act = async (
    kind: "stage" | "commit" | "pull" | "push",
    work: () => Promise<unknown>,
    done?: string,
  ) => {
    setBusy(kind);
    try {
      await work();
      if (done !== undefined) {
        showSuccess(done);
      }
      if (kind === "commit") {
        setEdited(false);
        setMessage("");
        setSelected(undefined);
      }
    } catch (error) {
      showError(
        {
          stage: "Couldn't change what's included",
          commit: "Couldn't commit",
          pull: "Couldn't pull",
          push: "Couldn't push",
        }[kind],
        error,
      );
    } finally {
      setBusy(undefined);
    }
    await load(false);
  };

  const count =
    (changes?.staged.length ?? 0) +
    (changes?.unstaged.length ?? 0) +
    (changes?.conflicted.length ?? 0);

  const list = (files: readonly FileChange[], staged: boolean) =>
    files.map((file) => (
      <FileRow
        key={`${String(staged)}:${file.path}`}
        file={file}
        staged={staged}
        busy={busy !== undefined}
        selected={selected?.path === file.path && selected.staged === staged}
        onSelect={() => {
          setSelected({
            path: file.path,
            staged,
            untracked: file.kind === "untracked",
          });
        }}
        onMove={() =>
          void act("stage", () =>
            staged
              ? api.gitUnstage(root, [file.path])
              : api.gitStage(root, [file.path]),
          )
        }
      />
    ));

  return (
    <DrawerRoot
      size="lg"
      open={open}
      onOpenChange={(event) => {
        setOpen(event.open);
        if (event.open) {
          void load(true);
        }
      }}
    >
      <DrawerTrigger asChild>
        <BarButton
          icon={<LuGitCommitHorizontal />}
          label="Changes"
          badge={
            count > 0 && (
              <Badge size="sm" colorPalette="teal" variant="solid">
                {count}
              </Badge>
            )
          }
        />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Changes</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>
          <Stack gap="4">
            {failure !== undefined && (
              <Alert
                status="error"
                title="Couldn't read the repository's changes"
              >
                {failure}
              </Alert>
            )}
            {changes && (
              <HStack gap="2" wrap="wrap" align="start">
                <BranchPicker
                  root={root}
                  current={changes.branch}
                  disabled={busy !== undefined}
                  onChanged={() => void load(false)}
                />
                <Text fontSize="sm" lineHeight="2rem">
                  {changes.upstream === null
                    ? "Not on GitHub yet"
                    : `${String(changes.ahead)} to push and ${String(changes.behind)} to pull`}
                </Text>
                <Box flex="1" />
                <IconButton
                  size="xs"
                  variant="ghost"
                  aria-label="Look again"
                  title="Look again, and ask GitHub what's new"
                  loading={busy === "load"}
                  onClick={() => void load(true)}
                >
                  <LuRefreshCw />
                </IconButton>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={
                    busy !== undefined ||
                    changes.upstream === null ||
                    changes.behind === 0
                  }
                  loading={busy === "pull"}
                  onClick={() =>
                    void act(
                      "pull",
                      () => api.gitPull(root),
                      "Pulled from GitHub",
                    )
                  }
                >
                  <LuArrowDown /> Pull
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={
                    busy !== undefined ||
                    (changes.upstream !== null && changes.ahead === 0) ||
                    changes.behind > 0
                  }
                  loading={busy === "push"}
                  onClick={() =>
                    void act(
                      "push",
                      () => api.gitPush(root),
                      "Pushed to GitHub",
                    )
                  }
                >
                  <LuArrowUp /> Push
                </Button>
              </HStack>
            )}
            {changes && changes.behind > 0 && changes.ahead > 0 && (
              <Alert
                status="warning"
                title="GitHub has commits this copy doesn't"
              >
                Pull them before you push.
              </Alert>
            )}
            {changes && changes.conflicted.length > 0 && (
              <Alert status="warning" title="Some files are in conflict">
                Both this copy and GitHub&apos;s changed them. Sort them out in
                your editor, then include them.
              </Alert>
            )}

            {changes && (
              <Stack gap="1">
                <HStack>
                  <Text fontSize="sm" fontWeight="semibold" flex="1">
                    In the next commit
                  </Text>
                  <Button
                    size="2xs"
                    variant="ghost"
                    disabled={busy !== undefined || changes.staged.length === 0}
                    onClick={() =>
                      void act("stage", () =>
                        api.gitUnstage(
                          root,
                          changes.staged.map((file) => file.path),
                        ),
                      )
                    }
                  >
                    Leave all out
                  </Button>
                </HStack>
                {changes.staged.length === 0 ? (
                  <Text fontSize="xs" color="fg.muted" px="2">
                    Nothing yet: include the changes below.
                  </Text>
                ) : (
                  list(changes.staged, true)
                )}
                <HStack pt="2">
                  <Text fontSize="sm" fontWeight="semibold" flex="1">
                    Not included
                  </Text>
                  <Button
                    size="2xs"
                    variant="ghost"
                    disabled={
                      busy !== undefined || changes.unstaged.length === 0
                    }
                    onClick={() =>
                      void act("stage", () =>
                        api.gitStage(
                          root,
                          changes.unstaged.map((file) => file.path),
                        ),
                      )
                    }
                  >
                    Include all
                  </Button>
                </HStack>
                {changes.unstaged.length === 0 &&
                changes.conflicted.length === 0 ? (
                  <Text fontSize="xs" color="fg.muted" px="2">
                    Nothing else has changed.
                  </Text>
                ) : (
                  <>
                    {list(changes.conflicted, false)}
                    {list(changes.unstaged, false)}
                  </>
                )}
              </Stack>
            )}

            {selected && (
              <>
                <Separator />
                <DiffView
                  root={root}
                  path={selected.path}
                  staged={selected.staged}
                  untracked={selected.untracked}
                />
              </>
            )}
          </Stack>
        </DrawerBody>
        <DrawerFooter>
          <Stack gap="2" w="full">
            <Textarea
              size="sm"
              aria-label="What this commit changes"
              placeholder="What this commit changes"
              autoresize
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setEdited(true);
              }}
            />
            <HStack justify="end">
              <Button
                size="sm"
                disabled={
                  busy !== undefined ||
                  (changes?.staged.length ?? 0) === 0 ||
                  message.trim() === ""
                }
                loading={busy === "commit"}
                onClick={() =>
                  void act(
                    "commit",
                    () => api.gitCommit(root, message),
                    "Committed",
                  )
                }
              >
                Commit
              </Button>
            </HStack>
          </Stack>
        </DrawerFooter>
        <DrawerCloseTrigger />
      </DrawerContent>
    </DrawerRoot>
  );
}

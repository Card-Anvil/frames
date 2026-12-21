import {
  Badge,
  Button,
  createListCollection,
  HStack,
  IconButton,
  Input,
  Stack,
} from "@chakra-ui/react";
import { showError, showSuccess } from "@cardanvil/studio-ui/notify";
import {
  SelectContent,
  SelectItem,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectTrigger,
  SelectValueText,
} from "@cardanvil/studio-ui/select";
import { useEffect, useMemo, useRef, useState } from "react";
import { LuGitBranchPlus, LuX } from "react-icons/lu";

import { api } from "#/api";
import type { Branch } from "#/bindings/Branch";
import { sidecar } from "#/sidecar";

export interface BranchPickerProps {
  readonly root: string;
  /** The branch the repository is on, as the drawer last read it; null between branches. */
  readonly current: string | null;
  /** Something else in the drawer is under way. */
  readonly disabled: boolean;
  /** After a switch or a new branch, for the drawer to read its changes again. */
  readonly onChanged: () => void;
}

/**
 * The branch the repository is on, to switch from: to one of its own, or one only GitHub has,
 * which is then made here. A switch loads the repository again, so the studio and the preview
 * show the frames as that branch has them, and installs its dependencies first when they differ.
 * A new branch starts from where the repository is, uncommitted changes and all.
 */
export function BranchPicker({
  root,
  current,
  disabled,
  onChanged,
}: BranchPickerProps) {
  const [branches, setBranches] = useState<readonly Branch[]>([]);
  const [busy, setBusy] = useState<"switch" | "create">();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);

  // Opened from its button, the name's field takes the typing.
  useEffect(() => {
    if (naming) {
      nameInput.current?.focus();
    }
  }, [naming]);

  useEffect(() => {
    let live = true;
    api.gitBranches(root).then(
      (next) => {
        if (live) {
          setBranches(next);
        }
      },
      // The picker still shows the branch the drawer read; there's just nothing to switch to.
      () => undefined,
    );
    return () => {
      live = false;
    };
    // Read again once the branch has changed, which may have made one here or on GitHub.
  }, [root, current]);

  const collection = useMemo(
    () =>
      createListCollection({
        items: [...branches],
        itemToString: (branch) => branch.name,
        itemToValue: (branch) => branch.name,
      }),
    [branches],
  );

  const switchTo = async (next: string) => {
    if (next === current) {
      return;
    }
    setBusy("switch");
    try {
      const switched = await api.gitSwitchBranch(root, next);
      // Loaded again, so the studio and the preview read the branch's frames, and its own
      // frame-kit once its dependencies are installed.
      await (switched.dependenciesChanged
        ? sidecar.reinstall()
        : sidecar.openRepo(root));
      showSuccess(`On ${next}`, {
        description: switched.dependenciesChanged
          ? "Its dependencies differ, so they're being installed again."
          : undefined,
      });
    } catch (error) {
      showError(`Couldn't switch to ${next}`, error);
    } finally {
      setBusy(undefined);
      onChanged();
    }
  };

  const create = async () => {
    const branch = name.trim();
    setBusy("create");
    try {
      await api.gitCreateBranch(root, branch);
      showSuccess(`On ${branch}`, {
        description:
          "A new branch, from where you were. Push to put it on GitHub.",
      });
      setNaming(false);
      setName("");
    } catch (error) {
      showError("Couldn't start the branch", error);
    } finally {
      setBusy(undefined);
      onChanged();
    }
  };

  const off = disabled || busy !== undefined;

  return (
    <Stack gap="2">
      <HStack gap="1">
        <SelectRoot
          collection={collection}
          size="xs"
          width="14rem"
          disabled={off}
          value={current === null ? [] : [current]}
          onValueChange={(event) => {
            const [next] = event.value;
            if (next !== undefined) {
              void switchTo(next);
            }
          }}
        >
          {/* Its name for screen readers: a label on the trigger names only its wrapper. */}
          <SelectLabel srOnly>Branch</SelectLabel>
          <SelectTrigger clearable={false}>
            <SelectValueText placeholder={current ?? "No branch"} />
          </SelectTrigger>
          {/* In a drawer, a portalled list would open behind it. */}
          <SelectContent portalled={false}>
            {collection.items.map((branch) => (
              <SelectItem item={branch} key={branch.name}>
                <SelectItemText truncate>{branch.name}</SelectItemText>
                {!branch.local && (
                  <Badge size="xs" variant="outline">
                    on GitHub
                  </Badge>
                )}
                {branch.local && !branch.onGithub && (
                  <Badge size="xs" variant="outline" colorPalette="gray">
                    not pushed
                  </Badge>
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </SelectRoot>
        <IconButton
          size="xs"
          variant="ghost"
          aria-label="New branch"
          title="Start a branch from here"
          disabled={off}
          loading={busy === "switch"}
          onClick={() => {
            setNaming((on) => !on);
          }}
        >
          <LuGitBranchPlus />
        </IconButton>
      </HStack>
      {naming && (
        <HStack
          as="form"
          gap="1"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <Input
            size="xs"
            width="14rem"
            aria-label="New branch's name"
            placeholder="new-branch"
            ref={nameInput}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Button
            size="xs"
            type="submit"
            disabled={name.trim() === "" || off}
            loading={busy === "create"}
          >
            Start it
          </Button>
          <IconButton
            size="xs"
            variant="ghost"
            aria-label="Don't start a branch"
            onClick={() => {
              setNaming(false);
              setName("");
            }}
          >
            <LuX />
          </IconButton>
        </HStack>
      )}
    </Stack>
  );
}

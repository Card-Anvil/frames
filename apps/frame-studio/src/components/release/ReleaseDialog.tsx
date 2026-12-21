import {
  Badge,
  Button,
  Group,
  HStack,
  Link,
  Spinner,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { Field } from "@cardanvil/studio-ui/field";
import { errorText, showError, showSuccess } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuExternalLink, LuRocket } from "react-icons/lu";

import { BarButton } from "#/components/BarButton";
import { api } from "#/api";
import { openLink } from "#/openLink";
import type { Bump } from "#/bindings/Bump";
import type { ReleaseStatus } from "#/bindings/ReleaseStatus";
import type { RepoChanges } from "#/bindings/RepoChanges";
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog";
import { getFrames } from "#/editor/api/client";
import { type SuggestedBump, suggestBump } from "#/lib/bump";

const BUMPS: readonly { bump: Bump; label: string; help: string }[] = [
  { bump: "patch", label: "Patch", help: "Fixes, art and tweaks" },
  { bump: "minor", label: "Minor", help: "New frames or layouts" },
  { bump: "major", label: "Major", help: "Frames or layouts taken away" },
];

/** The version a bump makes from `tag`, as `release.yml` works it out. */
export function nextVersion(tag: string | undefined, bump: Bump): string {
  const [major = 0, minor = 0, patch = 0] = (tag ?? "v0.0.0")
    .replace(/^v/, "")
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  switch (bump) {
    case "major":
      return `v${String(major + 1)}.0.0`;
    case "minor":
      return `v${String(major)}.${String(minor + 1)}.0`;
    case "patch":
      return `v${String(major)}.${String(minor)}.${String(patch + 1)}`;
  }
}

/** How often a release that is running is asked after. */
const FOLLOW_EVERY = 5000;

const running = (status: ReleaseStatus | undefined) =>
  status?.run != null && status.run.status !== "completed";

export interface ReleaseDialogProps {
  readonly root: string;
}

/**
 * Releasing the open repository: suggests how much to raise the version from what changed since
 * the last release, runs its `release.yml` on GitHub, follows the run, and links the release it
 * makes. Once a release carries `frame-index.json`, it offers to list the frames in the gallery.
 */
export function ReleaseDialog({ root }: ReleaseDialogProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ReleaseStatus>();
  const [changes, setChanges] = useState<RepoChanges>();
  const [suggested, setSuggested] = useState<SuggestedBump>();
  const [bump, setBump] = useState<Bump>();
  const [notes, setNotes] = useState("");
  const [failure, setFailure] = useState<string>();
  const [starting, setStarting] = useState(false);
  const [startedAt, setStartedAt] = useState<number>();

  // Everything the dialog shows, asked for when it opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    let live = true;
    Promise.all([
      api.releaseStatus(root),
      api.gitChanges(root, true),
      getFrames(),
    ]).then(
      ([nextStatus, nextChanges, frames]) => {
        if (!live) {
          return;
        }
        setStatus(nextStatus);
        setChanges(nextChanges);
        const next = suggestBump(
          nextStatus.latest?.hasIndex === true
            ? nextStatus.latest.frames
            : null,
          frames,
        );
        setSuggested(next);
        setBump((chosen) => chosen ?? next.bump);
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
  }, [open, root]);

  // A started release is followed until its run ends: GitHub lists it a moment after it starts.
  const following = startedAt !== undefined || running(status);
  useEffect(() => {
    if (!open || !following) {
      return;
    }
    const timer = setInterval(() => {
      api.releaseStatus(root).then(
        (next) => {
          setStatus(next);
          const run = next.run;
          if (
            startedAt !== undefined &&
            run &&
            Date.parse(run.createdAt) >= startedAt - 60_000
          ) {
            setStartedAt(undefined);
          }
          if (run?.status === "completed" && startedAt === undefined) {
            if (run.conclusion === "success") {
              showSuccess(`Released ${next.latest?.tag ?? ""}`.trim());
            }
          }
        },
        () => undefined,
      );
    }, FOLLOW_EVERY);
    return () => {
      clearInterval(timer);
    };
  }, [open, following, root, startedAt]);

  const start = async () => {
    if (!bump) {
      return;
    }
    setStarting(true);
    try {
      await api.release(root, bump, notes);
      setStartedAt(Date.now());
      setNotes("");
    } catch (error) {
      showError("Couldn't start the release", error);
    } finally {
      setStarting(false);
    }
  };

  const listInGallery = async () => {
    try {
      await openLink(await api.galleryListingUrl(root));
    } catch (error) {
      showError("Couldn't open the gallery's form", error);
    }
  };

  const uncommitted =
    (changes?.staged.length ?? 0) + (changes?.unstaged.length ?? 0) > 0;
  const unpushed = (changes?.ahead ?? 0) > 0 || changes?.upstream === null;
  const onDefault =
    changes?.branch == null || changes.branch === status?.defaultBranch;
  const run = status?.run;

  return (
    <DialogRoot
      size="lg"
      open={open}
      onOpenChange={(event) => {
        setOpen(event.open);
        if (event.open) {
          setFailure(undefined);
        }
      }}
    >
      <DialogTrigger asChild>
        <BarButton icon={<LuRocket />} label="Release" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {failure !== undefined && (
            <Alert status="error" title="Couldn't ask GitHub about releases">
              {failure}
            </Alert>
          )}
          {failure === undefined && !status && (
            <HStack>
              <Spinner size="sm" />
              <Text fontSize="sm">Asking GitHub…</Text>
            </HStack>
          )}
          {status && (
            <Stack gap="4">
              <Text fontSize="sm">
                {status.latest ? (
                  <>
                    The latest release is{" "}
                    <Link
                      href={status.latest.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {status.latest.tag}
                    </Link>
                    .
                  </>
                ) : (
                  "Nothing is released yet."
                )}
              </Text>

              {!status.hasWorkflow && (
                <Alert
                  status="warning"
                  title="This repository can't release yet"
                >
                  It has no release.yml workflow. A repository Frame Studio
                  makes has one: update this one from the Updates panel.
                </Alert>
              )}
              {(uncommitted || unpushed || !onDefault) && (
                <Alert
                  status="info"
                  title="A release is made from what's on GitHub"
                >
                  {!onDefault
                    ? `GitHub releases ${status.defaultBranch}, not ${changes?.branch ?? "this branch"}. `
                    : ""}
                  {uncommitted ? "Some changes here aren't committed. " : ""}
                  {unpushed ? "Some commits here aren't pushed. " : ""}
                  Commit and push from Changes first, if they belong in it.
                </Alert>
              )}

              {run && (
                <HStack gap="2">
                  {run.status === "completed" ? (
                    <Badge
                      colorPalette={
                        run.conclusion === "success" ? "green" : "red"
                      }
                    >
                      {run.conclusion === "success"
                        ? "released"
                        : (run.conclusion ?? "ended")}
                    </Badge>
                  ) : (
                    <Badge colorPalette="blue">
                      <Spinner size="xs" /> releasing
                    </Badge>
                  )}
                  <Text fontSize="sm">The last release run</Text>
                  <Link
                    href={run.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    fontSize="sm"
                  >
                    on GitHub <LuExternalLink />
                  </Link>
                </HStack>
              )}
              {startedAt !== undefined && (
                <HStack>
                  <Spinner size="sm" />
                  <Text fontSize="sm">Starting on GitHub…</Text>
                </HStack>
              )}

              {suggested && bump && (
                <Field
                  label={`Next version: ${nextVersion(status.latest?.tag, bump)}`}
                  helperText={
                    bump === suggested.bump
                      ? "Suggested from what changed since the last release."
                      : `Suggested: ${suggested.bump}.`
                  }
                >
                  <Stack gap="2" w="full">
                    <Group attached>
                      {BUMPS.map((choice) => (
                        <Button
                          key={choice.bump}
                          size="sm"
                          variant={bump === choice.bump ? "solid" : "outline"}
                          aria-pressed={bump === choice.bump}
                          title={choice.help}
                          onClick={() => {
                            setBump(choice.bump);
                          }}
                        >
                          {choice.label}
                        </Button>
                      ))}
                    </Group>
                    <Stack
                      as="ul"
                      gap="0.5"
                      ps="4"
                      fontSize="sm"
                      color="fg.muted"
                    >
                      {suggested.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </Stack>
                  </Stack>
                </Field>
              )}
              <Field
                label="Notes"
                optionalText="Optional"
                helperText="Put at the top of the release."
              >
                <Textarea
                  size="sm"
                  autoresize
                  value={notes}
                  onChange={(event) => {
                    setNotes(event.target.value);
                  }}
                />
              </Field>
            </Stack>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={!status?.latest?.hasIndex}
            title={
              status?.latest?.hasIndex
                ? "Opens the gallery's form, filled in"
                : "Release first: the gallery reads the release's frame-index.json"
            }
            onClick={() => void listInGallery()}
          >
            List in the gallery
          </Button>
          <Button
            disabled={!status?.hasWorkflow || !bump || following}
            loading={starting}
            onClick={() => void start()}
          >
            Release{" "}
            {bump && status ? nextVersion(status.latest?.tag, bump) : ""}
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  );
}

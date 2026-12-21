import {
  Badge,
  Box,
  Button,
  Grid,
  HStack,
  Image,
  Link,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { errorText, showError, showSuccess } from "@cardanvil/studio-ui/notify";
import { useState } from "react";
import { LuCheck, LuCircle, LuCircleX, LuMinus } from "react-icons/lu";

import { api } from "#/api";
import { openLink } from "#/openLink";
import { difference } from "#/editor/lib/renderLayout";
import { type UpdatePlan, updateBranch, updateMessage } from "#/lib/updates";
import { sidecar } from "#/sidecar";

import { type LayoutRender, renderFrames } from "./renders";

type StepKey =
  | "before"
  | "branch"
  | "frameKit"
  | "scaffold"
  | "actions"
  | "reload"
  | "validate"
  | "after";
type StepState = "waiting" | "running" | "done" | "skipped" | "failed";

interface Step {
  readonly key: StepKey;
  readonly label: string;
  readonly state: StepState;
  readonly detail?: string;
}

const LABELS: Record<StepKey, string> = {
  before: "Draw each frame as it is",
  branch: "Start a branch for the update",
  frameKit: "Update frame-kit and rewrite the frames for it",
  scaffold: "Update the repository's setup",
  actions: "Update the workflows' actions",
  reload: "Load the frames again",
  validate: "Check every frame",
  after: "Draw each frame again",
};

/** A layout before and after, and how much of it changed. */
interface Comparison {
  readonly key: string;
  readonly frame: string;
  readonly layout: string;
  readonly before: string | null;
  readonly after: string | null;
  readonly changed: number;
}

const ICON: Record<StepState, React.ReactNode> = {
  waiting: <LuCircle />,
  running: <Spinner size="xs" />,
  done: <LuCheck />,
  skipped: <LuMinus />,
  failed: <LuCircleX />,
};

async function compare(
  before: readonly LayoutRender[],
  after: readonly LayoutRender[],
): Promise<Comparison[]> {
  const was = new Map(before.map((render) => [render.key, render]));
  const comparisons: Comparison[] = [];
  for (const render of after) {
    const old = was.get(render.key);
    const changed =
      old?.url != null && render.url !== null
        ? await difference(old.url, render.url).catch(() => 0)
        : old?.url === render.url
          ? 0
          : 1;
    comparisons.push({
      key: render.key,
      frame: render.frame,
      layout: render.layout,
      before: old?.url ?? null,
      after: render.url,
      changed,
    });
  }
  return comparisons;
}

export interface UpdateEverythingProps {
  readonly root: string;
  readonly plan: UpdatePlan;
  /** Whether the repository is on GitHub, so the update can go up as a pull request. */
  readonly onGitHub: boolean;
  /** The folder Card Anvil previews from, for "Preview in Card Anvil". */
  readonly previewDir: string;
  /** When the update is kept or undone. */
  readonly onFinished: () => void;
}

/**
 * Updates everything at once, so nothing is left half done: on a branch of its own, raises
 * frame-kit and rewrites the frames for it, updates the setup and the workflows, checks every
 * frame, and draws each layout before and after, side by side. Then it's kept, as a pull request,
 * or undone, leaving the repository as it was.
 */
export function UpdateEverything({
  root,
  plan,
  onGitHub,
  previewDir,
  onFinished,
}: UpdateEverythingProps) {
  const [steps, setSteps] = useState<readonly Step[]>(() =>
    (Object.keys(LABELS) as StepKey[]).map((key) => ({
      key,
      label: LABELS[key],
      state: "waiting",
    })),
  );
  const [phase, setPhase] = useState<
    "ready" | "running" | "review" | "failed" | "finishing"
  >("ready");
  const [branch, setBranch] = useState<{ name: string; from: string }>();
  const [comparisons, setComparisons] = useState<readonly Comparison[]>([]);
  const [failure, setFailure] = useState<string>();

  const mark = (key: StepKey, state: StepState, detail?: string) => {
    setSteps((now) =>
      now.map((step) =>
        step.key === key
          ? { ...step, state, ...(detail === undefined ? {} : { detail }) }
          : step,
      ),
    );
  };

  /** Runs one step, marking it; a failure stops the update and says why. */
  const step = async <T,>(
    key: StepKey,
    work: () => Promise<T>,
    detail?: (result: T) => string,
  ) => {
    mark(key, "running");
    try {
      const result = await work();
      mark(key, "done", detail?.(result));
      return result;
    } catch (error) {
      mark(key, "failed", errorText(error));
      throw error;
    }
  };

  const start = async () => {
    setPhase("running");
    setFailure(undefined);
    try {
      const before = await step(
        "before",
        renderFrames,
        (renders) => `${String(renders.length)} layouts`,
      );
      const { name, from } = await step(
        "branch",
        async () => {
          const branches = await api.gitBranches(root);
          const made = updateBranch(
            plan,
            branches.map((branch) => branch.name),
          );
          return { name: made, from: await api.gitStartBranch(root, made) };
        },
        (made) => made.name,
      );
      setBranch({ name, from });
      if (plan.frameKit === null) {
        mark("frameKit", "skipped", "Already the newest");
      } else {
        await step(
          "frameKit",
          () => sidecar.updateFrameKit(plan.frameKit ?? ""),
          (run) =>
            `${run.from ?? "?"} → ${run.to}` +
            (run.changed.length === 0
              ? ""
              : `, ${String(run.changed.length)} files rewritten`),
        );
      }
      if (plan.scaffold) {
        await step(
          "scaffold",
          () => sidecar.migrateScaffold(),
          (status) => `Now version ${String(status.version)}`,
        );
      } else {
        mark("scaffold", "skipped", "Already up to date");
      }
      if (plan.actions) {
        await step(
          "actions",
          () => sidecar.updateActions(),
          (result) => `${String(result.changed.length)} workflows`,
        );
      } else {
        mark("actions", "skipped", "Already up to date");
      }
      await step("reload", () => sidecar.openRepo(root));
      await step("validate", async () => {
        const result = await sidecar.validate();
        if (!result.ok) {
          throw new Error(
            result.output.trim() || "Some frames failed their checks.",
          );
        }
        return result;
      });
      const after = await step("after", renderFrames);
      const compared = await compare(before, after);
      setComparisons(compared);
      setPhase("review");
    } catch (error) {
      setFailure(errorText(error));
      setPhase("failed");
    }
  };

  const keep = async () => {
    if (!branch) {
      return;
    }
    setPhase("finishing");
    const message = updateMessage(plan);
    try {
      await api.gitStage(root, ["."]);
      await api.gitCommit(root, message);
      if (onGitHub) {
        await api.gitPush(root);
        const url = await api.openPull(
          root,
          branch.name,
          message,
          "Made by Frame Studio's Update everything. Every frame passed its checks.",
        );
        showSuccess("The update is a pull request", { description: url });
        await openLink(url);
      } else {
        showSuccess("The update is committed", {
          description: `On the branch ${branch.name}.`,
        });
      }
      onFinished();
    } catch (error) {
      showError("Couldn't keep the update", error);
      setPhase("review");
    }
  };

  const undo = async () => {
    if (!branch) {
      onFinished();
      return;
    }
    setPhase("finishing");
    try {
      await api.gitAbandonBranch(root, branch.name, branch.from);
      await sidecar.reinstall();
      showSuccess("The update is undone", {
        description: `Back on ${branch.from}, as it was.`,
      });
      onFinished();
    } catch (error) {
      showError("Couldn't undo the update", error);
      setPhase("failed");
    }
  };

  const changed = comparisons.filter(
    (comparison) => comparison.changed > 0.001,
  );

  return (
    <Stack gap="4">
      <Stack gap="1" as="ol">
        {steps.map((entry) => (
          <HStack as="li" key={entry.key} gap="2" align="start">
            <Box
              pt="0.5"
              color={
                entry.state === "failed"
                  ? "fg.error"
                  : entry.state === "done"
                    ? "fg.success"
                    : "fg.muted"
              }
              aria-label={entry.state}
            >
              {ICON[entry.state]}
            </Box>
            <Stack gap="0" minW="0">
              <Text
                fontSize="sm"
                color={entry.state === "skipped" ? "fg.muted" : undefined}
              >
                {entry.label}
              </Text>
              {entry.detail !== undefined && entry.state !== "failed" && (
                <Text fontSize="xs" color="fg.muted">
                  {entry.detail}
                </Text>
              )}
            </Stack>
          </HStack>
        ))}
      </Stack>

      {phase === "failed" && (
        <Alert status="error" title="The update stopped">
          <Text whiteSpace="pre-wrap" fontSize="sm">
            {failure}
          </Text>
          <Text fontSize="sm" mt="2">
            Undo it to put the repository back as it was.
          </Text>
        </Alert>
      )}

      {phase === "review" && (
        <Stack gap="3">
          <Text fontSize="sm">
            Every frame passed its checks.{" "}
            {changed.length === 0
              ? "No layout looks any different."
              : `${String(changed.length)} of ${String(comparisons.length)} layouts look different: check them below.`}
          </Text>
          <Grid templateColumns="1fr 1fr" gap="2">
            {(changed.length === 0 ? comparisons : changed).map(
              (comparison) => (
                <Stack key={comparison.key} gap="1" gridColumn="span 2">
                  <HStack>
                    <Text fontSize="sm" fontWeight="medium">
                      {comparison.frame} · {comparison.layout}
                    </Text>
                    {comparison.changed > 0.001 && (
                      <Badge colorPalette="orange" size="sm">
                        {Math.max(1, Math.round(comparison.changed * 100))}%
                        changed
                      </Badge>
                    )}
                  </HStack>
                  <Grid templateColumns="1fr 1fr" gap="2">
                    {[
                      ["Before", comparison.before],
                      ["After", comparison.after],
                    ].map(([label, url]) => (
                      <Stack key={label} gap="0.5">
                        <Text fontSize="xs" color="fg.muted">
                          {label}
                        </Text>
                        {url ? (
                          <Image
                            src={url}
                            alt={`${comparison.frame} ${comparison.layout}, ${String(label).toLowerCase()}`}
                            rounded="l1"
                          />
                        ) : (
                          <Text fontSize="xs" color="fg.muted">
                            No art
                          </Text>
                        )}
                      </Stack>
                    ))}
                  </Grid>
                </Stack>
              ),
            )}
          </Grid>
          <Text fontSize="sm">
            Card Anvil shows the updated frames too:{" "}
            <Link
              as="button"
              onClick={() => {
                void api.linkInCardAnvil(previewDir).catch((error: unknown) => {
                  showError("Couldn't open Card Anvil", error);
                });
              }}
            >
              preview them there
            </Link>
            .
          </Text>
        </Stack>
      )}

      {/* Kept in sight at the drawer's foot: the review above it can run long. It spans the
          drawer body's padding, so nothing shows past it at the sides or below. */}
      {phase !== "running" && (
        <HStack
          justify="end"
          gap="2"
          position="sticky"
          bottom="0"
          mx="-6"
          px="6"
          py="3"
          mb="-2"
          bg="bg.panel"
          borderTopWidth="1px"
          zIndex="1"
        >
          {phase === "ready" && (
            <Button size="sm" onClick={() => void start()}>
              Start the update
            </Button>
          )}
          {(phase === "review" ||
            phase === "failed" ||
            phase === "finishing") && (
            <Button
              size="sm"
              variant="outline"
              disabled={phase === "finishing"}
              onClick={() => void undo()}
            >
              Undo
            </Button>
          )}
          {(phase === "review" || phase === "finishing") && (
            <Button
              size="sm"
              loading={phase === "finishing"}
              onClick={() => void keep()}
            >
              {onGitHub ? "Keep it: open a pull request" : "Keep it: commit"}
            </Button>
          )}
        </HStack>
      )}
    </Stack>
  );
}

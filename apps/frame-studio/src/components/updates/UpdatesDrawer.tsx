import {
  Badge,
  Button,
  HStack,
  Link,
  Separator,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { errorText } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import { LuCircleArrowUp, LuExternalLink } from "react-icons/lu";

import { BarButton } from "#/components/BarButton";
import { api } from "#/api";
import { openLink } from "#/openLink";
import type { PullRequest } from "#/bindings/PullRequest";
import {
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "#/components/ui/drawer";
import { planOf, updateCount } from "#/lib/updates";
import { sidecar } from "#/sidecar";
import type { UpdatesStatus } from "#/sidecarProtocol";

import { UpdateEverything } from "./UpdateEverything";

/** How often the panel looks again while the repository is open. */
const CHECK_EVERY = 30 * 60 * 1000;

export interface UpdatesDrawerProps {
  readonly root: string;
  /** The folder Card Anvil previews from. */
  readonly previewDir: string;
}

function Row({
  title,
  children,
  current,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
  readonly current: boolean;
}) {
  return (
    <Stack gap="1">
      <HStack>
        <Text fontSize="sm" fontWeight="semibold" flex="1">
          {title}
        </Text>
        <Badge size="sm" colorPalette={current ? "green" : "orange"}>
          {current ? "up to date" : "update"}
        </Badge>
      </HStack>
      <Stack gap="0.5" fontSize="sm" color="fg.muted">
        {children}
      </Stack>
    </Stack>
  );
}

/**
 * What the open repository could update, checked when it opens and every half hour: its
 * frame-kit, its setup, the actions its workflows pin, and Dependabot's pull requests. "Update
 * everything" does all but the pull requests in one go, and shows what changed before keeping it.
 */
export function UpdatesDrawer({ root, previewDir }: UpdatesDrawerProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<UpdatesStatus>();
  const [pulls, setPulls] = useState<readonly PullRequest[]>([]);
  const [onGitHub, setOnGitHub] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [updating, setUpdating] = useState(false);
  const [checked, setChecked] = useState(0);

  useEffect(() => {
    let live = true;
    const check = () => {
      sidecar.updates().then(
        (next) => {
          if (live) {
            setStatus(next);
            setFailure(undefined);
          }
        },
        (error: unknown) => {
          if (live) {
            setFailure(errorText(error));
          }
        },
      );
      api.gitRemote(root).then(
        (remote) => {
          if (!live) {
            return;
          }
          setOnGitHub(remote !== null);
          if (remote !== null) {
            // Signed out, or offline: no pull requests to list, which isn't worth an error.
            api.dependabotPulls(root).then(
              (found) => {
                if (live) {
                  setPulls(found);
                }
              },
              () => undefined,
            );
          }
        },
        () => undefined,
      );
    };
    check();
    const timer = setInterval(check, CHECK_EVERY);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [root, checked]);

  const plan = status ? planOf(status) : undefined;
  const count = plan ? updateCount(plan, pulls.length) : 0;
  const frameKit = status?.frameKit;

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
          icon={<LuCircleArrowUp />}
          label="Updates"
          badge={
            count > 0 && (
              <Badge size="sm" colorPalette="orange" variant="solid">
                {count}
              </Badge>
            )
          }
        />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>
            {updating ? "Update everything" : "Updates"}
          </DrawerTitle>
        </DrawerHeader>
        <DrawerBody>
          {failure !== undefined && (
            <Alert status="error" title="Couldn't check for updates">
              {failure}
            </Alert>
          )}
          {updating && plan ? (
            <UpdateEverything
              root={root}
              plan={plan}
              onGitHub={onGitHub}
              previewDir={previewDir}
              onFinished={() => {
                setUpdating(false);
                setChecked((now) => now + 1);
              }}
            />
          ) : (
            status &&
            frameKit &&
            plan && (
              <Stack gap="4">
                {frameKit.support === "app-behind" && (
                  <Alert
                    status="warning"
                    title="This repository needs a newer Frame Studio"
                  >
                    Its frame-kit, {frameKit.installed}, is newer than this app
                    edits. Update Frame Studio from the button at the top.
                  </Alert>
                )}
                {frameKit.support === "repo-behind" && (
                  <Alert
                    status="warning"
                    title="This repository's frame-kit is old"
                  >
                    Frame Studio edits a newer one than {frameKit.installed}:
                    update everything below.
                  </Alert>
                )}
                <Row title="frame-kit" current={plan.frameKit === null}>
                  <Text>
                    {frameKit.installed ?? "Not installed"}
                    {plan.frameKit === null ? "" : ` → ${plan.frameKit}`}
                    {frameKit.latest === null
                      ? " (npm couldn't be reached)"
                      : ""}
                  </Text>
                  {plan.frameKit !== null && frameKit.notesUrl !== null && (
                    <Link
                      as="button"
                      onClick={() => {
                        void openLink(frameKit.notesUrl ?? "");
                      }}
                    >
                      What changed <LuExternalLink />
                    </Link>
                  )}
                  {!frameKit.latestSupported && frameKit.latest !== null && (
                    <Text>
                      frame-kit {frameKit.latest} is out: it needs a newer Frame
                      Studio first.
                    </Text>
                  )}
                </Row>
                <Row title="Repository setup" current={!plan.scaffold}>
                  {!status.scaffold.managed ? (
                    <Text>
                      Not made by Frame Studio, so it isn&apos;t updated.
                    </Text>
                  ) : status.scaffold.pending.length === 0 ? (
                    <Text>Version {status.scaffold.version}</Text>
                  ) : (
                    status.scaffold.pending.map((pending) => (
                      <Text key={pending.to}>{pending.summary}</Text>
                    ))
                  )}
                </Row>
                <Row title="Workflow actions" current={!plan.actions}>
                  {status.actions.length === 0 ? (
                    <Text>Pinned as Frame Studio pins them.</Text>
                  ) : (
                    status.actions.map((pin) => (
                      <Text key={`${pin.file}:${pin.action}`}>
                        {pin.action} {pin.from} → {pin.to}
                      </Text>
                    ))
                  )}
                </Row>
                <Button
                  disabled={
                    plan.frameKit === null && !plan.scaffold && !plan.actions
                  }
                  onClick={() => {
                    setUpdating(true);
                  }}
                >
                  Update everything
                </Button>

                {onGitHub && (
                  <>
                    <Separator />
                    <Row
                      title="Dependabot's pull requests"
                      current={pulls.length === 0}
                    >
                      {pulls.length === 0 ? (
                        <Text>None open.</Text>
                      ) : (
                        pulls.map((pull) => (
                          <Link
                            key={pull.number}
                            as="button"
                            textAlign="start"
                            onClick={() => {
                              void openLink(pull.htmlUrl);
                            }}
                          >
                            #{pull.number} {pull.title} <LuExternalLink />
                          </Link>
                        ))
                      )}
                    </Row>
                  </>
                )}
              </Stack>
            )
          )}
        </DrawerBody>
        <DrawerCloseTrigger />
      </DrawerContent>
    </DrawerRoot>
  );
}

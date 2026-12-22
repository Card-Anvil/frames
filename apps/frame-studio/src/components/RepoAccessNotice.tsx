import { Button } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { showSuccess } from "@cardanvil/studio-ui/notify";
import { useEffect, useRef, useState } from "react";
import { LuFolderGit2, LuRefreshCw } from "react-icons/lu";

import { api } from "#/api";
import { useCheckWhile } from "#/hooks/useCheckWhile";
import { useOnFocus } from "#/hooks/useOnFocus";
import { openLink, returnFromBrowser } from "#/openLink";
import type { RepoAccess } from "#/bindings/RepoAccess";

/**
 * Says when the open repository is on GitHub but wasn't given to Frame Studio, which then can't
 * push to it, release it or open its pull requests, and links to where to give it. Says nothing
 * otherwise: signed out, not on GitHub, given, or unknown. Asks again when the window comes back
 * to the front, and every few seconds once the user was sent to give it, so it goes away by
 * itself, bringing the window back with it.
 */
export function RepoAccessNotice({ root }: { readonly root: string }) {
  const [access, setAccess] = useState<RepoAccess>();
  const [checking, setChecking] = useState(false);
  /** The repository the user was sent to GitHub to give, if they were: none once another opens. */
  const [waitingFor, setWaitingFor] = useState<string>();
  const waiting = waitingFor === root;
  const asked = useRef(0);

  // Only the newest answer counts, so a slow one, or one for the repository open before, can't
  // replace it. Not knowing is no reason to interrupt: the notice only ever offers.
  const ask = async (dir: string) => {
    const asking = ++asked.current;
    const next = await api.githubRepoAccess(dir).catch(() => undefined);
    if (asking !== asked.current || next === undefined) {
      return;
    }
    setAccess(next);
    if (waitingFor === dir && next.granted) {
      setWaitingFor(undefined);
      returnFromBrowser();
      showSuccess(`Frame Studio can reach ${next.repo ?? "it"} now`);
    }
  };

  const check = async () => {
    setChecking(true);
    try {
      await ask(root);
    } finally {
      setChecking(false);
    }
  };

  const giveAccess = async (installUrl: string) => {
    await openLink(installUrl);
    setWaitingFor(root);
  };

  // Nothing to wait for on opening a repository, so this asks without `ask`.
  useEffect(() => {
    const asking = ++asked.current;
    api.githubRepoAccess(root).then(
      (next) => {
        if (asking === asked.current) {
          setAccess(next);
        }
      },
      () => undefined,
    );
  }, [root]);
  useOnFocus(() => {
    void ask(root);
  });
  useCheckWhile(
    waiting,
    () => ask(root),
    () => {
      setWaitingFor(undefined);
    },
  );

  if (
    access === undefined ||
    access.repo === null ||
    !access.signedIn ||
    access.granted
  ) {
    return null;
  }

  return (
    <Alert
      status="warning"
      borderRadius="0"
      title={`Frame Studio can't reach ${access.repo} on GitHub`}
      endElement={
        <>
          <Button size="sm" onClick={() => void giveAccess(access.installUrl)}>
            <LuFolderGit2 />
            Give it access
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={checking}
            onClick={() => void check()}
          >
            <LuRefreshCw />
            Check again
          </Button>
        </>
      }
    >
      {waiting
        ? "Choose it on GitHub: this goes away, and the window comes back, once you have."
        : "Choose it on GitHub to push, release and open pull requests from here."}
    </Alert>
  );
}

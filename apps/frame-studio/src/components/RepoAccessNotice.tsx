import { Button } from "@chakra-ui/react";
import { Alert } from "@cardanvil/studio-ui/alert";
import { useEffect, useState } from "react";
import { LuFolderGit2, LuRefreshCw } from "react-icons/lu";

import { api } from "#/api";
import type { RepoAccess } from "#/bindings/RepoAccess";

/**
 * Says when the open repository is on GitHub but wasn't given to Frame Studio, which then can't
 * push to it, release it or open its pull requests, and links to where to give it. Says nothing
 * otherwise: signed out, not on GitHub, given, or unknown.
 */
export function RepoAccessNotice({ root }: { readonly root: string }) {
  const [access, setAccess] = useState<RepoAccess>();
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    try {
      setAccess(await api.githubRepoAccess(root));
    } catch {
      // Not knowing is no reason to interrupt: the notice only ever offers.
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    let live = true;
    api.githubRepoAccess(root).then(
      (next) => {
        if (live) {
          setAccess(next);
        }
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [root]);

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
          <Button
            size="sm"
            onClick={() => void api.openInBrowser(access.installUrl)}
          >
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
      Choose it on GitHub to push, release and open pull requests from here.
    </Alert>
  );
}

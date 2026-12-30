import { Button, Code, HStack, Spinner, Stack, Text } from "@chakra-ui/react";
import { Avatar } from "@cardanvil/studio-ui/avatar";
import { Card } from "@cardanvil/studio-ui/card";
import { showError } from "@cardanvil/studio-ui/notify";
import { useEffect, useState } from "react";
import {
  LuExternalLink,
  LuFolderGit2,
  LuGithub,
  LuLogOut,
} from "react-icons/lu";

import { api } from "#/api";
import { GitHubRepos } from "#/components/setup/GitHubRepos";
import { openLink, returnFromBrowser } from "#/openLink";
import type { GitHubStatus } from "#/bindings/GitHubStatus";
import type { NewGitHubRepo } from "#/bindings/NewGitHubRepo";
import type { SignInCode } from "#/bindings/SignInCode";

/** Where to choose Frame Studio's repositories when the status couldn't be read. */
const INSTALLATIONS = "https://github.com/settings/installations";

/**
 * The repository GitHub's form is filled in with when the user has none: public, since Card
 * Anvil's gallery reads a frames repository's releases.
 */
const NEW_REPO: NewGitHubRepo = {
  name: "frames",
  description: "",
  private: false,
};

/**
 * Signs in to GitHub with a code entered on github.com (the device flow). The token stays in
 * Rust and the system's keychain; this only shows who is signed in. Frame Studio is a GitHub App:
 * it reaches only the repositories the user picks on its install page, which this links to.
 * Either trip to the browser ends with the window brought back to the front, once GitHub says
 * it's done.
 */
export function GitHubStep() {
  const [status, setStatus] = useState<GitHubStatus>();
  const [code, setCode] = useState<SignInCode>();
  const [starting, setStarting] = useState(false);
  /** Whether the code is on the clipboard, to paste on GitHub. */
  const [copied, setCopied] = useState(false);
  /** Whether the user was sent to GitHub to choose repositories, and the list watches for them. */
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    let live = true;
    api.githubStatus().then(
      (next) => {
        if (live) {
          setStatus(next);
        }
      },
      (error: unknown) => {
        if (live) {
          setStatus({
            available: true,
            account: null,
            installUrl: INSTALLATIONS,
          });
        }
        showError("Couldn't check your GitHub sign-in", error);
      },
    );
    return () => {
      live = false;
    };
  }, []);

  // Copies the code, then opens GitHub's page for it, in that order: the window loses the focus
  // to the browser, and the clipboard is the window's only while it has it.
  const openGitHub = async (signInCode: SignInCode) => {
    setCopied(
      await api.copyText(signInCode.userCode).then(
        () => true,
        () => false,
      ),
    );
    await openLink(signInCode.verificationUri);
  };

  // One press: the code is fetched, copied and GitHub opened, and once it's approved the window
  // comes back to the front.
  const signIn = async () => {
    setStarting(true);
    let next: SignInCode;
    try {
      next = await api.githubSignInStart();
    } catch (error) {
      showError("Couldn't start signing in", error);
      return;
    } finally {
      setStarting(false);
    }
    setCode(next);
    await openGitHub(next);
    try {
      const account = await api.githubSignInFinish();
      setStatus((current) => ({
        available: true,
        account,
        installUrl: current?.installUrl ?? INSTALLATIONS,
      }));
      returnFromBrowser();
    } catch (error) {
      showError("Not signed in", error);
    } finally {
      setCode(undefined);
      setCopied(false);
    }
  };

  const chooseRepositories = async (installUrl: string) => {
    await openLink(installUrl);
    setChoosing(true);
  };

  // A new account has no repository to choose. Frame Studio can't make one, so the user makes it
  // on GitHub's page, filled in; the list then watches, as it does while they choose, since an
  // app given every repository reaches the new one at once.
  const createRepository = async () => {
    let url: string;
    try {
      url = await api.githubNewRepoUrl(NEW_REPO);
    } catch (error) {
      showError("Couldn't open GitHub's page for a new repository", error);
      return;
    }
    await openLink(url);
    setChoosing(true);
  };

  const signOut = async () => {
    try {
      await api.githubSignOut();
      setChoosing(false);
      setStatus((current) => current && { ...current, account: null });
    } catch (error) {
      showError("Couldn't sign out", error);
    }
  };

  const account = status?.account ?? null;
  return (
    <Card
      icon={<LuGithub />}
      title="GitHub"
      description="Where your frames are kept, released, and listed in Card Anvil's gallery."
      footer={
        status?.available !== true ? null : account ? (
          <HStack>
            <Button
              size="sm"
              onClick={() => void chooseRepositories(status.installUrl)}
            >
              <LuFolderGit2 />
              Choose repositories
            </Button>
            <Button size="sm" variant="outline" onClick={() => void signOut()}>
              <LuLogOut />
              Sign out
            </Button>
          </HStack>
        ) : code ? (
          <HStack>
            <Button size="sm" onClick={() => void openGitHub(code)}>
              <LuExternalLink />
              {copied ? "Open GitHub again" : "Copy the code and open GitHub"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void api.githubSignInCancel()}
            >
              Cancel
            </Button>
          </HStack>
        ) : (
          <Button size="sm" loading={starting} onClick={() => void signIn()}>
            <LuGithub />
            Sign in with GitHub
          </Button>
        )
      }
    >
      {status === undefined ? (
        <HStack>
          <Spinner size="sm" />
          <Text>Checking…</Text>
        </HStack>
      ) : !status.available ? (
        <Text color="fg.muted">
          This build of Frame Studio can't sign in to GitHub. Builds from a
          release can.
        </Text>
      ) : account ? (
        <Stack gap="2">
          <HStack>
            <Avatar
              size="sm"
              name={account.name ?? account.login}
              src={account.avatarUrl}
            />
            <Text>
              Signed in as <b>{account.login}</b>.
            </Text>
          </HStack>
          <Text fontSize="sm" color="fg.muted">
            Frame Studio reaches only the repositories you choose for it on
            GitHub.
          </Text>
          <GitHubRepos
            watching={choosing}
            onWatchEnd={() => {
              setChoosing(false);
            }}
            onCreate={() => void createRepository()}
          />
        </Stack>
      ) : code ? (
        <Stack gap="2">
          <Text>
            {copied ? "Your code is copied: paste it" : "Enter this code"} at{" "}
            <b>{code.verificationUri}</b>, then approve Frame Studio. This
            window comes back once you have.
          </Text>
          <Code
            aria-label="Your code"
            fontSize="2xl"
            letterSpacing="widest"
            alignSelf="start"
            px="3"
            py="1"
          >
            {code.userCode}
          </Code>
          <HStack color="fg.muted">
            <Spinner size="xs" />
            <Text fontSize="sm">Waiting for GitHub…</Text>
          </HStack>
        </Stack>
      ) : (
        <Text>
          Sign in, so Frame Studio can send your changes and release them. It
          only reaches the repositories you choose for it.
        </Text>
      )}
    </Card>
  );
}

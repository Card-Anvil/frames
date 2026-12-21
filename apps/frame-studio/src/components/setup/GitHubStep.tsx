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
import { openLink } from "#/openLink";
import type { GitHubStatus } from "#/bindings/GitHubStatus";
import type { SignInCode } from "#/bindings/SignInCode";

/** Where to choose Frame Studio's repositories when the status couldn't be read. */
const INSTALLATIONS = "https://github.com/settings/installations";

/**
 * Signs in to GitHub with a code entered on github.com (the device flow). The token stays in
 * Rust and the system's keychain; this only shows who is signed in. Frame Studio is a GitHub App:
 * it reaches only the repositories the user picks on its install page, which this links to.
 */
export function GitHubStep() {
  const [status, setStatus] = useState<GitHubStatus>();
  const [code, setCode] = useState<SignInCode>();
  const [starting, setStarting] = useState(false);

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
    try {
      const account = await api.githubSignInFinish();
      setStatus((current) => ({
        available: true,
        account,
        installUrl: current?.installUrl ?? INSTALLATIONS,
      }));
    } catch (error) {
      showError("Not signed in", error);
    } finally {
      setCode(undefined);
    }
  };

  const openGitHub = async (signInCode: SignInCode) => {
    await api.copyText(signInCode.userCode).catch(() => undefined);
    await openLink(signInCode.verificationUri);
  };

  const signOut = async () => {
    try {
      await api.githubSignOut();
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
            <Button size="sm" onClick={() => void openLink(status.installUrl)}>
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
              Copy the code and open GitHub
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
            GitHub. Choose your frames repository there, or come back to it once
            you&apos;ve made one.
          </Text>
        </Stack>
      ) : code ? (
        <Stack gap="2">
          <Text>
            Enter this code at <b>{code.verificationUri}</b>, then approve Frame
            Studio:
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

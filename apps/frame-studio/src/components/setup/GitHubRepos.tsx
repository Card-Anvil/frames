import {
  Button,
  HStack,
  IconButton,
  Link,
  List,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LuGlobe, LuLock, LuRefreshCw } from "react-icons/lu";

import { api } from "#/api";
import type { AccessibleRepo } from "#/bindings/AccessibleRepo";
import { useOnFocus } from "#/hooks/useOnFocus";
import { openLink } from "#/openLink";

type Reach =
  | { readonly state: "checking" }
  | { readonly state: "known"; readonly repos: readonly AccessibleRepo[] }
  | { readonly state: "failed"; readonly error: string };

/**
 * The repositories Frame Studio can reach: those the signed-in user gave it when they installed
 * it on GitHub. Asked again when the window comes back to the front, since that's where the user
 * changes them, and on request.
 */
export function GitHubRepos() {
  const [reach, setReach] = useState<Reach>({ state: "checking" });
  const [refreshing, setRefreshing] = useState(false);
  const asked = useRef(0);

  // Asks GitHub; only the newest answer counts, so a slow one can't replace a newer one.
  const ask = useCallback(() => {
    const asking = ++asked.current;
    const take = (next: Reach) => {
      if (asking === asked.current) {
        setReach(next);
        setRefreshing(false);
      }
    };
    api.githubRepositories().then(
      (repos) => {
        take({ state: "known", repos });
      },
      (error: unknown) => {
        take({ state: "failed", error: String(error) });
      },
    );
  }, []);
  const check = () => {
    setRefreshing(true);
    ask();
  };

  useEffect(ask, [ask]);
  useOnFocus(check);

  if (reach.state === "checking") {
    return (
      <HStack color="fg.muted">
        <Spinner size="xs" />
        <Text fontSize="sm">
          Asking GitHub which repositories it can reach…
        </Text>
      </HStack>
    );
  }

  const refresh = (
    <IconButton
      size="2xs"
      variant="ghost"
      aria-label="Check again"
      loading={refreshing}
      onClick={check}
    >
      <LuRefreshCw />
    </IconButton>
  );

  if (reach.state === "failed") {
    return (
      <HStack align="start" gap="1">
        <Text fontSize="sm" color="fg.error">
          Couldn&apos;t ask GitHub which repositories Frame Studio can reach:{" "}
          {reach.error}
        </Text>
        {refresh}
      </HStack>
    );
  }

  const { repos } = reach;
  return (
    <Stack gap="1">
      <HStack gap="1">
        <Text fontSize="sm" fontWeight="medium">
          {repos.length === 0
            ? "Frame Studio can't reach any repositories yet"
            : `Frame Studio can reach ${String(repos.length)} ${repos.length === 1 ? "repository" : "repositories"}`}
        </Text>
        {refresh}
      </HStack>
      {repos.length === 0 ? (
        <Text fontSize="sm" color="fg.muted">
          Choose your frames repository on GitHub, or come back to it once
          you&apos;ve made one.
        </Text>
      ) : (
        <List.Root
          variant="plain"
          gap="0.5"
          fontSize="sm"
          aria-label="Repositories Frame Studio can reach"
          maxH="10rem"
          overflowY="auto"
        >
          {repos.map((repo) => (
            <List.Item key={`${repo.owner}/${repo.name}`} alignItems="center">
              <List.Indicator asChild color="fg.muted" aria-hidden>
                {repo.private ? <LuLock /> : <LuGlobe />}
              </List.Indicator>
              <Link asChild variant="underline" minW="0">
                <Button
                  variant="plain"
                  size="xs"
                  h="auto"
                  p="0"
                  fontFamily="mono"
                  onClick={() => void openLink(repo.htmlUrl)}
                >
                  <Text as="span" truncate>
                    {repo.owner}/{repo.name}
                  </Text>
                  {repo.private && (
                    <Text as="span" srOnly>
                      , private
                    </Text>
                  )}
                </Button>
              </Link>
            </List.Item>
          ))}
        </List.Root>
      )}
    </Stack>
  );
}

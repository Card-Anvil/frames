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
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { LuGlobe, LuLock, LuRefreshCw } from "react-icons/lu";

import { api } from "#/api";
import type { AccessibleRepo } from "#/bindings/AccessibleRepo";
import { useCheckWhile } from "#/hooks/useCheckWhile";
import { useOnFocus } from "#/hooks/useOnFocus";
import { sameRepos } from "#/lib/repos";
import { openLink, returnFromBrowser } from "#/openLink";

type Reach =
  | { readonly state: "checking" }
  | { readonly state: "known"; readonly repos: readonly AccessibleRepo[] }
  | { readonly state: "failed"; readonly error: string };

export interface GitHubReposProps {
  /**
   * Whether the user was sent to GitHub to choose repositories: the list is then asked for every
   * few seconds, and the window brought to the front once it changes.
   */
  readonly watching?: boolean;
  /** Once the list changed while `watching`, or watching gave up waiting for it. */
  readonly onWatchEnd?: () => void;
  /**
   * Sends the user to GitHub to make a repository, offered while it can reach none: a new GitHub
   * account has none to choose.
   */
  readonly onCreate?: () => void;
}

/**
 * The repositories Frame Studio can reach: those the signed-in user gave it when they installed
 * it on GitHub. Asked again when the window comes back to the front, since that's where the user
 * changes them, while they're there choosing, and on request.
 */
export function GitHubRepos({
  watching = false,
  onWatchEnd,
  onCreate,
}: GitHubReposProps) {
  const [reach, setReach] = useState<Reach>({ state: "checking" });
  const [refreshing, setRefreshing] = useState(false);
  const asked = useRef(0);
  /** The list GitHub gave last, to tell a change while watching. */
  const last = useRef<readonly AccessibleRepo[]>(undefined);

  const noticeChange = useEffectEvent((repos: readonly AccessibleRepo[]) => {
    const before = last.current;
    last.current = repos;
    if (watching && before !== undefined && !sameRepos(before, repos)) {
      returnFromBrowser();
      onWatchEnd?.();
    }
  });

  // Asks GitHub; only the newest answer counts, so a slow one can't replace a newer one.
  const ask = useCallback(async () => {
    const asking = ++asked.current;
    const take = (next: Reach) => {
      if (asking === asked.current) {
        setReach(next);
        setRefreshing(false);
      }
    };
    await api.githubRepositories().then(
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
    void ask();
  };

  useEffect(() => {
    void ask();
  }, [ask]);
  useEffect(() => {
    if (reach.state === "known") {
      noticeChange(reach.repos);
    }
  }, [reach]);
  useOnFocus(check);
  useCheckWhile(watching, ask, onWatchEnd);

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
        onCreate ? (
          <Text fontSize="sm" color="fg.muted">
            Choose your frames repository on GitHub. No repositories?{" "}
            <Link asChild variant="underline">
              <Button
                variant="plain"
                size="xs"
                h="auto"
                p="0"
                fontSize="inherit"
                verticalAlign="baseline"
                onClick={onCreate}
              >
                Create one
              </Button>
            </Link>
            , then choose it.
          </Text>
        ) : (
          <Text fontSize="sm" color="fg.muted">
            Choose your frames repository on GitHub, or come back to it once
            you&apos;ve made one.
          </Text>
        )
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
      {watching && (
        <HStack as="output" color="fg.muted">
          <Spinner size="xs" />
          <Text fontSize="sm">
            Waiting for what you choose on GitHub: this window comes back once
            you have.
          </Text>
        </HStack>
      )}
    </Stack>
  );
}

import type { AccessibleRepo } from "#/bindings/AccessibleRepo";

/** `owner/name` without case, as GitHub compares repository names. */
export const repoKey = (repo: Pick<AccessibleRepo, "owner" | "name">) =>
  `${repo.owner}/${repo.name}`.toLowerCase();

/** Whether `a` and `b` hold the same repositories, in any order. */
export function sameRepos(
  a: readonly AccessibleRepo[],
  b: readonly AccessibleRepo[],
): boolean {
  const keys = new Set(a.map(repoKey));
  return a.length === b.length && b.every((repo) => keys.has(repoKey(repo)));
}

/** The repositories in `after` that weren't in `before`: those just given to Frame Studio. */
export function addedRepos(
  before: readonly AccessibleRepo[],
  after: readonly AccessibleRepo[],
): AccessibleRepo[] {
  const known = new Set(before.map(repoKey));
  return after.filter((repo) => !known.has(repoKey(repo)));
}

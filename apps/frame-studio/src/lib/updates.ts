import type { UpdatesStatus } from "#/sidecarProtocol";

/** What an update would do, from the Updates panel's status. */
export interface UpdatePlan {
  /** The frame-kit to move to, when a newer one this app edits is out. */
  readonly frameKit: string | null;
  /** Whether the repository's setup is behind the app's template. */
  readonly scaffold: boolean;
  /** Whether a workflow pins an action older than the template's. */
  readonly actions: boolean;
}

/** Whether `a` is a newer `x.y.z` than `b`. */
export function isNewer(a: string, b: string): boolean {
  const parse = (version: string) =>
    version.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const [a1 = 0, a2 = 0, a3 = 0] = parse(a);
  const [b1 = 0, b2 = 0, b3 = 0] = parse(b);
  return a1 - b1 > 0 || (a1 === b1 && (a2 - b2 > 0 || (a2 === b2 && a3 > b3)));
}

export function planOf(status: UpdatesStatus): UpdatePlan {
  const { installed, latest, latestSupported } = status.frameKit;
  return {
    frameKit:
      installed !== null &&
      latest !== null &&
      latestSupported &&
      isNewer(latest, installed)
        ? latest
        : null,
    scaffold: status.scaffold.managed && status.scaffold.pending.length > 0,
    actions: status.actions.length > 0,
  };
}

/** How many updates there are, for the panel's button: each pull request counts as one. */
export function updateCount(plan: UpdatePlan, pulls: number): number {
  return (
    (plan.frameKit === null ? 0 : 1) +
    (plan.scaffold ? 1 : 0) +
    (plan.actions ? 1 : 0) +
    pulls
  );
}

/** The commit message and pull request title for an update. */
export function updateMessage(plan: UpdatePlan): string {
  const parts = [
    plan.frameKit === null ? null : `frame-kit to ${plan.frameKit}`,
    plan.scaffold ? "the repository's setup" : null,
    plan.actions ? "the workflows' actions" : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) {
    return "Update the repository";
  }
  const last = parts.pop() ?? "";
  return `Update ${parts.length === 0 ? last : `${parts.join(", ")} and ${last}`}`;
}

/**
 * The branch an update is made on, named for what it updates, and numbered past any of `taken`
 * (the branches here and on GitHub), so a second update never lands on the first's branch.
 */
export function updateBranch(
  plan: UpdatePlan,
  taken: Iterable<string>,
): string {
  const parts = [
    plan.frameKit === null ? null : `frame-kit-${plan.frameKit}`,
    plan.scaffold ? "setup" : null,
    plan.actions ? "actions" : null,
  ].filter((part): part is string => part !== null);
  const base = `update/${parts.length === 0 ? "repository" : parts.join("-")}`;
  const names = new Set(taken);
  let name = base;
  for (let count = 2; names.has(name); count += 1) {
    name = `${base}-${String(count)}`;
  }
  return name;
}

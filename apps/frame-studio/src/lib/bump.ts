import type { Bump } from "#/bindings/Bump";
import type { ReleasedFrame } from "#/bindings/ReleasedFrame";

/** A frame as it is now, as far as a release is concerned. */
export interface CurrentFrame {
  readonly id: string;
  readonly name: string;
  readonly layouts: readonly string[];
  /** The other frames in its bundle, if it has any. */
  readonly variants?: readonly CurrentVariant[] | undefined;
  readonly private: boolean;
}

export interface CurrentVariant {
  readonly key: string;
  readonly name: string;
  readonly layouts: readonly string[];
}

export interface SuggestedBump {
  readonly bump: Bump;
  /** Why, a sentence each, the reasons for the bump first. */
  readonly reasons: readonly string[];
}

/** What a card stores to be on one of a frame's variants. */
const variantId = (frameId: string, key: string) => `${frameId}/${key}`;

const RANK: Record<Bump, number> = { patch: 0, minor: 1, major: 2 };

/**
 * How much the next release should raise the version, from what changed since `previous` (the
 * latest release's `frame-index.json`, or null before the first): a frame or layout gone is
 * major, since cards made with it stop finding it; a new frame or layout is minor; anything
 * else is a patch. A frame's variants count as the frames they are listed as.
 */
export function suggestBump(
  previous: readonly ReleasedFrame[] | null,
  current: readonly CurrentFrame[],
): SuggestedBump {
  const released = current.filter((frame) => !frame.private);
  if (previous === null) {
    return {
      bump: "minor",
      reasons: [
        released.length === 1
          ? "This is the first release, with 1 frame."
          : `This is the first release, with ${String(released.length)} frames.`,
      ],
    };
  }
  const found: { bump: Bump; reason: string }[] = [];
  const listed = released.flatMap((frame) => [
    frame,
    ...(frame.variants ?? []).map(({ key, ...variant }) => ({
      ...variant,
      id: variantId(frame.id, key),
    })),
  ]);
  const listedBefore = previous.flatMap(({ id, layouts, variants = [] }) => [
    { id, layouts },
    ...variants.map((variant) => ({
      id: variantId(id, variant.key),
      layouts: variant.layouts,
    })),
  ]);
  const now = new Map(listed.map((frame) => [frame.id, frame]));
  const before = new Map(listedBefore.map((frame) => [frame.id, frame]));
  for (const old of listedBefore) {
    const frame = now.get(old.id);
    if (!frame) {
      found.push({
        bump: "major",
        reason: `${old.id} is gone or renamed: cards made with it won't find it.`,
      });
      continue;
    }
    for (const layout of old.layouts) {
      if (!frame.layouts.includes(layout)) {
        found.push({
          bump: "major",
          reason: `${frame.name} no longer has its ${layout} layout.`,
        });
      }
    }
  }
  for (const frame of listed) {
    const old = before.get(frame.id);
    if (!old) {
      found.push({ bump: "minor", reason: `${frame.name} is new.` });
      continue;
    }
    for (const layout of frame.layouts) {
      if (!old.layouts.includes(layout)) {
        found.push({
          bump: "minor",
          reason: `${frame.name} has a new ${layout} layout.`,
        });
      }
    }
  }
  if (found.length === 0) {
    return {
      bump: "patch",
      reasons: [
        "The same frames and layouts as the last release: art and tweaks.",
      ],
    };
  }
  found.sort((a, b) => RANK[b.bump] - RANK[a.bump]);
  return {
    bump: found[0]?.bump ?? "patch",
    reasons: found.map((entry) => entry.reason),
  };
}

/** The studio's routes, which the sidecar answers once a repository is open. */
import { sidecar, sidecarFetch, sidecarUrl } from "#/sidecar";

import type {
  Edit,
  EditRejection,
  FramePayload,
  FrameSummary,
  Impact,
  Provenance,
  StudioInfo,
} from "./types.js";

async function get<T>(path: string): Promise<T> {
  const response = await sidecarFetch(path);
  if (!response.ok) {
    throw new Error(`${path} → ${String(response.status)}`);
  }
  return (await response.json()) as T;
}

export const getInfo = () => get<StudioInfo>("/api/studio");

export const getFrames = () =>
  get<{ frames: FrameSummary[] }>("/api/frames").then((body) => body.frames);

const ASSET_ROUTE = "/api/asset?";

/**
 * Every asset URL in a payload, made absolute and given the token: the studio writes them as
 * `/api/asset?u=…` for its own origin, and the window's origin is the app's, not the sidecar's.
 */
async function withAssetUrls(value: unknown): Promise<unknown> {
  if (typeof value === "string") {
    return value.startsWith(ASSET_ROUTE) ? sidecarUrl(value) : value;
  }
  if (Array.isArray(value)) {
    return Promise.all(value.map(withAssetUrls));
  }
  if (typeof value === "object" && value !== null) {
    const entries = await Promise.all(
      Object.entries(value).map(
        async ([key, item]) => [key, await withAssetUrls(item)] as const,
      ),
    );
    return Object.fromEntries(entries);
  }
  return value;
}

export const getFrame = async (slug: string): Promise<FramePayload> => {
  const payload = await get<FramePayload>(
    `/api/frame?frame=${encodeURIComponent(slug)}`,
  );
  return { ...payload, frame: await withAssetUrls(payload.frame) };
};

export const getSource = (
  slug: string,
  path: readonly (string | number)[],
  withImpact = false,
) =>
  get<Provenance>(
    `/api/source?frame=${encodeURIComponent(slug)}&path=${encodeURIComponent(path.join("."))}` +
      (withImpact ? "&impact=1" : ""),
  );

export interface EditResult {
  ok: boolean;
  revision?: number;
  rejected?: EditRejection[];
  /** Set when the edit touches a literal other box sets read. */
  shared?: Impact[];
}

export async function postEdits(
  slug: string,
  edits: readonly Edit[],
  options: { confirmShared?: boolean } = {},
): Promise<EditResult> {
  const response = await sidecarFetch("/api/edit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      frame: slug,
      edits,
      ...(options.confirmShared === true ? { confirmShared: true } : {}),
    }),
  });
  const body = (await response.json()) as {
    revision?: number;
    rejected?: EditRejection[];
    code?: string;
    shared?: Impact[];
  };
  if (response.ok) {
    return {
      ok: true,
      ...(body.revision === undefined ? {} : { revision: body.revision }),
    };
  }
  return body.code === "shared"
    ? { ok: false, shared: body.shared ?? [] }
    : { ok: false, rejected: body.rejected ?? [] };
}

/** Live reload: the studio's frame events. Returns an unsubscribe. */
export function subscribe(
  onEvent: (event: { type: string; slug?: string; cause?: string }) => void,
): () => void {
  return sidecar.subscribe((event) => {
    if (
      event.type === "frame" ||
      event.type === "frame-error" ||
      event.type === "frames"
    ) {
      onEvent(event);
    }
  });
}

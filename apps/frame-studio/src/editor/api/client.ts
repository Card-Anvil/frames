/** The studio's routes, which the sidecar answers once a repository is open. */
import type { InsertValue, StructuralEdit } from "@cardanvil/frame-kit/studio";

import type { JsonSchema } from "#/editor/lib/schema";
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
  return postEditLike("/api/edit", {
    frame: slug,
    edits,
    ...(options.confirmShared === true ? { confirmShared: true } : {}),
  });
}

/**
 * Gives the edited box set its own values where others read the same ones
 * (`/api/fork`): the other answer to a shared edit, beside changing them all.
 */
export const postFork = (slug: string, edits: readonly Edit[]) =>
  postEditLike("/api/fork", { frame: slug, edits });

/**
 * Adds a field to a box, asking first if other box sets read the same box:
 * then it answers with them, as a shared edit does, and adds nothing.
 */
export const postInsert = (
  slug: string,
  insert: { readonly path: readonly string[]; readonly value: InsertValue },
) =>
  postEditLike("/api/change", {
    frame: slug,
    change: { op: "insert", path: insert.path, value: insert.value },
    checkShared: true,
  });

/** Posts to a route that answers as `/api/edit` does. */
async function postEditLike(
  route: string,
  payload: unknown,
): Promise<EditResult> {
  const response = await sidecarFetch(route, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json()) as {
    revision?: number;
    rejected?: EditRejection[];
    code?: string;
    detail?: string;
    shared?: Impact[];
  };
  if (response.ok) {
    return {
      ok: true,
      ...(body.revision === undefined ? {} : { revision: body.revision }),
    };
  }
  if (body.code === "shared") {
    return { ok: false, shared: body.shared ?? [] };
  }
  // A structural refusal names one reason, not a list.
  return {
    ok: false,
    rejected: body.rejected ?? [
      {
        path: [],
        reason: body.code ?? String(response.status),
        detail: body.detail ?? `${route} → ${String(response.status)}`,
      },
    ],
  };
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

/** A write the studio refused: its code and a sentence for the user. */
export class StudioRefusal extends Error {
  constructor(
    readonly code: string,
    detail: string,
  ) {
    super(detail);
    this.name = "StudioRefusal";
  }
}

/** Posts `body` to a write route; its answer, or a `StudioRefusal` with the studio's reason. */
async function write<T>(path: string, body: unknown): Promise<T> {
  const response = await sidecarFetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const answer = (await response.json()) as T & {
    code?: string;
    detail?: string;
    error?: string;
  };
  if (!response.ok) {
    throw new StudioRefusal(
      answer.code ?? String(response.status),
      answer.detail ?? answer.error ?? `${path} → ${String(response.status)}`,
    );
  }
  return answer;
}

/** Adds a property or list entry to a frame's source, or takes one out (`/api/change`). */
export const postChange = (slug: string, change: StructuralEdit) =>
  write<{ revision: number }>("/api/change", { frame: slug, change });

/**
 * Puts an image file where the field at `path` draws from: over the file it draws, into the
 * barrel its siblings come from, or beside the frame with an import (`/api/assets/put`).
 */
export const putAsset = (
  slug: string,
  path: readonly string[],
  from: string,
  trim: boolean,
) =>
  write<{
    revision: number;
    kind: "replace" | "barrel" | "import";
    file: string;
  }>("/api/assets/put", { frame: slug, path, from, trim });

export interface NewFont {
  readonly from: string;
  readonly family: string;
  readonly weight?: "normal" | "bold";
  readonly style?: "normal" | "italic";
  readonly postScriptName?: string;
}

/** Copies a font into the frame and adds it to its `fonts` (`/api/fonts/add`). */
export const addFont = (slug: string, font: NewFont) =>
  write<{ revision: number; file: string }>("/api/fonts/add", {
    frame: slug,
    ...font,
  });

/** A frame's `frame.meta.json`, as written. */
export interface FrameMetaFile {
  readonly id: string;
  readonly slug?: string;
  readonly export?: string;
  readonly private?: boolean;
  readonly author: { readonly name: string; readonly url?: string };
  readonly license: string;
  readonly homepage?: string;
  readonly [key: string]: unknown;
}

export const getMeta = (slug: string) =>
  get<{ meta: FrameMetaFile }>(
    `/api/meta?frame=${encodeURIComponent(slug)}`,
  ).then((body) => body.meta);

/** Changes `frame.meta.json`: a null takes a field out. Its id and entry can't change. */
export const postMeta = (slug: string, changes: Record<string, unknown>) =>
  write<{ revision: number; meta: FrameMetaFile }>("/api/meta", {
    frame: slug,
    changes,
  });

let schema: Promise<JsonSchema> | undefined;

/** The frame's JSON Schema, asked for once: it is the app's frame-kit's, and doesn't change. */
export function getSchema(): Promise<JsonSchema> {
  schema ??= get<JsonSchema>("/api/schema").catch((error: unknown) => {
    schema = undefined;
    throw error;
  });
  return schema;
}

import { createReadStream } from "node:fs";
import { copyFile, mkdir, readFile, rm, stat, utimes } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

import { z } from "zod";

import { writeFileAtomic } from "../cli/atomic.js";
import { devUrlToFile } from "../cli/devUrl.js";
import { relativePosix } from "../cli/discover.js";
import {
  type SourceWatcher,
  startSourceWatcher,
} from "../cli/sourceWatcher.js";
import { type Edit, applyEdits } from "./edit/applyEdits.js";
import { forkEdits, restoreFork, sameValue } from "./edit/fork.js";
import {
  type BoxSetRef,
  containerImpactOf,
  createImpactCache,
} from "./edit/impact.js";
import { resolveFramePath } from "./edit/resolvePath.js";
import { isUnderRoot, normalizeFile } from "./edit/sourceIndex.js";
import { type StructuralEdit, applyStructuralEdit } from "./edit/structural.js";
import {
  type AssetPlan,
  planAsset,
  planFont,
  withBarrelLine,
} from "./assets.js";
import { trimImages } from "../cli/trim.js";
import { type FramePath, getAtPath, setAtPath } from "../manifest/walk.js";
import { type Frame, FrameSchema } from "../schema/frame.js";
import { FrameMetaSchema } from "../schema/frameMeta.js";
import { startSession } from "./session.js";

/** Meta fields Card Anvil and the build find a frame by: never changed by the studio. */
const FIXED_META = new Set(["id", "slug", "entry", "export"]);

/** How long a file we just wrote is still attributed to us. */
const SELF_WRITE_TTL_MS = 2000;

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const mimeFor = (file: string) =>
  MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";

export function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
): void {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

export interface StudioEvent {
  readonly type: string;
  readonly [key: string]: unknown;
}

/** Live-update channel: server-sent events, one-way and self-reconnecting. */
export class EventStream {
  private readonly clients = new Set<ServerResponse>();
  private readonly keepAlive: NodeJS.Timeout;

  constructor() {
    this.keepAlive = setInterval(() => {
      for (const client of this.clients) {
        client.write(": ping\n\n");
      }
    }, 25_000);
    this.keepAlive.unref();
  }

  add(res: ServerResponse): void {
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      connection: "keep-alive",
    });
    res.write("retry: 1000\n\n");
    this.clients.add(res);
    res.on("close", () => this.clients.delete(res));
  }

  send(event: StudioEvent): void {
    const frame = `data: ${JSON.stringify(event)}\n\n`;
    for (const client of this.clients) {
      client.write(frame);
    }
  }

  close(): void {
    clearInterval(this.keepAlive);
    for (const client of this.clients) {
      client.end();
    }
    this.clients.clear();
  }
}

export interface StudioOptions {
  /** The frames repository: the folder holding its frames. */
  readonly root: string;
  /** Restrict to these slugs. Empty means every frame found. */
  readonly only?: readonly string[];
  /** False refuses every edit. Defaults to true. */
  readonly writeEnabled?: boolean;
  /** Where frame events go. The host owns the stream, so one survives a repo switch. */
  readonly events: EventStream;
}

/**
 * One open frames repository, as the studio sees it: its loaded frames, the
 * edit engine, and a watcher that reloads them as their sources change.
 *
 * It answers the studio's HTTP API under `/api/` and leaves the server, its
 * authentication and its other routes to the host: Frame Studio's sidecar.
 */
export interface Studio {
  readonly root: string;
  /** Answers `url` if it is one of the studio's routes; false if it is not. */
  handle: (
    req: IncomingMessage,
    res: ServerResponse,
    url: URL,
  ) => Promise<boolean>;
  close: () => Promise<void>;
}

/** Opens a frames repository for the studio. */
export async function openStudio(options: StudioOptions): Promise<Studio> {
  const root = path.resolve(options.root);
  const writeEnabled = options.writeEnabled ?? true;
  const { events } = options;

  const session = await startSession(root, options.only ?? []);
  const selfWrites = new Map<string, number>();
  const impacts = createImpactCache();
  let schema: unknown;

  /** Every box set in a frame, for the shared-literal scan. */
  const boxSetsOf = (slug: string): BoxSetRef[] =>
    (session.get(slug)?.payload.slots ?? [])
      .filter((slot) => slot.kind === "boxes")
      .map((slot) => ({
        variant: slot.variant,
        layout: slot.layout,
        key: slot.key,
        path: slot.path,
      }));

  async function serveAsset(
    res: ServerResponse,
    url: string | null,
  ): Promise<void> {
    if (!url) {
      sendJson(res, 400, { error: "missing asset url" });
      return;
    }
    const file = devUrlToFile(
      url,
      session.frameServer.root,
      session.frameServer.base,
    );
    if (!file) {
      sendJson(res, 404, { error: `not an asset url: ${url}` });
      return;
    }
    try {
      const info = await stat(file);
      const etag = `"${info.size.toString(16)}-${info.mtimeMs.toString(16)}"`;
      res.writeHead(200, {
        "content-type": mimeFor(file),
        "cache-control": "no-cache",
        etag,
      });
      createReadStream(file).pipe(res);
    } catch {
      sendJson(res, 404, {
        error: `asset not found: ${relativePosix(root, file)}`,
      });
    }
  }

  function handleSource(res: ServerResponse, url: URL): void {
    const slug = url.searchParams.get("frame") ?? "";
    const raw = url.searchParams.get("path") ?? "";
    const entry = session.get(slug);
    if (!entry) {
      sendJson(res, 404, { error: `no frame "${slug}"` });
      return;
    }
    const framePath = raw.split(".").filter(Boolean);
    const ctx = { api: session.api, index: session.index, root: session.root };
    const resolution = resolveFramePath(
      ctx,
      entry.discovered.entryFile,
      entry.discovered.meta.export,
      framePath,
    );
    const shared =
      resolution.editable && url.searchParams.get("impact") === "1"
        ? impacts.get(entry.payload.revision, {
            ctx,
            entryFile: entry.discovered.entryFile,
            exportName: entry.discovered.meta.export,
            boxSets: boxSetsOf(slug),
            target: framePath,
          })
        : [];
    sendJson(res, 200, {
      path: framePath,
      ...(resolution.editable
        ? {
            editable: true,
            file: relativePosix(root, resolution.file),
            line: resolution.location.line,
            column: resolution.location.column,
            text: resolution.text,
            sharedDefault: resolution.sharedDefault,
            shared,
          }
        : {
            editable: false,
            reason: resolution.reason,
            detail: resolution.detail,
            ...(resolution.source
              ? {
                  source: {
                    file: relativePosix(root, resolution.source.file),
                    line: resolution.source.line,
                    column: resolution.source.column,
                  },
                }
              : {}),
          }),
    });
  }

  async function handleEdit(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    if (!writeEnabled) {
      sendJson(res, 403, {
        code: "read-only",
        detail: "This repository was opened read-only.",
      });
      return;
    }
    const body = (await readJsonBody(req)) as {
      frame?: string;
      edits?: Edit[];
      expect?: Record<string, string>;
      confirmShared?: boolean;
    };
    const entry = session.get(body.frame ?? "");
    if (!entry) {
      sendJson(res, 404, { error: `no frame "${body.frame ?? ""}"` });
      return;
    }

    // A literal several box sets read moves all of them. Say so and make the
    // author confirm, rather than surprising them after the write.
    if (body.confirmShared !== true) {
      const ctx = {
        api: session.api,
        index: session.index,
        root: session.root,
      };
      const boxSets = boxSetsOf(entry.payload.slug);
      const shared = (body.edits ?? []).flatMap((edit) =>
        impacts
          .get(entry.payload.revision, {
            ctx,
            entryFile: entry.discovered.entryFile,
            exportName: entry.discovered.meta.export,
            boxSets,
            target: edit.path,
          })
          .map((impact) => ({ ...impact, edited: edit.path })),
      );
      if (shared.length > 0) {
        sendJson(res, 409, { code: "shared", shared });
        return;
      }
    }

    const result = await applyEdits({
      ctx: { api: session.api, index: session.index, root: session.root },
      entryFile: entry.discovered.entryFile,
      exportName: entry.discovered.meta.export,
      frame: entry.raw,
      edits: body.edits ?? [],
      ...(body.expect
        ? {
            expect: new Map(
              Object.entries(body.expect).map(([file, hash]) => [
                normalizeFile(path.resolve(root, file)),
                hash,
              ]),
            ),
          }
        : {}),
    });

    if (!result.ok) {
      sendJson(res, 409, {
        code: result.rejected[0]?.reason,
        rejected: result.rejected,
      });
      return;
    }

    const now = Date.now();
    for (const file of result.files.keys()) {
      selfWrites.set(file, now);
    }
    await session.reload([entry.payload.slug]);
    const updated = session.get(entry.payload.slug);
    events.send({
      type: "frame",
      slug: entry.payload.slug,
      revision: updated?.payload.revision ?? 0,
      cause: "self",
    });
    sendJson(res, 200, {
      applied: result.applied.map((edit) => ({
        ...edit,
        file: relativePosix(root, edit.file),
      })),
      revision: updated?.payload.revision ?? 0,
    });
  }

  /**
   * Gives one box set its own value where several read one literal: the
   * other choice to `confirmShared`. Written, then checked by loading the
   * frame again: the edited paths must hold their new values and everything
   * else what it held, or the files are put back and nothing is kept.
   */
  async function handleFork(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    if (refusedReadOnly(res)) {
      return;
    }
    const body = (await readJsonBody(req)) as {
      frame?: string;
      edits?: Edit[];
    };
    const entry = entryFor(res, body.frame);
    if (!entry) {
      return;
    }
    const edits = body.edits ?? [];
    const slug = entry.payload.slug;
    const ctx = contextOf();
    const result = await forkEdits({
      ctx,
      entryFile: entry.discovered.entryFile,
      exportName: entry.discovered.meta.export,
      frame: entry.raw,
      boxSets: boxSetsOf(slug),
      edits,
    });
    if (!result.ok) {
      sendJson(res, 409, {
        code: result.reason,
        rejected: [
          {
            path: result.path,
            reason: result.reason,
            detail: result.detail,
          },
        ],
      });
      return;
    }

    const expected = structuredClone(entry.raw) as unknown;
    for (const edit of edits) {
      setAtPath(expected, edit.path, edit.value);
    }
    /**
     * A variant that spreads the frame's `config` reads the layout given its own
     * value from it, so the value is the variant's too.
     */
    const followInVariants = (raw: Frame) => {
      for (const [key, variant] of Object.entries(raw.variants ?? {})) {
        for (const edit of edits) {
          const path = ["variants", key, ...edit.path];
          if (
            variant.config &&
            sameValue(getAtPath(raw, path), edit.value) &&
            getAtPath(expected, path.slice(0, -1)) !== undefined
          ) {
            setAtPath(expected, path, edit.value);
          }
        }
      }
    };
    const files = [...result.before.keys()];
    const now = Date.now();
    for (const file of files) {
      selfWrites.set(normalizeFile(file), now);
    }
    await session.reload([slug]);
    const updated = session.get(slug);
    if (updated) {
      followInVariants(updated.raw);
    }
    if (
      !updated ||
      updated.payload.stale ||
      !sameValue(updated.raw, expected)
    ) {
      await restoreFork(ctx, result.before);
      await session.reload([slug]);
      sendJson(res, 409, {
        code: "fork-mismatch",
        rejected: edits.map((edit) => ({
          path: edit.path,
          reason: "fork-mismatch",
          detail:
            "Giving this layout its own value would have changed more than it should, so nothing was written. Give it its own value in the source.",
        })),
      });
      return;
    }
    events.send({
      type: "frame",
      slug,
      revision: updated.payload.revision,
      cause: "self",
    });
    sendJson(res, 200, {
      revision: updated.payload.revision,
      files: files.map((file) => relativePosix(root, file)),
      at: result.at,
    });
  }

  /** Refuses a write in a read-only studio; true when it did. */
  function refusedReadOnly(res: ServerResponse): boolean {
    if (!writeEnabled) {
      sendJson(res, 403, {
        code: "read-only",
        detail: "This repository was opened read-only.",
      });
    }
    return !writeEnabled;
  }

  /** After the studio itself wrote `files` for frame `slug`: reload it and say so. */
  async function wrote(
    slug: string,
    files: readonly string[],
  ): Promise<number> {
    const now = Date.now();
    for (const file of files) {
      selfWrites.set(normalizeFile(file), now);
    }
    await session.reload([slug]);
    const revision = session.get(slug)?.payload.revision ?? 0;
    events.send({ type: "frame", slug, revision, cause: "self" });
    return revision;
  }

  /** The frame a request names, or a 404 sent. */
  function entryFor(res: ServerResponse, slug: string | undefined) {
    const entry = session.get(slug ?? "");
    if (!entry) {
      sendJson(res, 404, { error: `no frame "${slug ?? ""}"` });
    }
    return entry;
  }

  const contextOf = () => ({
    api: session.api,
    index: session.index,
    root: session.root,
  });

  /** Applies one structural edit to a frame; the rejection, or null once written. */
  async function change(
    entry: NonNullable<ReturnType<typeof session.get>>,
    edit: StructuralEdit,
  ) {
    const result = await applyStructuralEdit({
      ctx: contextOf(),
      entryFile: entry.discovered.entryFile,
      exportName: entry.discovered.meta.export,
      frame: entry.raw,
      edit,
    });
    return result.ok
      ? { ok: true as const, file: result.file }
      : {
          ok: false as const,
          code: result.reason,
          detail: result.detail,
          ...(result.source
            ? {
                source: {
                  file: relativePosix(root, result.source.file),
                  line: result.source.line,
                  column: result.source.column,
                },
              }
            : {}),
        };
  }

  async function handleChange(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    if (refusedReadOnly(res)) {
      return;
    }
    const body = (await readJsonBody(req)) as {
      frame?: string;
      change?: StructuralEdit;
      /** Asks first, as `/api/edit` does, before adding to an object other box sets read. */
      checkShared?: boolean;
    };
    const entry = entryFor(res, body.frame);
    if (!entry || !body.change) {
      if (entry) {
        sendJson(res, 400, { error: "missing change" });
      }
      return;
    }
    if (body.checkShared === true && body.change.op === "insert") {
      const shared = containerImpactOf({
        ctx: contextOf(),
        entryFile: entry.discovered.entryFile,
        exportName: entry.discovered.meta.export,
        boxSets: boxSetsOf(entry.payload.slug),
        target: body.change.path,
      });
      if (shared.length > 0) {
        sendJson(res, 409, { code: "shared", shared });
        return;
      }
    }
    const result = await change(entry, body.change);
    if (!result.ok) {
      sendJson(res, 409, result);
      return;
    }
    const revision = await wrote(entry.payload.slug, [result.file]);
    sendJson(res, 200, { revision });
  }

  /** Puts a dropped image where a frame's field draws it from. */
  async function handleAssetPut(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    if (refusedReadOnly(res)) {
      return;
    }
    const body = (await readJsonBody(req)) as {
      frame?: string;
      path?: FramePath;
      from?: string;
      trim?: boolean;
    };
    const entry = entryFor(res, body.frame);
    if (!entry) {
      return;
    }
    if (!body.path || typeof body.from !== "string") {
      sendJson(res, 400, { error: "path and from are required" });
      return;
    }
    let plan: AssetPlan;
    try {
      plan = planAsset({
        frame: entry.raw,
        path: body.path,
        from: body.from,
        frameDir: entry.discovered.dir,
        fileOf: (url) =>
          devUrlToFile(url, session.frameServer.root, session.frameServer.base),
      });
    } catch (error) {
      sendJson(res, 400, {
        code: "unsupported",
        detail: error instanceof Error ? error.message : String(error),
      });
      return;
    }
    if (!isUnderRoot(plan.file, root)) {
      sendJson(res, 409, {
        code: "outside-root",
        detail: `${path.basename(plan.file)} is outside this repository.`,
      });
      return;
    }

    const existed = plan.kind === "replace";
    await mkdir(path.dirname(plan.file), { recursive: true });
    await copyFile(body.from, plan.file);
    // Windows keeps the source's modification time on a copy, and the
    // window's image URLs are versioned by it: stamp the copy as new.
    const now = new Date();
    await utimes(plan.file, now, now);
    const written = [plan.file];
    if (
      body.trim === true &&
      path.extname(plan.file).toLowerCase() === ".png"
    ) {
      await trimImages([plan.file]);
    }
    if (plan.kind === "barrel") {
      const text = await readFile(plan.barrel, "utf8");
      await writeFileAtomic(plan.barrel, withBarrelLine(text, plan.line));
      session.index.invalidate(plan.barrel);
      written.push(plan.barrel);
    } else if (plan.kind === "import") {
      const result = await change(entry, plan.edit);
      if (!result.ok) {
        if (!existed) {
          await rm(plan.file, { force: true });
        }
        sendJson(res, 409, result);
        return;
      }
      written.push(result.file);
    }
    const revision = await wrote(entry.payload.slug, written);
    sendJson(res, 200, {
      revision,
      kind: plan.kind,
      file: relativePosix(root, plan.file),
    });
  }

  /** Adds a dropped font to a frame's `fonts`. */
  async function handleFontAdd(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    if (refusedReadOnly(res)) {
      return;
    }
    const body = (await readJsonBody(req)) as {
      frame?: string;
      from?: string;
      family?: string;
      weight?: "normal" | "bold";
      style?: "normal" | "italic";
      postScriptName?: string;
    };
    const entry = entryFor(res, body.frame);
    if (!entry) {
      return;
    }
    let plan: ReturnType<typeof planFont>;
    try {
      plan = planFont(entry.raw, entry.discovered.dir, body.from ?? "", {
        family: body.family ?? "",
        ...(body.weight ? { weight: body.weight } : {}),
        ...(body.style ? { style: body.style } : {}),
        ...(body.postScriptName ? { postScriptName: body.postScriptName } : {}),
      });
    } catch (error) {
      sendJson(res, 400, {
        code: "unsupported",
        detail: error instanceof Error ? error.message : String(error),
      });
      return;
    }
    await mkdir(path.dirname(plan.file), { recursive: true });
    await copyFile(body.from ?? "", plan.file);
    const result = await change(entry, plan.edit);
    if (!result.ok) {
      await rm(plan.file, { force: true });
      sendJson(res, 409, result);
      return;
    }
    const revision = await wrote(entry.payload.slug, [plan.file, result.file]);
    sendJson(res, 200, { revision, file: relativePosix(root, plan.file) });
  }

  /** A frame's `frame.meta.json`: GET reads it, POST changes what may change. */
  async function handleMeta(
    req: IncomingMessage,
    res: ServerResponse,
    url: URL,
  ): Promise<void> {
    if (req.method !== "POST") {
      const entry = entryFor(res, url.searchParams.get("frame") ?? "");
      if (entry) {
        const text = await readFile(entry.discovered.metaFile, "utf8");
        sendJson(res, 200, { meta: JSON.parse(text) as unknown });
      }
      return;
    }
    if (refusedReadOnly(res)) {
      return;
    }
    const body = (await readJsonBody(req)) as {
      frame?: string;
      changes?: Record<string, unknown>;
    };
    const entry = entryFor(res, body.frame);
    if (!entry) {
      return;
    }
    const changes = body.changes ?? {};
    // How the app and the build find the frame: changing these here would
    // break every card made with it, so they stay as the author wrote them.
    const fixed = Object.keys(changes).filter((key) => FIXED_META.has(key));
    if (fixed.length > 0) {
      sendJson(res, 409, {
        code: "fixed",
        detail: `${fixed.join(", ")} can't be changed here: Card Anvil finds the frame by them.`,
      });
      return;
    }
    const current = JSON.parse(
      await readFile(entry.discovered.metaFile, "utf8"),
    ) as Record<string, unknown>;
    // A null takes the field out; anything else sets it. The file's own order
    // is kept, and a new field goes at the end.
    const next = Object.fromEntries(
      Object.entries({ ...current, ...changes }).filter(
        ([, value]) => value !== null,
      ),
    );
    const parsed = FrameMetaSchema.safeParse(next);
    if (!parsed.success) {
      sendJson(res, 400, {
        code: "invalid",
        detail: parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "meta"}: ${issue.message}`)
          .join("; "),
      });
      return;
    }
    await writeFileAtomic(
      entry.discovered.metaFile,
      `${JSON.stringify(next, null, 2)}\n`,
    );
    const revision = await wrote(entry.payload.slug, [
      entry.discovered.metaFile,
    ]);
    sendJson(res, 200, { revision, meta: next });
  }

  const watcher: SourceWatcher = startSourceWatcher({
    root,
    dirs: session.watchDirs(),
    onChange: async (changed) => {
      const now = Date.now();
      const ours = changed.every((file) => {
        const at = selfWrites.get(normalizeFile(file));
        return at !== undefined && now - at < SELF_WRITE_TTL_MS;
      });
      if (ours) {
        return; // already reloaded and broadcast by the edit that wrote it
      }
      const reloaded = await session.reload();
      for (const slug of reloaded) {
        const entry = session.get(slug);
        events.send({
          type: entry?.payload.stale === true ? "frame-error" : "frame",
          slug,
          revision: entry?.payload.revision ?? 0,
          cause: "external",
        });
      }
      events.send({ type: "frames", frames: session.list() });
    },
  });

  return {
    root,
    handle: async (req, res, url) => {
      switch (url.pathname) {
        case "/api/studio":
          sendJson(res, 200, {
            root: relativePosix(path.dirname(root), root),
            absoluteRoot: root,
            writeEnabled,
          });
          return true;
        case "/api/frames":
          sendJson(res, 200, { frames: session.list() });
          return true;
        case "/api/frame": {
          const entry = session.get(url.searchParams.get("frame") ?? "");
          if (entry) {
            sendJson(res, 200, entry.payload);
          } else {
            sendJson(res, 404, { error: "no such frame" });
          }
          return true;
        }
        case "/api/asset":
          await serveAsset(res, url.searchParams.get("u"));
          return true;
        case "/api/source":
          handleSource(res, url);
          return true;
        case "/api/edit":
          await handleEdit(req, res);
          return true;
        case "/api/change":
          await handleChange(req, res);
          return true;
        case "/api/fork":
          await handleFork(req, res);
          return true;
        case "/api/assets/put":
          await handleAssetPut(req, res);
          return true;
        case "/api/fonts/add":
          await handleFontAdd(req, res);
          return true;
        case "/api/meta":
          await handleMeta(req, res, url);
          return true;
        case "/api/schema":
          // The input view: what an author writes, defaults optional. Shared
          // parts are referenced once, not repeated: inlined, the schema
          // is megabytes, since every layout's config repeats in full.
          schema ??= z.toJSONSchema(FrameSchema, {
            io: "input",
            reused: "ref",
          });
          sendJson(res, 200, schema);
          return true;
        default:
          return false;
      }
    },
    close: async () => {
      watcher.close();
      await session.close();
    },
  };
}

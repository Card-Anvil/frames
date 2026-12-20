import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

import { devUrlToFile } from "../cli/devUrl.js";
import { relativePosix } from "../cli/discover.js";
import {
  type SourceWatcher,
  startSourceWatcher,
} from "../cli/sourceWatcher.js";
import { type Edit, applyEdits } from "./edit/applyEdits.js";
import { type BoxSetRef, createImpactCache } from "./edit/impact.js";
import { resolveFramePath } from "./edit/resolvePath.js";
import { normalizeFile } from "./edit/sourceIndex.js";
import { startSession } from "./session.js";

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

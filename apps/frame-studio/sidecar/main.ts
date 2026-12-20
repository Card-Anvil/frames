/**
 * Frame Studio's sidecar: the Node process the app starts beside its window.
 *
 * It hosts what needs Node: frame-kit's studio (the loaded frames and the edit
 * engine) and the preview build that Card Anvil reads. The window talks to it
 * over HTTP on 127.0.0.1, with a token only the app knows.
 *
 * The app reads one line from stdout to find it — `READY_PREFIX` followed by
 * JSON — and closes its stdin to stop it.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  type IncomingMessage,
  type ServerResponse,
  createServer,
} from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";

import { EventStream, sendJson } from "@cardanvil/frame-kit/studio";

import { type Routes, createRoutes } from "./routes.ts";
import { writeShims } from "./shims.ts";

/** The line the app waits for. Kept in step with `crates/studio-core`. */
export const READY_PREFIX = "frame-studio-sidecar ready ";

const { values } = parseArgs({
  options: {
    "preview-dir": { type: "string" },
    // Where the `node` and `pnpm` shims go; beside the preview folder by default.
    "bin-dir": { type: "string" },
  },
  strict: true,
});
const previewDir = values["preview-dir"];
if (previewDir === undefined || previewDir === "") {
  console.error("--preview-dir is required");
  process.exit(2);
}
const binDir = values["bin-dir"] ?? path.join(previewDir, "..", "bin");
// Without them, a repository's Git hooks can't run; everything else still works.
await writeShims(binDir).catch((error: unknown) => {
  console.error("couldn't write the node and pnpm shims:", error);
});

const token = randomBytes(24).toString("base64url");
const tokenBytes = Buffer.from(token);

/** The token from the header, or from `t` where a header can't be sent (images, EventSource). */
function authorized(req: IncomingMessage, url: URL): boolean {
  const header = req.headers.authorization;
  const given =
    header?.startsWith("Bearer ") === true
      ? header.slice("Bearer ".length)
      : url.searchParams.get("t");
  if (given === null) {
    return false;
  }
  const bytes = Buffer.from(given);
  return (
    bytes.length === tokenBytes.length && timingSafeEqual(bytes, tokenBytes)
  );
}

/**
 * The window's origin differs from this server's, so every answer allows it.
 * Any origin may ask, but none gets an answer without the token, which only
 * the app's own window is handed.
 */
function allowCrossOrigin(res: ServerResponse): void {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "authorization, content-type");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
}

const events = new EventStream();
const routes: Routes = createRoutes({ previewDir, events });

const server = createServer((req, res) => {
  void (async () => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    allowCrossOrigin(res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (!authorized(req, url)) {
      sendJson(res, 401, { error: "missing or wrong token" });
      return;
    }
    try {
      if (url.pathname === "/api/events") {
        events.add(res);
        return;
      }
      if (!(await routes.handle(req, res, url))) {
        sendJson(res, 404, { error: `no route ${url.pathname}` });
      }
    } catch (cause) {
      sendJson(res, 500, {
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  })();
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the sidecar's server has no port");
  }
  process.stdout.write(
    `${READY_PREFIX}${JSON.stringify({ port: address.port, token, previewDir, binDir })}\n`,
  );
});

/** The app closes stdin when it quits, or when it dies; either way, stop. */
async function shutdown(): Promise<void> {
  events.close();
  server.close();
  await routes.close();
  process.exit(0);
}
process.stdin.on("end", () => void shutdown());
process.stdin.on("close", () => void shutdown());
process.stdin.resume();

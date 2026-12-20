/**
 * The window's way to the sidecar: the Node process beside it that hosts frame-kit's studio and
 * the preview build. Components import `sidecar`, never `fetch`, so Storybook can mock this one
 * module (`.storybook/preview.tsx`).
 */
import { api } from "#/api";
import type { SidecarInfo } from "#/bindings/SidecarInfo";
import type {
  NewFrameOptions,
  NewFrameRequest,
  NewRepoRequest,
  PsdRecipeInfo,
  PsdRunRequest,
  PsdRunResult,
  MigrateRun,
  UpdatesStatus,
  ValidateRun,
  RepoState,
  ScaffoldStatus,
  SidecarEvent,
} from "#/sidecarProtocol";

let connecting: Promise<SidecarInfo> | undefined;

/** Where the sidecar listens. Asked of Rust once; a failure is asked again next time. */
function connection(): Promise<SidecarInfo> {
  connecting ??= api.sidecarInfo().catch((error: unknown) => {
    connecting = undefined;
    throw error;
  });
  return connecting;
}

/**
 * A sidecar URL for something that can't send a header (an image, an event stream): the token
 * rides in the query instead. `path` may already have a query.
 */
export async function sidecarUrl(path: string): Promise<string> {
  const { port, token } = await connection();
  const url = new URL(path, `http://127.0.0.1:${String(port)}`);
  url.searchParams.set("t", token);
  return url.href;
}

/** `fetch` against the sidecar, with its token. Throws with the sidecar's message on a failure. */
export async function sidecarFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const { port, token } = await connection();
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${token}`);
  return fetch(`http://127.0.0.1:${String(port)}${path}`, { ...init, headers });
}

async function json<T>(response: Promise<Response>): Promise<T> {
  const answer = await response;
  const body: unknown = await answer.json();
  if (!answer.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `${answer.url} answered ${String(answer.status)}`;
    throw new Error(message);
  }
  return body as T;
}

const post = (path: string, body: unknown) =>
  sidecarFetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

type Listener = (event: SidecarEvent) => void;
const listeners = new Set<Listener>();
let source: EventSource | undefined;

/** One event stream for the whole window, opened with the first listener. */
function listen(): void {
  if (source) {
    return;
  }
  void sidecarUrl("/api/events").then((url) => {
    if (source || listeners.size === 0) {
      return;
    }
    source = new EventSource(url);
    source.addEventListener("message", (message: MessageEvent<string>) => {
      let event: SidecarEvent;
      try {
        event = JSON.parse(message.data) as SidecarEvent;
      } catch {
        return; // a partial frame
      }
      for (const listener of listeners) {
        listener(event);
      }
    });
  });
}

export const sidecar = {
  /** Where the preview build writes, and the open repository, if there is one. */
  repo: () => json<RepoState>(sidecarFetch("/api/repo")),
  /** The open repository's frame-kit, as a module for the window to draw with (`editor/kit.ts`). */
  windowKit: async () => {
    const answer = await sidecarFetch("/api/kit/window.js");
    if (!answer.ok) {
      const body = (await answer.json().catch(() => ({}))) as {
        error?: unknown;
      };
      throw new Error(
        typeof body.error === "string"
          ? body.error
          : `the sidecar answered ${String(answer.status)}`,
      );
    }
    return answer.text();
  },
  /** Opens the frames repository in `root`, closing any other. Resolves once its frames load. */
  openRepo: (root: string) => json<RepoState>(post("/api/repo", { root })),
  /** Makes a new repository in an empty folder, and opens it. */
  createRepo: (request: NewRepoRequest) =>
    json<RepoState>(post("/api/repos/new", request)),
  /** What the new-frame form offers for the open repository. */
  newFrameOptions: () => json<NewFrameOptions>(sidecarFetch("/api/frames/new")),
  /** Writes a new frame into the open repository. */
  createFrame: (request: NewFrameRequest) =>
    json<{ slug: string }>(post("/api/frames/new", request)),
  /** How the open repository's template compares with the app's. */
  scaffoldStatus: () => json<ScaffoldStatus>(sidecarFetch("/api/scaffold")),
  /** Brings the open repository's template up to date. */
  migrateScaffold: () =>
    json<ScaffoldStatus>(post("/api/scaffold/migrate", {})),
  /** The open repository's `frame-kit psd` recipes. */
  psdRecipes: () =>
    json<{ recipes: PsdRecipeInfo[] }>(sidecarFetch("/api/psd")).then(
      (body) => body.recipes,
    ),
  /** Starts a frame's recipe; resolves to its path in the repository. */
  createPsdRecipe: (slug: string) =>
    json<{ file: string }>(post("/api/psd/recipe", { slug })).then(
      (body) => body.file,
    ),
  /** Runs one step of building a frame's art from a PSD, and resolves when it ends. */
  runPsd: (request: PsdRunRequest) =>
    json<PsdRunResult>(post("/api/psd", request)),
  /** What the open repository could update: frame-kit, its setup and its workflows' actions. */
  updates: () => json<UpdatesStatus>(sidecarFetch("/api/updates")),
  /** Raises the repository's frame-kit to `version`, and runs the codemods it brings. */
  updateFrameKit: (version: string) =>
    json<MigrateRun>(post("/api/updates/frame-kit", { version })),
  /** Moves the workflows' actions to the versions the app's template pins. */
  updateActions: () =>
    json<{ changed: string[] }>(post("/api/updates/actions", {})),
  /** `frame-kit validate` with the repository's own frame-kit. */
  validate: () => json<ValidateRun>(post("/api/validate", {})),
  /** Installs the open repository's dependencies again, then reopens it: after an undone update. */
  reinstall: () => json<RepoState>(post("/api/repo/reinstall", {})),
  /** Installs the chosen repository's dependencies again, after an install that failed. */
  retryInstall: () => json<RepoState>(post("/api/repo/install", {})),
  /** Closes the open repository and empties the preview folder. */
  closeRepo: () => json<RepoState>(post("/api/repo/close", {})),
  /** Calls `listener` with every event the sidecar sends. Returns how to stop. */
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    listen();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        source?.close();
        source = undefined;
      }
    };
  },
};

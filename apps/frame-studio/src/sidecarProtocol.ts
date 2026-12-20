/**
 * What the sidecar (`apps/frame-studio/sidecar`) and the window say to each other, beyond the
 * studio's own routes. Types only, so both sides import it.
 */

/** A problem frame-kit reported, as the preview build passes it on. */
export interface BuildProblem {
  readonly severity: "error" | "warning";
  readonly message: string;
  readonly frame?: string;
  readonly file?: string;
}

/** One preview build. */
export interface PreviewBuild {
  /** The frames written this time: every frame on the first build, then the ones that changed. */
  readonly frames: readonly string[];
  readonly problems: readonly BuildProblem[];
  readonly milliseconds: number;
  /** When it finished, as an ISO time. */
  readonly at: string;
}

/** The preview build of the open repository, into the folder Card Anvil links. */
export interface PreviewStatus {
  readonly dir: string;
  readonly building: boolean;
  readonly lastBuild: PreviewBuild | null;
  readonly error: string | null;
}

/**
 * Installing a repository's dependencies, which its frames can't load without. Opening a
 * repository that has none starts it.
 */
export interface InstallStatus {
  readonly state: "running" | "failed";
  /** The install's latest output, oldest first. */
  readonly log: readonly string[];
  readonly error: string | null;
}

/** `GET /api/repo`, and the answer to opening or closing one. */
export interface RepoState {
  /** The open repository's folder, or null before one is opened. */
  readonly root: string | null;
  readonly previewDir: string;
  readonly preview: PreviewStatus | null;
  /** Its dependencies being installed, before its frames load; null once they have. */
  readonly install: InstallStatus | null;
}

/** What `/api/events` sends. */
export type SidecarEvent =
  | { readonly type: "repo"; readonly root: string | null }
  | { readonly type: "preview"; readonly status: PreviewStatus }
  | { readonly type: "install"; readonly status: InstallStatus }
  | {
      readonly type: "frame" | "frame-error";
      readonly slug: string;
      readonly revision: number;
      readonly cause: "self" | "external";
    }
  | { readonly type: "frames"; readonly frames: readonly unknown[] };

/** The layouts a new frame can start with (`sidecar/scaffold/layouts.ts`). */
export type NewFrameLayout =
  | "normal"
  | "token"
  | "saga"
  | "normal_planeswalker"
  | "normal_station";

/** `POST /api/frames/new`: a frame for the open repository. */
export interface NewFrameRequest {
  readonly name: string;
  /** Its folder and file name: lower-case kebab. */
  readonly slug: string;
  /** Reverse-DNS, and never changed once released: `io.github.ada.parchment`. */
  readonly id: string;
  readonly description: string;
  readonly author: string;
  /** An SPDX licence, such as `CC-BY-4.0`. */
  readonly license: string;
  readonly layouts: readonly NewFrameLayout[];
  /** Checked on every run but never released: an example to read. */
  readonly private?: boolean;
}

/** A layout the new-frame form offers. */
export interface LayoutChoice {
  readonly key: NewFrameLayout;
  readonly label: string;
  readonly description: string;
  /** False when the repository's frame-kit is too old for it. */
  readonly available: boolean;
}

/** `GET /api/frames/new`: what the new-frame form starts from. */
export interface NewFrameOptions {
  readonly layouts: readonly LayoutChoice[];
  /** The GitHub owner of the repository's `origin`, for a suggested id. */
  readonly owner: string | null;
  /** Git's `user.name`, for the author. */
  readonly author: string | null;
}

/** `POST /api/repos/new`: a new frames repository, made in an empty folder and opened. */
export interface NewRepoRequest {
  /** An empty folder, or one to make. */
  readonly dir: string;
  readonly name: string;
  readonly description: string;
  /** Who the licence names. */
  readonly author: string;
}

/** `GET /api/scaffold`: how the open repository's template compares with the app's. */
export interface ScaffoldStatus {
  /** False for a repository Frame Studio didn't make and the template didn't either. */
  readonly managed: boolean;
  readonly version: number;
  readonly latest: number;
  /** What bringing it up to date would change, oldest first. */
  readonly pending: readonly {
    readonly to: number;
    readonly summary: string;
  }[];
}

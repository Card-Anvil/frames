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
  /** The frame-kit its studio runs, once it has loaded (`sidecar/kit.ts`). */
  readonly kit: KitState | null;
}

/**
 * The frame-kit a repository's studio runs: its own (`repository`), when the app works with its
 * studio API, else the app's own (`app`). The window draws with the same one: for `repository`, it
 * loads frame-kit's layout code from `/api/kit/window.js`.
 */
export interface KitState {
  readonly source: "repository" | "app";
  readonly version: string;
  /** Its `frameStudio.api`, `major.minor`; null for one from before it. */
  readonly api: string | null;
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

/**
 * A layout a new frame can start with: one of Frame Studio's example's, by its key in
 * `config.layouts` (`normal`, `saga`, `flip`…). The form lists them from `NewFrameOptions`.
 */
export type NewFrameLayout = string;

/** A value of the example's "Frame variant" setting a new frame can keep, besides `normal`. */
export type NewFrameVariant = "textless" | "showcase";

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
  /** The variants it keeps, for those of its layouts they change. */
  readonly variants: readonly NewFrameVariant[];
}

/** A layout the new-frame form offers. */
export interface LayoutChoice {
  readonly key: NewFrameLayout;
  /** The family it is listed under: "Sagas", "Turned"… */
  readonly group: string;
  readonly label: string;
  readonly description: string;
}

/** A variant the new-frame form offers. */
export interface VariantChoice {
  readonly key: NewFrameVariant;
  readonly label: string;
  readonly description: string;
  /** The layouts it changes: kept with a frame that has any of them. */
  readonly layouts: readonly NewFrameLayout[];
}

/** `GET /api/frames/new`: what the new-frame form starts from. */
export interface NewFrameOptions {
  readonly layouts: readonly LayoutChoice[];
  readonly variants: readonly VariantChoice[];
  /**
   * Why the repository can't take a new frame yet, in a sentence: its frame-kit is older than
   * the example is written for. Null when it can.
   */
  readonly blocked: string | null;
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

/** A frame's `frame-kit psd` recipe. */
export interface PsdRecipeInfo {
  /** The frame folder it sits in. */
  readonly slug: string;
  /** Relative to the repository, with forward slashes. */
  readonly file: string;
  /** What it names its work folder: `.psd-export/<frame>`. */
  readonly frame: string;
  /** How many layer combinations it exports. */
  readonly renders: number;
}

/**
 * A step of building art from a PSD: read its layers into `layers.json`, export the recipe's
 * renders (both Windows with Photoshop only), or build the frame's assets from the renders.
 */
export type PsdStep = "layers" | "export" | "assets";

export interface PsdRunRequest {
  /** The recipe, relative to the repository. */
  readonly recipe: string;
  readonly step: PsdStep;
  /** The template, for `layers` and `export`. */
  readonly psd?: string;
}

export interface PsdRunResult {
  readonly ok: boolean;
  /** What frame-kit printed. */
  readonly output: string;
}

/** The repository's frame-kit, and the newest. */
export interface FrameKitStatus {
  /** Null when nothing is installed yet. */
  readonly installed: string | null;
  /** The newest on npm; null offline. */
  readonly latest: string | null;
  /** Its `frame-kit-v*` release, with what changed. */
  readonly notesUrl: string | null;
  /**
   * Whether this app edits the installed frame-kit: `repo-behind` asks for a repository update,
   * `app-behind` for an app update.
   */
  readonly support: "ok" | "repo-behind" | "app-behind";
  /** Whether this app edits the newest, so the repository can move to it. */
  readonly latestSupported: boolean;
}

/** A GitHub Action a workflow pins older than the app's template does. */
export interface ActionPin {
  /** The workflow, relative to the repository. */
  readonly file: string;
  /** `owner/name`, such as `actions/checkout`. */
  readonly action: string;
  readonly from: string;
  readonly to: string;
}

/** Everything the Updates panel lists for the open repository, but its pull requests. */
export interface UpdatesStatus {
  readonly frameKit: FrameKitStatus;
  readonly scaffold: ScaffoldStatus;
  readonly actions: readonly ActionPin[];
}

/** A frame-kit update: the version it moved from and to, and what its codemods changed. */
export interface MigrateRun {
  readonly from: string | null;
  readonly to: string;
  readonly ran: readonly {
    readonly version: string;
    readonly summary: string;
  }[];
  readonly changed: readonly string[];
}

/** `frame-kit validate`'s verdict and what it printed. */
export interface ValidateRun {
  readonly ok: boolean;
  readonly output: string;
}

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

/** `GET /api/repo`, and the answer to opening or closing one. */
export interface RepoState {
  /** The open repository's folder, or null before one is opened. */
  readonly root: string | null;
  readonly previewDir: string;
  readonly preview: PreviewStatus | null;
}

/** What `/api/events` sends. */
export type SidecarEvent =
  | { readonly type: "repo"; readonly root: string | null }
  | { readonly type: "preview"; readonly status: PreviewStatus }
  | {
      readonly type: "frame" | "frame-error";
      readonly slug: string;
      readonly revision: number;
      readonly cause: "self" | "external";
    }
  | { readonly type: "frames"; readonly frames: readonly unknown[] };

import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";

import type { WatchHandle } from "@cardanvil/frame-kit/packaging";

import type { PreviewStatus } from "../src/sidecarProtocol.ts";
import type { PackagingModule } from "./kit.ts";

/**
 * Stamped into every preview bundle. A pre-release, so Card Anvil never
 * mistakes a preview for a published version of the same frame.
 */
export const PREVIEW_VERSION = "0.0.0-preview";

/**
 * Empties the preview folder.
 *
 * Card Anvil reads every bundle in a linked folder, so the last repository's
 * frames must go before the next one's are built, or both would show. The
 * folder is the app's own, in its data directory, so all of it goes: bundles,
 * their preview images and the index.
 */
export async function clearPreview(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  const names = await readdir(dir);
  await Promise.all(
    names.map((name) =>
      rm(path.join(dir, name), { recursive: true, force: true }),
    ),
  );
}

const describe = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export interface Preview {
  status: () => PreviewStatus;
  close: () => Promise<void>;
}

/**
 * Builds a repository's frames into the preview folder, and again whenever
 * their sources change, for Card Anvil's linked folder to pick up.
 *
 * Returns once the folder is cleared; the first build runs on behind it and
 * reports through `onChange`, so opening a repository doesn't wait for it.
 */
export async function startPreview(options: {
  root: string;
  dir: string;
  /** The repository's frame-kit, or the app's (`kit.ts`), whose packaging builds it. */
  packaging: PackagingModule;
  onChange: (status: PreviewStatus) => void;
}): Promise<Preview> {
  let status: PreviewStatus = {
    dir: options.dir,
    building: true,
    lastBuild: null,
    error: null,
  };
  const update = (next: Partial<PreviewStatus>) => {
    status = { ...status, ...next };
    options.onChange(status);
  };

  await clearPreview(options.dir);
  let closed = false;
  const started: Promise<WatchHandle | undefined> = options.packaging
    .startWatch({
      root: options.root,
      outDir: options.dir,
      version: PREVIEW_VERSION,
      generator: "Frame Studio preview",
      onBuild: (build) => {
        if (!closed) {
          update({ building: false, lastBuild: build, error: null });
        }
      },
      onError: (error) => {
        if (!closed) {
          update({ building: false, error: describe(error) });
        }
      },
    })
    .catch((error: unknown) => {
      if (!closed) {
        update({ building: false, error: describe(error) });
      }
      return undefined;
    });

  return {
    status: () => status,
    close: async () => {
      closed = true;
      await (await started)?.close();
    },
  };
}

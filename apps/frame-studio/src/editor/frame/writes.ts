/**
 * The frame forms' writes: each says what went wrong in a toast and resolves to whether it was
 * written. The studio reloads the frame and announces it, so the editor's payload, and with it
 * every form, follows without any form refetching.
 */
import type { StructuralEdit } from "@cardanvil/frame-kit/studio";
import { showError, showWarning } from "@cardanvil/studio-ui/notify";

import {
  type NewFont,
  addFont,
  postChange,
  postEdits,
  putAsset,
} from "../api/client.js";

/** A path as the inspector and toasts write it: `config.layouts.normal.boxes.title`. */
export const dotted = (path: readonly string[]) => path.join(".");

/** Sets the literal at `path`. A value other box sets read too asks before changing them all. */
export async function setValue(
  slug: string,
  path: readonly string[],
  value: string | number | boolean,
  confirmShared = false,
): Promise<boolean> {
  try {
    const result = await postEdits(slug, [{ path: [...path], value }], {
      confirmShared,
    });
    if (result.ok) {
      return true;
    }
    if (result.shared && result.shared.length > 0) {
      const count = result.shared.length;
      showWarning(`${dotted(path)} is shared`, {
        description: `${String(count)} other box ${count === 1 ? "set reads" : "sets read"} the same value, and would change with it.`,
        action: {
          label: "Change them all",
          onClick: () => {
            void setValue(slug, path, value, true);
          },
        },
      });
      return false;
    }
    showError(
      `Couldn't change ${dotted(path)}`,
      result.rejected?.[0]?.detail ?? "The studio refused the edit.",
    );
    return false;
  } catch (error) {
    showError(`Couldn't change ${dotted(path)}`, error);
    return false;
  }
}

/** Adds a field or list entry, or takes one out. */
export async function applyChange(
  slug: string,
  change: StructuralEdit,
): Promise<boolean> {
  try {
    await postChange(slug, change);
    return true;
  } catch (error) {
    const what =
      change.op === "remove"
        ? "remove"
        : change.op === "asset"
          ? "change"
          : "add";
    showError(`Couldn't ${what} ${dotted(change.path.map(String))}`, error);
    return false;
  }
}

/** Puts an image file where `path` draws from. */
export async function placeAsset(
  slug: string,
  path: readonly string[],
  file: string,
  trim: boolean,
): Promise<boolean> {
  try {
    await putAsset(slug, path, file, trim);
    return true;
  } catch (error) {
    showError(`Couldn't use that image for ${dotted(path)}`, error);
    return false;
  }
}

/** Adds a font file to the frame. */
export async function placeFont(slug: string, font: NewFont): Promise<boolean> {
  try {
    await addFont(slug, font);
    return true;
  } catch (error) {
    showError(`Couldn't add ${font.family}`, error);
    return false;
  }
}

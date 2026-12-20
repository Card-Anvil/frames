/**
 * The frame-kit the window draws with. The canvas, the inspector and the settings call frame-kit's
 * layout code through `kitLayout` and its main entry through `frameKit`, never by importing their
 * values: these hold the app's own frame-kit until a repository whose studio runs its own frame-kit
 * opens, and then that one, loaded from the sidecar (`/api/kit/window.js`, built by
 * `sidecar/kit.ts`). Types still come from the app's frame-kit: the studio API frame-kit declares
 * is what keeps the two in step.
 */
import * as appRoot from "@cardanvil/frame-kit";
import * as appLayout from "@cardanvil/frame-kit/layout";

type Layout = typeof appLayout;
type Root = typeof appRoot;

/** frame-kit's layout code (`@cardanvil/frame-kit/layout`). */
export const kitLayout: Layout = { ...appLayout };
/** frame-kit's main entry (`@cardanvil/frame-kit`). */
export const frameKit: Root = { ...appRoot };

/** A repository's frame-kit, as `/api/kit/window.js` exports it. */
export interface WindowKit {
  readonly layout: Partial<Layout>;
  readonly root: Partial<Root>;
}

/**
 * Draws with `kit`, or with the app's own when none. Anything `kit` lacks is drawn with the app's,
 * so an older frame-kit within the studio API still draws whatever it has.
 */
export function drawWith(kit: WindowKit | null): void {
  Object.assign(kitLayout, appLayout, kit?.layout);
  Object.assign(frameKit, appRoot, kit?.root);
}

/** What `kit` lacks of what the window uses, by name: reported, then drawn with the app's. */
export function missingFrom(kit: WindowKit): string[] {
  return [
    ...Object.keys(appLayout)
      .filter((name) => !(name in kit.layout))
      .map((name) => `layout.${name}`),
    ...Object.keys(appRoot)
      .filter((name) => !(name in kit.root))
      .map((name) => name),
  ];
}

/** Runs the module `code` and returns what it exports. */
export async function importWindowKit(code: string): Promise<WindowKit> {
  // A blob, since the sidecar's routes need its token and import() can't send one.
  const url = URL.createObjectURL(
    new Blob([code], { type: "text/javascript" }),
  );
  try {
    const module = (await import(/* @vite-ignore */ url)) as Partial<WindowKit>;
    if (typeof module.layout !== "object" || typeof module.root !== "object") {
      throw new Error("The repository's frame-kit didn't load as expected.");
    }
    return { layout: module.layout, root: module.root };
  } finally {
    URL.revokeObjectURL(url);
  }
}

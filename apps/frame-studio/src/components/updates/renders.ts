import { getFrame, getFrames } from "#/editor/api/client";
import { renderLayout } from "#/editor/lib/renderLayout";

/** One frame's layout, drawn small. */
export interface LayoutRender {
  /** `slug/layout`, which pairs a render before an update with the one after. */
  readonly key: string;
  readonly frame: string;
  readonly layout: string;
  /** A PNG data URL; null when the layout has no art, or it couldn't be drawn. */
  readonly url: string | null;
}

/** Every frame's layouts, as the studio has them loaded now. */
export async function renderFrames(): Promise<LayoutRender[]> {
  const renders: LayoutRender[] = [];
  for (const summary of await getFrames()) {
    const payload = await getFrame(summary.slug);
    const layouts = [
      ...new Set(
        payload.slots
          .filter((slot) => slot.variant === null)
          .map((slot) => slot.layout),
      ),
    ].sort();
    for (const layout of layouts) {
      renders.push({
        key: `${summary.slug}/${layout}`,
        frame: summary.name,
        layout,
        url: await renderLayout(payload, layout).catch(() => null),
      });
    }
  }
  return renders;
}

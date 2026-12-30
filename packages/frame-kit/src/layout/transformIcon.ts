import { TRANSFORM_ICON_NAMES } from "../authoring/transformIcon.js";
import {
  DFC_ICON_EFFECTS,
  type DfcIconEffect,
  type FrameAssets,
} from "../schema/frameAssets.js";

const isTransformIconEffect = (effect: string): effect is DfcIconEffect =>
  (DFC_ICON_EFFECTS as readonly string[]).includes(effect);

/**
 * The transform icon to draw on a face with `assets`.
 *
 * The one the `transformIcon` setting names, where the face has it. Otherwise
 * the card's own: whichever icon its `frame_effects` name, and the triangle
 * (`convertdfc`) where they name none, as most transform cards' don't. A layout
 * with no set of icons has its single `dfcIcon`.
 *
 * @param frameEffects - The card's `frame_effects`
 * @param chosen - The `transformIcon` setting. Anything but an icon's name,
 *   "Automatic" included, leaves the choice to the card.
 */
export function resolveTransformIcon(
  assets: Pick<FrameAssets, "dfcIcon" | "dfcIconSet">,
  frameEffects: readonly string[] | undefined,
  chosen?: unknown,
): string | undefined {
  const picked = DFC_ICON_EFFECTS.find(
    (effect) => TRANSFORM_ICON_NAMES[effect] === chosen,
  );
  const printed = frameEffects?.find(isTransformIconEffect);
  return (
    (picked && assets.dfcIconSet?.[picked]) ??
    (printed && assets.dfcIconSet?.[printed]) ??
    assets.dfcIconSet?.convertdfc ??
    assets.dfcIcon
  );
}

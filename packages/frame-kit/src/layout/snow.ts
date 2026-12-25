import { omit } from "../authoring/omit.js";
import type { FrameAssets } from "../schema/frameAssets.js";

/**
 * Whether a type line is a snow card's: "Snow" is one of its supertypes, so it
 * comes before the dash. Scryfall marks printings in the snow frame with a
 * `snow` frame effect, but leaves some out; the type line never does.
 */
export function isSnowCard(typeLine: string): boolean {
  const [supertypes = ""] = typeLine.split("—");
  return /\bsnow\b/i.test(supertypes);
}

/**
 * Whether a face is drawn in snow frames: it is a snow card's, the setting is
 * on, and `assets` has snow frames to draw it in. This is what a `snow`
 * condition matches (see `OverrideState`).
 *
 * @param typeLine - The type line of the face being drawn
 * @param useSnowFrame - The `useSnowFrame` setting
 */
export function usesSnowFrames(
  assets: FrameAssets,
  typeLine: string,
  useSnowFrame = true,
): boolean {
  return (
    useSnowFrame &&
    (assets.snow !== undefined || assets.snowLand !== undefined) &&
    isSnowCard(typeLine)
  );
}

/**
 * The frame art to draw a card with: `assets`, and for a snow card its `snow`,
 * `snowLand` and `snowPt` art in place of `base`, `land` and `pt`, color by
 * color, and so for a basic land's mana symbol and a token's name bar. A color
 * with no snow frame keeps its ordinary one.
 *
 * A snow enchantment prints in the snow frame rather than the starry one, so
 * the nyx frames, crown insert and token name bar are left out as well.
 *
 * Call it before anything reads the assets: everything after that draws a snow
 * card as it draws any other.
 *
 * @param typeLine - The type line of the face being drawn
 * @param useSnowFrame - The `useSnowFrame` setting
 */
export function withSnowFrames(
  assets: FrameAssets,
  typeLine: string,
  useSnowFrame = true,
): FrameAssets {
  if (!usesSnowFrames(assets, typeLine, useSnowFrame)) {
    return assets;
  }
  const { nyx: _nyx, crown, ...rest } = assets;
  const { nyxInsert: _insert, nyxInsertUb: _insertUb, ...crowns } = crown ?? {};
  return {
    ...(assets.snowTokenTitle
      ? {
          ...omit(rest, ["tokenTitlePair", "tokenTitleNyx"]),
          tokenTitle: { ...assets.tokenTitle, ...assets.snowTokenTitle },
        }
      : rest),
    base: { ...assets.base, ...assets.snow },
    ...((assets.land ?? assets.snowLand) && {
      land: { ...assets.land, ...assets.snowLand },
    }),
    ...(assets.snowPt && { pt: { ...assets.pt, ...assets.snowPt } }),
    ...(assets.snowBasicLandMark && {
      basicLandMark: { ...assets.basicLandMark, ...assets.snowBasicLandMark },
    }),
    ...(crown && { crown: crowns }),
  };
}

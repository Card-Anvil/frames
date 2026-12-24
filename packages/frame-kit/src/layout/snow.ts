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
 * The frame art to draw a card with: `assets`, and for a snow card its `snow`
 * and `snowLand` frames in place of `base` and `land`, color by color. A color
 * with no snow frame keeps its ordinary one.
 *
 * A snow enchantment prints in the snow frame rather than the starry one, so
 * the nyx frames and crown insert are left out as well.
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
  if (
    !useSnowFrame ||
    (assets.snow === undefined && assets.snowLand === undefined) ||
    !isSnowCard(typeLine)
  ) {
    return assets;
  }
  const { nyx: _nyx, crown, ...rest } = assets;
  const { nyxInsert: _insert, nyxInsertUb: _insertUb, ...crowns } = crown ?? {};
  return {
    ...rest,
    base: { ...assets.base, ...assets.snow },
    ...((assets.land ?? assets.snowLand) && {
      land: { ...assets.land, ...assets.snowLand },
    }),
    ...(crown && { crown: crowns }),
  };
}

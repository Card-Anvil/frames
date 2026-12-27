import {
  CardBoxes,
  CollectorInfoBox,
  LayoutConfig,
  LayoutMasks,
  TemplateSettingsConfig,
  TintedImage,
  withCollectorInfoDefaults,
} from "@cardanvil/frame-kit";

import { inEveryColor, movedBy } from "../sheet";
import greenGem from "./gems/green.png";
import redGem from "./gems/red.png";
import silverGem from "./gems/silver.png";

// Vanguards: the characters players had beside them, each changing its player's
// hand size and starting life. Everything here is measured from averages of the
// real ones: the 32 printed from 1997 to 1999, and 42 of Magic Online's avatars.
//
// Print has them oversized, as the Oversized frame does. As with planes and
// schemes, this frame draws them just as large on its sheet, and only where the
// card is on the sheet differs.

/**
 * The two frames vanguards have: the gold one they were printed in, and the
 * purple one of Magic Online's avatars, looked up by this name in the frame's
 * `alternateLayouts`. The printed one has a jewel at its foot, in a color for
 * each of the four sets of eight they came in.
 */
export const vanguardStyleSettings = {
  vanguardStyle: {
    type: "select",
    label: "Vanguard Style",
    helperText: "The printed frame, or the one Magic Online's avatars have.",
    defaultValue: "Printed",
    options: ["Printed", "Magic Online"],
  },
  gemColor: {
    type: "select",
    label: "Gem Color",
    helperText:
      "The jewel at the foot of the printed frame. Each set of eight printed had its own.",
    defaultValue: "Blue",
    options: ["Blue", "Silver", "Red", "Green"],
  },
} as const satisfies TemplateSettingsConfig;

const centeredOn = (middle: number, width: number) => ({
  x: middle - width / 2,
  width,
  textAlign: "center" as const,
});

/** A vanguard's frame on a sheet, and its masks there. */
export interface VanguardArt {
  frame: string;
  masks: LayoutMasks;
}

const vanguard = (
  { frame, masks }: VanguardArt,
  boxes: CardBoxes,
  collectorInfo: CollectorInfoBox,
): LayoutConfig => ({
  ...withCollectorInfoDefaults(
    { boxes, frameAssets: { base: inEveryColor(frame) }, masks },
    collectorInfo,
  ),
  // No vanguard has a set symbol.
  disabledFields: ["setSymbol"],
});

/** The other jewels, drawn over the blue one the frame's art has. */
const gems: readonly TintedImage[] = [
  { gemColor: "Silver", src: silverGem, color: "#c9c4c6" },
  { gemColor: "Red", src: redGem, color: "#7c1d33" },
  { gemColor: "Green", src: greenGem, color: "#2f6b3a" },
].map(({ gemColor, src, color }) => ({
  src,
  x: 1562,
  y: 3973,
  color,
  keepColors: true,
  when: { settings: { gemColor } },
}));

/** Names, types and numbers are in one font on a printed vanguard. */
const FRIZ = { fontFamily: "Fritz Quadrata", fontWeight: "normal" } as const;

/** The middle of the text box, and of all that is set in and under it. */
const MIDDLE = 1632;

/** The two numbers, each in the middle of its disc. */
const number = (middle: number) => ({
  ...centeredOn(middle, 190),
  y: 3618,
  height: 190,
  fontSize: 90,
  ...FRIZ,
});

const printed = (from: VanguardArt): LayoutConfig => ({
  ...vanguard(
    from,
    {
      art: { x: 528, y: 578, width: 2186, height: 1951 },
      // No vanguard has a cost. One a card is given goes at the end of its name
      // bar.
      mana: { x: 1500, y: 400, width: 1000, height: 172, fontSize: 55 },
      title: {
        ...centeredOn(1622, 1850),
        y: 365,
        height: 200,
        fontSize: 139,
        stretch: 1.43,
        ...FRIZ,
      },
      type: {
        // Printed 1640 across. A line set in the middle is centered on the room
        // left of a set symbol, which there is even with none.
        ...centeredOn(1674, 1700),
        y: 2571,
        height: 140,
        fontSize: 75.5,
        stretch: 1.06,
        ...FRIZ,
      },
      setSymbol: { x: 2350, y: 2590, width: 250, height: 90 },
      // The rules are bold, and centered above the flavor text.
      rules: {
        ...centeredOn(MIDDLE, 2130),
        y: 2781,
        height: 430,
        fontSize: 76,
        lineSpacing: 1.19,
        fontFamily: "Plantin MT Pro Bold",
      },
      flavor: {
        x: 788,
        y: 3210,
        width: 1665,
        height: 636,
        fontSize: 54.5,
        lineSpacing: 1.48,
        justify: true,
      },
      handModifier: number(582),
      lifeModifier: number(2657),
    },
    {
      ...centeredOn(MIDDLE, 1700),
      y: 3857,
      height: 130,
      // Lines are as far apart as this makes them, whatever size each is.
      fontSize: 43,
      color: "black",
      letterSpacing: 0,
      // Printed on the scroll, which the border's color never reaches.
      overrides: [],
      lines: [
        {
          elements: [{ type: "artist", prefix: "Illus. " }],
          fontSizeMultiplier: 1.16,
          fontFamily: "Plantin MT Pro",
          align: "center",
        },
        {
          elements: [
            { type: "cardNumber", spacingAfter: 22 },
            { type: "setCode", spacingAfter: 22 },
            { type: "language", spacingAfter: 40 },
            { type: "creatorName" },
          ],
          fontFamily: "Plantin MT Pro",
          fontSizeMultiplier: 0.81,
          align: "center",
        },
      ],
    },
  ),
  tintedImages: gems,
  templateSettings: vanguardStyleSettings,
});

/** Magic Online's fonts for a name and type line, a little wide. */
const MATRIX = { fontFamily: "Matrix", stretch: 1.08 } as const;

const magicOnline = (from: VanguardArt): LayoutConfig =>
  vanguard(
    from,
    {
      // A few px under the frame all round: its window ends softly at y 2531.
      art: { x: 484, y: 638, width: 2296, height: 1896 },
      mana: { x: 1560, y: 395, width: 1100, height: 172, fontSize: 55 },
      title: {
        x: 622,
        y: 364,
        width: 2040,
        height: 206,
        fontSize: 100,
        ...MATRIX,
      },
      type: {
        x: 489,
        y: 2570,
        width: 2280,
        height: 180,
        fontSize: 100,
        ...MATRIX,
      },
      setSymbol: { x: 2440, y: 2584, width: 300, height: 124 },
      rules: {
        x: 540,
        y: 2830,
        width: 2170,
        height: 940,
        fontSize: 87,
        lineSpacing: 1.13,
      },
      handModifier: {
        ...centeredOn(948, 330),
        y: 3860,
        height: 180,
        fontSize: 100,
        fontFamily: "Matrix",
      },
      lifeModifier: {
        ...centeredOn(2318, 330),
        y: 3860,
        height: 180,
        fontSize: 100,
        fontFamily: "Matrix",
      },
    },
    {
      ...centeredOn(MIDDLE, 860),
      y: 4004,
      height: 110,
      fontSize: 40.5,
      color: "white",
      letterSpacing: 0,
      lines: [
        {
          elements: [
            {
              type: "artistSymbol",
              useManaFont: true,
              manaSymbol: "a",
              spacingAfter: 16,
            },
            { type: "artist" },
          ],
          fontFamily: "Noto Sans",
          align: "center",
        },
        {
          elements: [
            { type: "cardNumber", spacingAfter: 16 },
            { type: "setCode", spacingAfter: 16 },
            { type: "language", spacingAfter: 26 },
            { type: "creatorName" },
          ],
          fontFamily: "Noto Sans",
          fontSizeMultiplier: 0.75,
          align: "center",
        },
      ],
    },
  );

/**
 * The vanguard layouts of a frame with vanguard art of its own, drawn `y` px
 * below where M15's is on the sheet: the printed one, which has the settings,
 * and the one its style names.
 */
export function vanguardLayouts(
  art: { printed: VanguardArt; magicOnline: VanguardArt },
  y = 0,
): { vanguard: LayoutConfig; magicOnline: LayoutConfig } {
  const moved = (config: LayoutConfig): LayoutConfig => ({
    ...config,
    boxes: movedBy(y, config.boxes),
    ...(config.tintedImages && {
      tintedImages: config.tintedImages.map((image) => ({
        ...image,
        y: image.y + y,
      })),
    }),
  });
  return {
    vanguard: moved(printed(art.printed)),
    magicOnline: moved(magicOnline(art.magicOnline)),
  };
}

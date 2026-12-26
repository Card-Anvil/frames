import {
  CardBoxes,
  CollectorInfoBox,
  FRAME_COLORS,
  LayoutConfig,
  LayoutMasks,
  TemplateSettingsConfig,
  withCollectorInfoDefaults,
} from "@cardanvil/frame-kit";

// Planes and phenomena, which are read with the card turned a quarter turn
// clockwise. Everything here is measured on the sheet lying on its side, 4440
// wide and 3264 tall, from the average of 86 printed planes in the original
// frame and 40 in the Doctor Who one. The images are drawn on the upright
// sheet, as every frame's are.
//
// Print has them oversized, as the Oversized frame does. An ordinary card is so
// nearly the same shape that this frame draws them just as large on its sheet,
// for a plane at 63 x 88 mm. Only where the card is on the sheet differs.

/**
 * The frames planes are printed in: the bronze vines they have had since
 * Planechase, and the silver ones of the Doctor Who planes, looked up in the
 * frame's `alternateLayouts` by this setting's name.
 */
export const planarStyleSettings = {
  useUniversesBeyondPlanes: {
    type: "boolean",
    label: "Use Universes Beyond Plane Frames",
    helperText: "The silver frame the Doctor Who planes are printed in.",
    defaultValue: false,
  },
} as const satisfies TemplateSettingsConfig;

/** One frame for every color: a plane has none. */
const inEveryColor = (image: string) =>
  Object.fromEntries(FRAME_COLORS.map((color) => [color, image]));

/** The middle of the frame, which its name and type line are centered on. */
const MIDDLE = 2220;
const centered = (width: number) => ({ x: MIDDLE - width / 2, width });

const boxes: CardBoxes = {
  rotation: 90,
  // Everything inside the border: the art runs behind the bars and text box.
  art: { x: 239, y: 262, width: 3964, height: 2708 },
  // No plane has a cost. One a card is given goes at the end of its name bar.
  mana: { x: 3019, y: 336, width: 900, height: 172, fontSize: 55 },
  title: {
    ...centered(3300),
    y: 338,
    height: 172,
    fontSize: 101,
    textAlign: "center",
  },
  type: {
    ...centered(1980),
    y: 2119,
    height: 144,
    fontSize: 77,
    textAlign: "center",
  },
  setSymbol: { x: 3207, y: 2150, width: 200, height: 108, align: "center" },
  abilities: { x: 625, y: 2275, width: 3230, height: 610, fontSize: 76 },
};

const collectorInfo: CollectorInfoBox = {
  ...centered(1980),
  y: 2914,
  height: 122,
  fontSize: 38,
  color: "white",
  letterSpacing: 5.7,
  textAlign: "center",
  turned: true,
  // The artist over the number, centered between the frame's two feet.
  lines: [
    {
      elements: [
        {
          type: "artistSymbol",
          useManaFont: true,
          manaSymbol: "a",
          fontSizeMultiplier: 1.24,
        },
        { type: "artist", fontSizeMultiplier: 1.1, letterSpacing: 0 },
      ],
      align: "center",
      spacing: 8,
    },
    {
      elements: [
        { type: "cardNumber", spacingAfter: 22 },
        { type: "setCode", spacingAfter: 16 },
        {
          type: "separator",
          useManaFont: true,
          manaSymbol: "•",
          fontSizeMultiplierDot: 1.9,
          fontSizeMultiplierStar: 1.4,
          yOffsetDot: 4,
          yOffsetStar: 15,
          spacingAfter: 8,
        },
        { type: "language", spacingAfter: 40 },
        { type: "creatorName" },
      ],
      align: "center",
      spacing: 8,
    },
  ],
};

/** The chaos symbol is set where print has it, and the ability beside it. */
const planarConfig = {
  textPaddingX: 250,
  staticTextPaddingX: 0,
  symbol: { x: 104, width: 193 },
} as const;

const spacing = {
  lineHeight: 1.3,
  paragraph: 0.35,
  section: { above: 1, below: 0.5 },
  marked: { above: 0.7, below: 0.5 },
  lastBelow: 0.7,
} as const;

/** A plane's frame on a sheet, and its masks there. */
export interface PlanarArt {
  frame: string;
  masks: LayoutMasks;
}

const original = ({ frame, masks }: PlanarArt): LayoutConfig => ({
  ...withCollectorInfoDefaults(
    {
      boxes,
      frameAssets: { base: inEveryColor(frame) },
      masks,
      sectionConfig: { spacing },
      planarConfig: {
        ...planarConfig,
        bandBacking: { color: "black", opacity: 0.25 },
      },
    },
    collectorInfo,
  ),
  templateSettings: planarStyleSettings,
});

const universesBeyond = ({ frame, masks }: PlanarArt): LayoutConfig =>
  withCollectorInfoDefaults(
    {
      boxes: {
        ...boxes,
        art: { x: 259, y: 282, width: 3923, height: 2692 },
        type: { ...boxes.type, y: 2099 },
        setSymbol: { ...boxes.setSymbol, x: 3148, y: 2128 },
        abilities: { x: 633, y: 2275, width: 3172, height: 668, fontSize: 80 },
      },
      frameAssets: { base: inEveryColor(frame) },
      masks,
      sectionConfig: {
        spacing: {
          ...spacing,
          section: { above: 0.65, below: 0.5 },
          marked: { above: 0.65, below: 0.5 },
          lastBelow: 0.85,
        },
      },
      planarConfig: {
        ...planarConfig,
        bandBacking: { color: "black", opacity: 0.29 },
      },
    },
    {
      ...collectorInfo,
      // One line, from the text box's left edge.
      x: 566,
      y: 2979,
      width: 3300,
      height: 62,
      textAlign: "left",
      lines: [
        {
          elements: [
            { type: "cardNumber", spacingAfter: 22 },
            { type: "setCode", spacingAfter: 16 },
            {
              type: "separator",
              useManaFont: true,
              manaSymbol: "•",
              fontSizeMultiplierDot: 1.9,
              fontSizeMultiplierStar: 1.4,
              yOffsetDot: 4,
              yOffsetStar: 15,
              spacingAfter: 8,
            },
            { type: "language", spacingAfter: 26 },
            {
              type: "artistSymbol",
              useManaFont: true,
              manaSymbol: "a",
              fontSizeMultiplier: 1.24,
            },
            {
              type: "artist",
              fontSizeMultiplier: 1.1,
              letterSpacing: 0,
              spacingAfter: 60,
            },
            { type: "creatorName" },
          ],
          spacing: 8,
        },
      ],
    },
  );

/** A set of boxes moved `x` px along the turned sheet. */
const movedBy = (x: number, set: CardBoxes): CardBoxes =>
  Object.fromEntries(
    Object.entries(set).map(([name, box]) => [
      name,
      typeof box === "object" ? { ...box, x: box.x + x } : box,
    ]),
  ) as CardBoxes;

/**
 * The planar layouts of a frame with plane art of its own, drawn `x` px right
 * of where M15's is on the turned sheet: the original, which has the setting,
 * and the one the setting names.
 */
export function planarLayouts(
  art: { original: PlanarArt; universesBeyond: PlanarArt },
  x = 0,
): { planar: LayoutConfig; useUniversesBeyondPlanes: LayoutConfig } {
  const moved = (config: LayoutConfig): LayoutConfig => ({
    ...config,
    boxes: movedBy(x, config.boxes),
  });
  return {
    planar: moved(original(art.original)),
    useUniversesBeyondPlanes: moved(universesBeyond(art.universesBeyond)),
  };
}

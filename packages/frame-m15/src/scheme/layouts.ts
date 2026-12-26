import {
  CardBoxes,
  CollectorInfoBox,
  FRAME_COLORS,
  LayoutConfig,
  LayoutMasks,
  TemplateSettingsConfig,
  withCollectorInfoDefaults,
} from "@cardanvil/frame-kit";

// Schemes, Archenemy's cards. Everything here is measured from averages of the
// printed ones: 50 in the original frame, 20 in the Nicol Bolas one and 38 in
// the Duskmourn one.
//
// Print has them oversized, as the Oversized frame does. As with planes, an
// ordinary card is so nearly the same shape that this frame draws them just as
// large on its sheet, and only where the card is on the sheet differs.

/**
 * The frames schemes are printed in: the clawed one of Archenemy (2010), the
 * golden horns of Archenemy: Nicol Bolas (2017), and the art to the card's edge
 * of Duskmourn's (2024). All but the first are looked up by these names in the
 * frame's `alternateLayouts`.
 */
export const schemeStyleSettings = {
  schemeStyle: {
    type: "select",
    label: "Scheme Style",
    helperText: "The set of schemes whose frame the card has.",
    defaultValue: "Archenemy",
    options: ["Archenemy", "Nicol Bolas", "Duskmourn"],
  },
} as const satisfies TemplateSettingsConfig;

/** One frame for every color: a scheme has none. */
const inEveryColor = (image: string) =>
  Object.fromEntries(FRAME_COLORS.map((color) => [color, image]));

/** The middle of the card, which its name is centered on. */
const MIDDLE = 1632;
const centered = (width: number) => ({ x: MIDDLE - width / 2, width });

/**
 * Where the art is, in every style: styles share it, so that changing one keeps
 * the art in place. The clawed frame has it to its foot, behind the stone.
 */
const art = { x: 274, y: 235, width: 2717, height: 3897 };

const artist = [
  {
    type: "artistSymbol",
    useManaFont: true,
    manaSymbol: "a",
    fontSizeMultiplier: 1.24,
  },
  { type: "artist", fontSizeMultiplier: 1.1, letterSpacing: 0 },
] as const;

/** The long paintbrush cards had before 2015. */
const oldArtist = [
  {
    type: "artistSymbol",
    useManaFont: true,
    manaSymbol: "þ",
    fontSizeMultiplier: 1.46,
    letterSpacing: 0,
    spacingAfter: 22,
  },
  { type: "artist", fontSizeMultiplier: 1.58, letterSpacing: 0 },
] as const;

const separator = {
  type: "separator",
  useManaFont: true,
  manaSymbol: "•",
  fontSizeMultiplierDot: 1.9,
  fontSizeMultiplierStar: 1.4,
  yOffsetDot: 4,
  yOffsetStar: 15,
  spacingAfter: 8,
} as const;

const number = [
  { type: "cardNumber", spacingAfter: 22 },
  { type: "setCode", spacingAfter: 16 },
  separator,
] as const;

/** A scheme's frame on a sheet, and its masks there. */
export interface SchemeArt {
  frame: string;
  masks: LayoutMasks;
}

const scheme = (
  { frame, masks }: SchemeArt,
  boxes: CardBoxes,
  collectorInfo: CollectorInfoBox,
): LayoutConfig =>
  withCollectorInfoDefaults(
    { boxes, frameAssets: { base: inEveryColor(frame) }, masks },
    collectorInfo,
  );

const archenemy = (from: SchemeArt): LayoutConfig => ({
  ...scheme(
    from,
    {
      art,
      // No scheme has a cost. One a card is given goes at the end of its name bar.
      mana: { x: 1500, y: 407, width: 1020, height: 172, fontSize: 55 },
      title: {
        ...centered(1900),
        y: 414,
        height: 172,
        fontSize: 88.5,
        textAlign: "center",
      },
      type: { x: 626, y: 2867, width: 1700, height: 144, fontSize: 72.5 },
      setSymbol: { x: 2327, y: 2863, width: 300, height: 134 },
      rules: { x: 640, y: 3064, width: 1984, height: 805, fontSize: 79.5 },
    },
    {
      ...centered(1500),
      y: 3966,
      height: 160,
      fontSize: 36,
      color: "white",
      letterSpacing: 5,
      textAlign: "center",
      // Printed on the stone, which the border's color never reaches.
      overrides: [],
      lines: [
        { elements: [...oldArtist], align: "center", spacing: 8 },
        {
          elements: [
            ...number,
            { type: "language", spacingAfter: 40 },
            { type: "creatorName" },
          ],
          align: "center",
          spacing: 8,
        },
      ],
    },
  ),
  templateSettings: schemeStyleSettings,
});

const nicolBolas = (from: SchemeArt): LayoutConfig =>
  scheme(
    from,
    {
      art,
      mana: { x: 1500, y: 424, width: 1060, height: 172, fontSize: 55 },
      title: {
        ...centered(1860),
        y: 435,
        height: 172,
        fontSize: 105,
        textAlign: "center",
      },
      type: { x: 613, y: 2839, width: 1700, height: 144, fontSize: 86 },
      setSymbol: { x: 2355, y: 2840, width: 300, height: 130 },
      rules: { x: 613, y: 3056, width: 2030, height: 790, fontSize: 87 },
    },
    {
      ...centered(1900),
      y: 4020,
      height: 100,
      fontSize: 49,
      color: "white",
      letterSpacing: 7.3,
      textAlign: "center",
      lines: [
        {
          elements: [
            ...number,
            { type: "language", spacingAfter: 60 },
            ...artist,
          ],
          align: "center",
          spacing: 8,
        },
        {
          elements: [{ type: "creatorName" }],
          align: "center",
          spacing: 8,
        },
      ],
    },
  );

const duskmourn = (from: SchemeArt): LayoutConfig =>
  scheme(
    from,
    {
      art,
      mana: { x: 1620, y: 401, width: 1130, height: 172, fontSize: 55 },
      title: {
        ...centered(2180),
        y: 410,
        height: 172,
        fontSize: 96,
        textAlign: "center",
      },
      type: { x: 508, y: 2834, width: 1900, height: 144, fontSize: 83.5 },
      setSymbol: { x: 2464, y: 2853, width: 300, height: 115 },
      rules: { x: 508, y: 3040, width: 2262, height: 1022, fontSize: 85.5 },
    },
    {
      // One line, as wide as the text box.
      x: 466,
      y: 4128,
      width: 2330,
      height: 62,
      fontSize: 37,
      color: "white",
      letterSpacing: 5.5,
      lines: [
        {
          elements: [
            ...number,
            { type: "language", spacingAfter: 26 },
            ...artist,
            { type: "creatorName" },
          ],
          spacing: 8,
        },
      ],
    },
  );

/** A set of boxes moved `y` px down the sheet. */
const movedBy = (y: number, set: CardBoxes): CardBoxes =>
  Object.fromEntries(
    Object.entries(set).map(([name, box]) => [
      name,
      typeof box === "object" ? { ...box, y: box.y + y } : box,
    ]),
  ) as CardBoxes;

/**
 * The scheme layouts of a frame with scheme art of its own, drawn `y` px below
 * where M15's is on the sheet: the original, which has the setting, and the ones
 * the setting names.
 */
export function schemeLayouts(
  art: { archenemy: SchemeArt; nicolBolas: SchemeArt; duskmourn: SchemeArt },
  y = 0,
): {
  scheme: LayoutConfig;
  nicolBolas: LayoutConfig;
  duskmourn: LayoutConfig;
} {
  const moved = (config: LayoutConfig): LayoutConfig => ({
    ...config,
    boxes: movedBy(y, config.boxes),
  });
  return {
    scheme: moved(archenemy(art.archenemy)),
    nicolBolas: moved(nicolBolas(art.nicolBolas)),
    duskmourn: moved(duskmourn(art.duskmourn)),
  };
}

import type {
  FrameColor,
  FrameRef,
  LayoutMasks,
} from "../schema/frameAssets.js";
// Types only: the resolver imports this module's colour helpers.
import type { ResolvedSectionColors, SectionColor } from "./sectionColors.js";

/**
 * The subset of Proxyshop's `LAYERS` enum the frame logic needs: canonical
 * colour letters plus the identity labels. Mirrors Card Anvil's
 * `utils/frameLogic.ts`, which is where the card-parsing half still lives.
 */
export const LAYERS = {
  WHITE: "W",
  BLUE: "U",
  BLACK: "B",
  RED: "R",
  GREEN: "G",
  ARTIFACT: "Artifact",
  COLORLESS: "Colorless",
  LAND: "Land",
  GOLD: "Gold",
  VEHICLE: "Vehicle",
  HYBRID: "Hybrid",
} as const;

/** WUBRG in canonical order, which every multi-colour string is sorted into. */
export const COLOR_ORDER = ["W", "U", "B", "R", "G"] as const;

/** The five colour letters, for checking a string is made of them. */
export const COLOR_LETTERS: ReadonlySet<string> = new Set<string>(COLOR_ORDER);

/**
 * Two- and three-colour combinations in the order cards print them: allied
 * pairs then enemy pairs, shards then wedges. Mirrors Card Anvil's
 * `frameLogic.ts` lookup.
 */
const PRINTED_ORDERS = [
  "WU",
  "UB",
  "BR",
  "RG",
  "GW",
  "WB",
  "BG",
  "GU",
  "UR",
  "RW",
  "GWU",
  "WUB",
  "UBR",
  "BRG",
  "RGW",
  "WBG",
  "URW",
  "BGU",
  "RWB",
  "GUR",
] as const;

const sortedKey = (colors: string): string =>
  Array.from(colors).sort().join("");

const PRINTED_ORDER_BY_KEY = new Map<string, string>(
  PRINTED_ORDERS.map((combo) => [sortedKey(combo), combo]),
);

/**
 * Two or three colours in the order cards print them (`UW` → `WU`, `UGW` →
 * `GWU`); anything else as it came.
 */
export function printedColorOrder(colors: string): string {
  return PRINTED_ORDER_BY_KEY.get(sortedKey(colors)) ?? colors;
}

/**
 * What the frame logic concluded about a card, before any art is chosen.
 *
 * This is the seam between parsing a card and picking its frame: Card Anvil
 * derives it from a Scryfall card, and the studio builds it from a colour
 * picker, but both feed the same selection below.
 */
export interface FrameDetails {
  /** Drives the base frame: a colour, `Artifact`, `Land`, `Gold`… */
  background: string;
  /** Colours the pinlines and text box. */
  pinlines: string;
  /** Colours the name and type boxes. */
  twins: string;
  /** The card's colour identity; what a land's base frame uses. */
  identity: string;
  isColorless: boolean;
  isHybrid: boolean;
  /**
   * A devoid card's colour on a layout with devoid frames: a colour letter,
   * `Gold`, or a pair (`GU`) for a card only hybrid mana gives two colours,
   * which halves the frame between them. Left out for every other card.
   */
  devoid?: string;
}

/**
 * Which set of frame art a card draws from. Lands use `land`, enchantments
 * `nyx` when nyx borders are on, everything else the plain colour frames.
 */
export type FrameFamily = "normal" | "land" | "nyx";

/** A mask that recolours one section of the frame. */
export type OverlayMaskName =
  | "pinlines"
  | "rules"
  | "titleAndType"
  | "title"
  | "rightHalf"
  | "rulesRight"
  | "adventureRules"
  | "adventureRulesRight"
  | "adventureTitleAndType"
  | "wings";

export interface FrameOverlay {
  frame: FrameRef;
  mask: OverlayMaskName;
  /** Applied after the primary mask. */
  secondaryMask?: "rightHalf";
  /** Blend RGB only, keeping the existing alpha. */
  preserveAlpha?: boolean;
}

export interface FrameLayers {
  baseFrame: FrameRef;
  overlays?: FrameOverlay[];
}

/** Whether two refs point at the same family and colour. */
function sameRef(a: FrameRef, b: FrameRef): boolean {
  return a.family === b.family && a.color === b.color;
}

/** Maps a `LAYERS` value to a single frame colour token. */
export function colorToken(value: string): FrameColor {
  switch (value) {
    case LAYERS.WHITE:
      return "w";
    case LAYERS.BLUE:
      return "u";
    case LAYERS.BLACK:
      return "b";
    case LAYERS.RED:
      return "r";
    case LAYERS.GREEN:
      return "g";
    case LAYERS.ARTIFACT:
      return "a";
    case LAYERS.COLORLESS:
      return "c";
    case LAYERS.LAND:
      return "l";
    case LAYERS.VEHICLE:
      return "v";
    case LAYERS.GOLD:
      return "m";
    case "":
      return "c";
    default:
      // Three or more colours share the gold frame.
      return "m";
  }
}

/** Splits a two-colour combo like `WU`, or `null` if it is not one. */
export function splitTwoColor(value: string): [FrameColor, FrameColor] | null {
  const [first, second] = value;
  if (
    value.length === 2 &&
    first !== undefined &&
    second !== undefined &&
    COLOR_LETTERS.has(first) &&
    COLOR_LETTERS.has(second)
  ) {
    return [
      first.toLowerCase() as FrameColor,
      second.toLowerCase() as FrameColor,
    ];
  }
  return null;
}

/**
 * A card's pinline colours, left to right, as a `pinlines` render condition
 * matches them: a two-colour pair's two colours (`WU` -> `["w", "u"]`), or
 * the one token anything else is (`B` -> `["b"]`, three colours or `Gold` ->
 * `["m"]`, `Artifact` -> `["a"]`).
 *
 * @param pinlines - `FrameDetails.pinlines`
 */
export function pinlineColors(pinlines: string): FrameColor[] {
  return splitTwoColor(pinlines) ?? [colorToken(pinlines)];
}

/**
 * The ref for a colour within a family.
 *
 * Families do not all carry every colour, and the fallbacks are deliberate:
 * nyx has no vehicle frame, and a land that is not one of WUBRG or gold falls
 * back to the colourless land in the base family.
 */
export function makeFamilyRef(
  color: FrameColor | "c2",
  family: FrameFamily,
): FrameRef {
  if (family === "normal") {
    return { family: "base", color };
  }
  if (family === "nyx") {
    switch (color) {
      case "w":
      case "u":
      case "b":
      case "r":
      case "g":
      case "m":
      case "a":
      case "c":
      case "l":
        return { family: "nyx", color };
      case "v":
        return { family: "nyx", color: "a" }; // there is no nyx vehicle frame
      default:
        return { family: "nyx", color: "c" };
    }
  }
  switch (color) {
    case "w":
    case "u":
    case "b":
    case "r":
    case "g":
    case "m":
      return { family: "land", color };
    default:
      // a / c / l / v / c2 → the colourless land, which lives in `base`.
      return { family: "base", color: "l" };
  }
}

/** The family a type line implies. */
export function frameFamily(
  typeLine: string,
  useNyxBorder = true,
): FrameFamily {
  const lower = typeLine.toLowerCase();
  if (lower.includes("enchantment") && useNyxBorder) {
    return "nyx";
  }
  return lower.includes("land") ? "land" : "normal";
}

/**
 * The overlays colouring one masked section. Two colours: the left runs the
 * full width and the right is masked to its half. One colour: nothing when
 * it is the base frame's already. A halved base has no one `baseRef`.
 */
function maskOverlays(
  color: SectionColor,
  mask: "pinlines" | "rules" | "titleAndType",
  family: FrameFamily,
  baseRef: FrameRef | undefined,
): FrameOverlay[] {
  if (typeof color !== "string") {
    return [
      { frame: makeFamilyRef(color[0], family), mask, preserveAlpha: true },
      {
        frame: makeFamilyRef(color[1], family),
        mask,
        secondaryMask: "rightHalf",
        preserveAlpha: true,
      },
    ];
  }
  const ref = makeFamilyRef(color, family);
  return baseRef !== undefined && sameRef(ref, baseRef)
    ? []
    : [{ frame: ref, mask, preserveAlpha: true }];
}

/**
 * The masks an overlay is drawn through on a layout with `masks`: its own,
 * but for a text box's second colour, which fades in through the layout's
 * `rulesRight` where it has one.
 */
export function overlayMasks(
  { mask, secondaryMask }: Pick<FrameOverlay, "mask" | "secondaryMask">,
  masks: LayoutMasks | undefined,
): Pick<FrameOverlay, "mask" | "secondaryMask"> {
  return mask === "rules" && secondaryMask && masks?.rulesRight
    ? { mask: "rulesRight" }
    : { mask, ...(secondaryMask && { secondaryMask }) };
}

/**
 * Section overlays that recolour pinlines, text box and twins: the pinlines
 * and text box in the pinline colours, the twins in theirs, unless the
 * layout's `sectionColors` decided otherwise.
 */
function buildSectionOverlays(
  details: FrameDetails,
  family: FrameFamily,
  baseRef: FrameRef | undefined,
  sectionColors: ResolvedSectionColors,
): FrameOverlay[] {
  const pinlines =
    splitTwoColor(details.pinlines) ?? colorToken(details.pinlines);
  // The border follows the background, which the base frame already supplies.
  return [
    ...maskOverlays(
      sectionColors.pinlines ?? pinlines,
      "pinlines",
      family,
      baseRef,
    ),
    ...maskOverlays(sectionColors.rules ?? pinlines, "rules", family, baseRef),
    ...maskOverlays(
      sectionColors.titleAndType ?? colorToken(details.twins),
      "titleAndType",
      family,
      baseRef,
    ),
  ];
}

export interface SelectOptions {
  readonly family?: FrameFamily;
  /** Mask for the colourless wash over a two-colour hybrid. */
  readonly hybridTitleMask?: "title" | "titleAndType";
  /**
   * Whether the layout ships a `pinlines` mask. A coloured artifact normally
   * keeps the Artifact base and carries its colour in the overlays; a layout
   * with no pinlines mask can never draw those, so it falls back to a
   * colour-based base rather than losing the colour entirely.
   */
  readonly hasPinlineMask?: boolean;
  /**
   * An Adventure, Omen or Prepare card's spell costs hybrid mana, so the bars
   * of a two-colour one are the land gray rather than gold. Read only by
   * `selectStorybookFrameLayers`.
   */
  readonly isAdventureHybrid?: boolean;
  /**
   * Whether the layout ships an `adventureTitleAndType` mask, for a spell
   * whose bars are coloured on their own. Read only by
   * `selectStorybookFrameLayers`.
   */
  readonly hasAdventureTitleMask?: boolean;
  /**
   * The colours the layout's `sectionColors` decided for this card (see
   * `sectionColorsFor`). They recolour the base frame, pinlines, text box and
   * bars of an ordinary frame. A pair as the `base` halves it between the
   * two. A frame with no pinlines mask is halved for a two-colour card only
   * when no rule decided `base`.
   *
   * A two-colour hybrid whose `base` is decided is drawn as any two-colour
   * card, its bars gold unless decided too. One whose `base` is not keeps its
   * halves, under whichever of its pinlines, text box and bars are decided.
   */
  readonly sectionColors?: ResolvedSectionColors;
  /**
   * Whether the layout ships `frameAssets.devoid`. A devoid card is drawn from
   * it, and otherwise from the frame of its colours.
   */
  readonly hasDevoidFrames?: boolean;
}

/**
 * The overlays of a devoid card's frame. Each colour's frame is whole, name
 * bar included, so one colour needs none. A hybrid pair's right half is the
 * second colour's, under bars that take neither.
 */
function devoidOverlays(
  pair: [FrameColor, FrameColor] | null,
  sectionColors: ResolvedSectionColors,
  hybridTitleMask: "title" | "titleAndType",
): FrameOverlay[] {
  const decided = (mask: "pinlines" | "rules" | "titleAndType") => {
    const color = sectionColors[mask];
    return color === undefined
      ? []
      : maskOverlays(color, mask, "normal", undefined);
  };
  const bars = decided("titleAndType");
  return [
    ...(pair
      ? [
          {
            frame: { family: "devoid", color: pair[1] },
            mask: "rightHalf",
            preserveAlpha: true,
          } as const,
        ]
      : []),
    ...decided("pinlines"),
    ...decided("rules"),
    ...(pair && bars.length === 0
      ? [
          {
            frame: makeFamilyRef("c2", "normal"),
            mask: hybridTitleMask,
            preserveAlpha: true,
          },
        ]
      : bars),
  ];
}

/**
 * The section colours to draw a card's crown, nickname banner and P/T plate
 * with: `sectionColors`, and on a devoid frame colourless for those a rule
 * left out, whatever colours the card's mana gives it.
 */
export function drawnSectionColors(
  layers: FrameLayers,
  sectionColors: ResolvedSectionColors,
): ResolvedSectionColors {
  return layers.baseFrame.family === "devoid"
    ? { crown: "c", nickname: "c", pt: "c", ...sectionColors }
    : sectionColors;
}

/**
 * The art to composite for a set of frame details.
 *
 * The selection half of Card Anvil's `getFrameLayers`, with the card parsing
 * lifted out: mono and three-plus-colour cards are a single base frame, gold
 * two-colour cards get split pinlines, and two-colour hybrids render as two
 * halves under a colourless wash.
 */
export function selectFrameLayers(
  details: FrameDetails,
  options: SelectOptions = {},
): FrameLayers {
  const {
    family = "normal",
    hybridTitleMask = "titleAndType",
    hasPinlineMask = true,
    sectionColors = {},
    hasDevoidFrames = false,
  } = options;

  if (hasDevoidFrames && details.devoid !== undefined) {
    const pair = splitTwoColor(details.devoid);
    const overlays = devoidOverlays(pair, sectionColors, hybridTitleMask);
    return {
      baseFrame: {
        family: "devoid",
        color: pair?.[0] ?? colorToken(details.devoid),
      },
      ...(overlays.length > 0 ? { overlays } : {}),
    };
  }

  const hybridPair = details.isHybrid ? splitTwoColor(details.pinlines) : null;
  if (hybridPair && sectionColors.base === undefined) {
    // Over the two halves, so no section already has its colour.
    const decided = (mask: "pinlines" | "rules" | "titleAndType") => {
      const color = sectionColors[mask];
      return color === undefined
        ? undefined
        : maskOverlays(color, mask, family, undefined);
    };
    return {
      baseFrame: makeFamilyRef(hybridPair[0], family),
      overlays: [
        {
          frame: makeFamilyRef(hybridPair[1], family),
          mask: "rightHalf",
          preserveAlpha: true,
        },
        ...(decided("pinlines") ?? []),
        ...(decided("rules") ?? []),
        // Bars a rule coloured take the place of the colourless wash.
        ...(decided("titleAndType") ?? [
          {
            frame: makeFamilyRef("c2", family),
            mask: hybridTitleMask,
            preserveAlpha: true,
          },
        ]),
      ],
    };
  }
  // A two-colour hybrid past here has a base a rule decided, and is drawn as
  // any two-colour card: its bars gold. Its own twins are the land colour,
  // which only the wash over its halves stands in for.
  const drawn = hybridPair ? { ...details, twins: LAYERS.GOLD } : details;

  const usesArtifactFallback =
    family !== "land" &&
    !hasPinlineMask &&
    details.background === LAYERS.ARTIFACT &&
    details.identity.length > 0;

  // Without a pinlines mask the split pinline overlays can never draw, so a
  // two-colour card would fall to the gold frame; halve the base instead —
  // unless the layout's `sectionColors` decided the base, as Retro's does to
  // keep its two-colour cards gold.
  if (
    family !== "land" &&
    !hasPinlineMask &&
    sectionColors.base === undefined &&
    !details.isColorless &&
    (details.background === LAYERS.GOLD || usesArtifactFallback)
  ) {
    const split = splitTwoColor(details.identity);
    if (split) {
      return {
        baseFrame: makeFamilyRef(split[0], family),
        overlays: [
          {
            frame: makeFamilyRef(split[1], family),
            mask: "rightHalf",
            preserveAlpha: true,
          },
        ],
      };
    }
  }

  if (
    sectionColors.base !== undefined &&
    typeof sectionColors.base !== "string"
  ) {
    const [left, right] = sectionColors.base;
    return {
      baseFrame: makeFamilyRef(left, family),
      overlays: [
        {
          frame: makeFamilyRef(right, family),
          mask: "rightHalf",
          preserveAlpha: true,
        },
        // Over two base colours, so no section already has its own.
        ...buildSectionOverlays(drawn, family, undefined, sectionColors),
      ],
    };
  }

  const baseColor =
    sectionColors.base ??
    colorToken(
      family === "land" || usesArtifactFallback
        ? details.identity
        : details.background,
    );
  const baseRef = makeFamilyRef(baseColor, family);
  const overlays = buildSectionOverlays(drawn, family, baseRef, sectionColors);

  return {
    baseFrame: baseRef,
    ...(overlays.length > 0 ? { overlays } : {}),
  };
}

/**
 * Overlays colouring one page of a storybook: a colour on its own, two with
 * the second faded in through the page's `Right` mask, gold at three or more.
 * A one-colour page that matches the base frame needs nothing — unless the
 * base was halved, which runs the second colour into the pages too.
 */
function pageOverlays(
  color: SectionColor,
  mask: "rules" | "adventureRules",
  rightMask: "rulesRight" | "adventureRulesRight",
  family: FrameFamily,
  baseRef: FrameRef,
  halved: boolean,
): FrameOverlay[] {
  if (typeof color !== "string") {
    return [
      { frame: makeFamilyRef(color[0], family), mask, preserveAlpha: true },
      {
        frame: makeFamilyRef(color[1], family),
        mask: rightMask,
        preserveAlpha: true,
      },
    ];
  }
  const page = makeFamilyRef(color, family);
  return sameRef(page, baseRef) && !halved
    ? []
    : [{ frame: page, mask, preserveAlpha: true }];
}

/**
 * The art to composite for a storybook Adventure, whose text box is an open
 * book: the card's rules on the right page, its adventure on the left.
 *
 * Everything outside the book is selected as for any card. A layout with no
 * `pinlines` mask can only colour the frame's own pinlines through its base:
 * a coloured artifact takes its colour's frame, as on Monster Manual [SLD],
 * and a two-colour card, artifact or not, halves its base between its
 * colours, which splits the pinlines, and lays gold over the title and type
 * bars as the regular frame has them, and over the book's page edges
 * (`wings`). Each page is then coloured on its own: the right by the card's pinline
 * colours, the left by `adventureColors`, the adventure's colours in the
 * order cards print them (see `printedColorOrder`). An adventure with no
 * colours takes the card's.
 *
 * A layout with a `pinlines` mask (`hasPinlineMask`) has pinline art after
 * all, so its frame is chosen just as a regular one's is: a gold card keeps
 * its gold frame under split pinlines, and a coloured artifact its artifact
 * frame, whose page edges take the pinlines' colour.
 *
 * An Omen's or a Prepare card's spell has a small frame of its own rather than
 * a page, on the left or the right. It is coloured the same way, bars and
 * pinlines included, and `hasAdventureTitleMask` then draws a two-colour
 * spell's bars gold, or in the land gray for hybrid mana.
 *
 * A `rules` colour the layout's `sectionColors` decided is the whole book's:
 * both pages, whatever the adventure's colours, and the page edges.
 */
export function selectStorybookFrameLayers(
  details: FrameDetails,
  adventureColors: string,
  options: SelectOptions = {},
): FrameLayers {
  const family = options.family ?? "normal";
  const hasPinlines = options.hasPinlineMask === true;
  const goldSplit =
    !hasPinlines &&
    (details.background === LAYERS.GOLD ||
      details.background === LAYERS.ARTIFACT) &&
    !details.isHybrid &&
    !details.isColorless
      ? splitTwoColor(details.pinlines)
      : null;
  const card: FrameLayers = goldSplit
    ? {
        baseFrame: makeFamilyRef(goldSplit[0], family),
        overlays: [
          {
            frame: makeFamilyRef(goldSplit[1], family),
            mask: "rightHalf",
            preserveAlpha: true,
          },
          {
            frame: makeFamilyRef(colorToken(details.twins), family),
            mask: "titleAndType",
            preserveAlpha: true,
          },
          {
            frame: makeFamilyRef("m", family),
            mask: "wings",
            preserveAlpha: true,
          },
        ],
      }
    : selectFrameLayers(details, { ...options, hasPinlineMask: hasPinlines });
  // The book replaces the text box, so the overlays meant for that are
  // dropped and the pages coloured instead, as are the pinlines' without any.
  const kept = (card.overlays ?? []).filter(
    (overlay) =>
      overlay.mask !== "rules" && (hasPinlines || overlay.mask !== "pinlines"),
  );
  const halved = kept.some((overlay) => overlay.mask === "rightHalf");
  const book = options.sectionColors?.rules;
  const pages = (colors: string): SectionColor =>
    book ?? splitTwoColor(colors) ?? colorToken(colors);
  const left = pages(adventureColors || details.pinlines);
  // The page edges take one color, so a pair's are gold. A halved frame's are
  // its halves' unless the book has a color of its own.
  const edges = makeFamilyRef(
    typeof book === "string"
      ? book
      : colorToken(book?.join("") ?? details.pinlines),
    family,
  );
  const colorsEdges =
    book === undefined
      ? hasPinlines && !halved && !sameRef(edges, card.baseFrame)
      : halved || !sameRef(edges, card.baseFrame);
  const overlays = [
    ...kept,
    ...(colorsEdges
      ? [{ frame: edges, mask: "wings", preserveAlpha: true } as const]
      : []),
    ...pageOverlays(
      pages(details.pinlines),
      "rules",
      "rulesRight",
      family,
      card.baseFrame,
      halved,
    ),
    ...pageOverlays(
      left,
      "adventureRules",
      "adventureRulesRight",
      family,
      card.baseFrame,
      halved,
    ),
    ...(options.hasAdventureTitleMask === true && typeof left !== "string"
      ? [
          {
            frame: makeFamilyRef(
              options.isAdventureHybrid === true ? "l" : "m",
              family,
            ),
            mask: "adventureTitleAndType",
            preserveAlpha: true,
          } as const,
        ]
      : []),
  ];

  return {
    baseFrame: card.baseFrame,
    ...(overlays.length > 0 ? { overlays } : {}),
  };
}

/**
 * What a card is, reduced to the switches that actually change its frame.
 *
 * Card Anvil derives these from a Scryfall card; the studio has no card, so it
 * offers them as controls. Everything here maps onto a real Scryfall
 * distinction — `devoid` is the Battle for Zendikar keyword, `vehicle` and
 * `artifact` are type-line terms, `land` and `enchantment` pick the frame
 * family.
 */
export interface CardShape {
  /** Colour identity, in any order; sorted into WUBRG here. */
  readonly colors?: readonly FrameColor[];
  readonly isArtifact?: boolean;
  readonly isVehicle?: boolean;
  readonly isLand?: boolean;
  readonly isEnchantment?: boolean;
  /** Devoid: coloured by identity, but framed colourless. */
  readonly isDevoid?: boolean;
  /** A card with no colours at all — Eldrazi, most artifacts' pinlines. */
  readonly isColorless?: boolean;
  /** Two colours paid with hybrid mana, which splits the frame down the middle. */
  readonly isHybrid?: boolean;
  /** Legendary cards get the crown. */
  readonly isLegendary?: boolean;
}

/**
 * A card's colours as one string, in the order cards print them: `GW`, not
 * `WG`. Card Anvil orders a card's identity the same way, and a two-colour
 * split reads its left half from the first letter, so a plain WUBRG sort
 * would swap the halves of GW, GU and RW cards. Four colours stay WUBRG.
 */
export function orderColors(colors: readonly FrameColor[]): string {
  const wanted = new Set(colors.map((color) => color.toUpperCase()));
  return printedColorOrder(
    COLOR_ORDER.filter((letter) => wanted.has(letter)).join(""),
  );
}

/**
 * The frame details a card shape implies.
 *
 * Mirrors the branch order of Card Anvil's `getFrameDetailsNonland` so the
 * studio and the app agree on the awkward cases: devoid multicolour keeps gold
 * plates over a colourless body, a colourless card goes colourless throughout,
 * vehicles and artifacts override the background while their colours stay in
 * the pinlines, and a hybrid pair takes land-coloured twins.
 *
 * Lands are simplified on purpose: the app reads basic-land types and fetch
 * text to infer a land's colours, which a picker states outright.
 */
export function frameDetailsFor(shape: CardShape): FrameDetails {
  const identity = orderColors(shape.colors ?? []);

  const details: FrameDetails = {
    background: identity,
    pinlines: identity,
    twins: identity,
    identity,
    isColorless: false,
    isHybrid: false,
  };

  if (shape.isLand === true) {
    // `selectFrameLayers` takes a land's base colour from `identity`; the
    // background is always Land.
    details.background = LAYERS.LAND;
    if (identity.length === 0) {
      details.pinlines = LAYERS.LAND;
      details.twins = LAYERS.LAND;
    } else if (identity.length > 2) {
      details.pinlines = LAYERS.GOLD;
      details.twins = LAYERS.GOLD;
    }
    return details;
  }

  const devoid = shape.isDevoid === true && identity.length > 0;
  const colorless =
    devoid ||
    shape.isColorless === true ||
    (identity.length === 0 && shape.isArtifact !== true);

  if (colorless) {
    if (devoid && identity.length > 1) {
      details.twins = LAYERS.GOLD;
      details.background = LAYERS.GOLD;
    } else if (!devoid) {
      details.twins = LAYERS.COLORLESS;
      details.background = LAYERS.COLORLESS;
      details.pinlines = LAYERS.COLORLESS;
    }
    details.isColorless = true;
    return details;
  }

  const hybrid = shape.isHybrid === true && identity.length === 2;
  details.isHybrid = hybrid;

  if (shape.isVehicle === true) {
    details.background = LAYERS.VEHICLE;
  } else if (shape.isArtifact === true) {
    details.background = LAYERS.ARTIFACT;
  } else if (identity.length >= 2 && !hybrid) {
    details.background = LAYERS.GOLD;
  }

  if (identity.length === 0) {
    details.pinlines = LAYERS.ARTIFACT;
  } else if (identity.length > 2) {
    details.pinlines = LAYERS.GOLD;
  }

  if (identity.length === 0) {
    details.twins = LAYERS.ARTIFACT;
  } else if (hybrid) {
    details.twins = LAYERS.LAND;
  } else if (identity.length >= 2) {
    details.twins = LAYERS.GOLD;
  }

  return details;
}

/** The frame family a card shape implies, without a type line to parse. */
export function familyFor(shape: CardShape, useNyxBorder = true): FrameFamily {
  if (shape.isEnchantment === true && useNyxBorder) {
    return "nyx";
  }
  return shape.isLand === true ? "land" : "normal";
}

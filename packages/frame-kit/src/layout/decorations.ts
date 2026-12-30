import { omit } from "../authoring/omit.js";
import type { FrameAssets, FrameColor } from "../schema/frameAssets.js";
import { type FrameDetails, splitTwoColor } from "./frameLayers.js";

/**
 * The type-line facts the decoration colours turn on.
 *
 * A `CardShape` satisfies this structurally, and so does a card the app has
 * already read a type line from.
 */
export interface DecorationFacts {
  readonly isLand?: boolean;
  readonly isArtifact?: boolean;
  readonly isVehicle?: boolean;
}

/** One colour, or the two halves of a two-colour banner. */
export type BannerColors = FrameColor | [FrameColor, FrameColor];

/**
 * The colour a card's banners take.
 *
 * Driven by the resolved identity rather than the background, so a crown, a
 * nickname plate and a PT box on the same card always agree with each other
 * and with the pinlines.
 */
export function identityColors(
  details: FrameDetails,
  facts: DecorationFacts = {},
): BannerColors {
  const split = splitTwoColor(details.identity);
  if (split) {
    return split;
  }
  if (details.identity.length === 1) {
    return details.identity.toLowerCase() as FrameColor;
  }
  if (details.identity.length > 1) {
    return "m";
  }
  // No identity: a land takes the land token so its banners match its land
  // pinlines, and a colourless artifact the artifact token so they match its
  // artifact pinlines; anything else stays colourless.
  if (facts.isLand === true) {
    return "l";
  }
  return facts.isArtifact === true ? "a" : "c";
}

/** Legendary crown colour(s). */
export function crownColors(
  details: FrameDetails,
  facts: DecorationFacts = {},
): BannerColors {
  return identityColors(details, facts);
}

/** Nickname banner colour(s). */
export function nicknameColors(
  details: FrameDetails,
  facts: DecorationFacts = {},
): BannerColors {
  return identityColors(details, facts);
}

/**
 * PT box colour.
 *
 * Only a true two-colour hybrid takes the colourless box. A card built from
 * monocoloured-hybrid pips in three or more colours is an ordinary gold card
 * and must resolve by identity length instead.
 */
export function ptBoxColor(
  details: FrameDetails,
  facts: DecorationFacts = {},
): FrameColor {
  if (facts.isVehicle === true) {
    return "v"; // vehicles use the dedicated plate whatever their colour
  }
  if (details.isHybrid) {
    return "c";
  }
  if (details.identity.length === 1) {
    return details.identity.toLowerCase() as FrameColor;
  }
  if (details.identity.length > 1) {
    return "m";
  }
  return facts.isArtifact === true ? "a" : "c";
}

/** Combined crown + nickname banner; the UB variant falls back to the plain one. */
export function resolveCrownNicknameAsset(
  assets: FrameAssets,
  color: FrameColor,
  useUBCrowns: boolean,
): string | undefined {
  return (
    (useUBCrowns ? assets.crown?.nicknameUb?.[color] : undefined) ??
    assets.crown?.nickname?.[color]
  );
}

/**
 * The frame art to draw a card with under the `useNicknameCrown` setting:
 * `assets`, or with the setting off, `assets` without the crowns that carry a
 * nickname banner. A legendary card with a nickname then gets its plain crown
 * over the plain banner, as a frame with no such crown draws it.
 *
 * @param useNicknameCrown - The `useNicknameCrown` setting
 */
export function withNicknameCrown(
  assets: FrameAssets,
  useNicknameCrown = true,
): FrameAssets {
  if (useNicknameCrown || assets.crown === undefined) {
    return assets;
  }
  return { ...assets, crown: omit(assets.crown, ["nickname", "nicknameUb"]) };
}

/**
 * Legendary crown art.
 *
 * A nicknamed card prefers the combined crown+nickname asset, and falls back
 * to the plain crown when a frame does not ship one.
 */
export function resolveCrownAsset(
  assets: FrameAssets,
  color: FrameColor,
  opts: { nickname: boolean; useUBCrowns: boolean },
): string | undefined {
  if (opts.nickname) {
    const combined = resolveCrownNicknameAsset(assets, color, opts.useUBCrowns);
    if (combined !== undefined) {
      return combined;
    }
  }
  return (
    (opts.useUBCrowns ? assets.crown?.ub?.[color] : undefined) ??
    assets.crown?.base?.[color]
  );
}

export function resolveNicknameAsset(
  assets: FrameAssets,
  color: FrameColor,
): string | undefined {
  return assets.nickname?.[color];
}

export function resolvePtBoxAsset(
  assets: FrameAssets,
  color: FrameColor,
): string | undefined {
  return assets.pt?.[color];
}

export function resolveNyxInsertAsset(
  assets: FrameAssets,
  color: FrameColor,
  useUBCrowns = false,
): string | undefined {
  return (
    (useUBCrowns ? assets.crown?.nyxInsertUb?.[color] : undefined) ??
    assets.crown?.nyxInsert?.[color]
  );
}

/** What a card is, for deciding which banners it gets. */
export interface DecorationCard {
  readonly isLegendary?: boolean;
  /** The nickname text; a card has a nickname when this is non-empty. */
  readonly nickname?: string;
  readonly power?: string;
  readonly toughness?: string;
}

/** The settings that decide which banners a card draws. */
export interface DecorationSettings {
  /**
   * The `useLegendaryCrown` setting. Off, a legendary card has no crown, as
   * cards printed before 2018 have none. Anything but `false` is on.
   */
  readonly useLegendaryCrown?: unknown;
}

export interface DecorationState {
  readonly crown: boolean;
  /** The bar behind the crown, drawn on the same condition. */
  readonly crownBlackBar: boolean;
  readonly nickname: boolean;
  readonly ptBox: boolean;
}

/**
 * Which banners a card draws.
 *
 * Mirrors the renderer's conditions: crowns are legendary-only, and only while
 * the `useLegendaryCrown` setting is on; the nickname plate needs nickname
 * text; and the PT box needs *both* a power and a toughness — a card with only
 * one is not a creature and gets no plate.
 *
 * A card with no crown has nothing cut from its frame for one either
 * (`masks.legendary`), and its nickname banner is the plain one.
 */
export function decorationsFor(
  card: DecorationCard,
  settings: DecorationSettings = {},
): DecorationState {
  const crowned =
    card.isLegendary === true && settings.useLegendaryCrown !== false;
  return {
    crown: crowned,
    crownBlackBar: crowned,
    nickname: (card.nickname ?? "") !== "",
    ptBox: (card.power ?? "") !== "" && (card.toughness ?? "") !== "",
  };
}

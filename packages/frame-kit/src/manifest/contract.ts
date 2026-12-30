import { z } from "zod";

import { FrameSchema } from "../schema/frame.js";

/**
 * Version of the distributable frame format, as `"MAJOR.MINOR"`.
 *
 * Deliberately independent of this package's semver: frame-kit will change for
 * authoring and tooling reasons that do not touch the format on disk.
 *
 * - MAJOR changes when a field is removed, renamed, retyped, or given new
 *   required semantics. A loader must refuse a manifest whose major differs.
 * - MINOR changes only ever add optional fields. Older loaders stay compatible
 *   because parsing strips unknown keys; they should warn that the frame may
 *   render with reduced fidelity.
 *
 * Version history:
 * - 1.45: added the optional `tombstoneIcon` on a layout's frame assets, the
 *   tombstone beside the name of a card that works from the graveyard, and the
 *   `tombstone` setting, which draws it or leaves it out whatever the card
 *   says (`TOMBSTONE_OPTIONS`). An older app draws no tombstone.
 * - 1.44: added the `useNicknameCrown` setting, for a frame whose crown carries
 *   a nickname banner (`crown.nickname`): off, a legendary card with a nickname
 *   is drawn with its plain crown over the plain banner. An older app draws the
 *   crown that carries the banner whatever the setting says.
 *   Also the `useLegendaryCrown` setting: off, a legendary card has no crown,
 *   and nothing cut from its frame for one. And `transformIcon`, a layout's own
 *   setting, which names the transform icon to draw (`TRANSFORM_ICON_NAMES`)
 *   in place of the one the card's `frame_effects` name. An older app draws the
 *   crown, and the card's own icon, whatever the settings say.
 *   And the optional `optionImages` on a select setting, a picture for each of
 *   its options, which the select then opens on a grid of. An older app lists
 *   their names. And the optional `cardOnly` on a setting, for one that is a
 *   card's to choose and no default for a frame, as the icon is: it is offered
 *   among a card's settings alone. An older app offers it with the frame's
 *   defaults too.
 * - 1.43: added the optional `variants` on a frame, the other frames in its bundle:
 *   styles listed as frames of their own, and frames with a `config` of their own.
 *   An older app lists the one frame. It offers the styles where the frame's
 *   `frameVariant` setting does, and doesn't have the others.
 * - 1.42: added theme cards, the ones in front of a Jumpstart pack: the
 *   `theme_card` layout, and the optional `condense` on a text box, for a name or
 *   type line set narrower than its font. An older app leaves the layout out, so
 *   it can't draw one with the frame, and sets a name as wide as its font is.
 *   Also the optional `borderColor` on a layout, the border it has until the user
 *   picks one, and `matchBorder` on a tinted image, which is painted the
 *   border's color, and `back` in a condition, for something on one face of a
 *   card. An older app keeps the frame art's own border, paints the image in its
 *   `color`, and draws what is meant for one face on both. And `uppercase` is
 *   read by the `rules` box too, which an older app draws as it is written.
 *   Also the optional `fontStyle` on a text box and `afterTitle` on the
 *   collector box, for the back of an art card, whose artist follows its name.
 *   An older app sets the name upright, and the artist where the box is. And
 *   `frameAssets.spree` and `frameAssets.draft`, art laid over the frame of a
 *   spree card and of a card that does something in a draft, with the
 *   `useSpreeFrame` and `useDraftFrame` settings. An older app leaves both off.
 *   And the `ring` layout, for The Ring, with the optional `dividerSpan` on
 *   `sectionConfig` and a `rulesParts` box for the paragraph its back has apart.
 *   An older app draws The Ring as an emblem. And the `minigame` layout, with
 *   `minigameConfig`, for the rules of a game to play with boosters, which an
 *   older app draws with `helper`.
 * - 1.41: added dungeons: the `dungeon` layout, and the optional `dungeonConfig`
 *   on a layout, which holds the textures its map is made of, the colors they
 *   can have, and where the map goes. An older app leaves the layout out, so it
 *   can't draw a dungeon with the frame. Also the `helper` layout, for cards like
 *   The Monarch, which an older app draws with `token`.
 * - 1.40: added the `conspiracy`, `attraction` and `contraption` layouts, and
 *   three optional fields they use: `watermarkConfig` and `attractionLights` on
 *   a layout, and the `rulesCutout` box. An older app draws these cards with
 *   `normal`, in the frame's ordinary look.
 * - 1.39: added what a host and an augment need, all optional: the `titleEnd`
 *   box, for the word of a name past the break in its bar; `rulesParts` on the
 *   `host` and `augment` layouts, and `fromBottom` on one of them; `beforeType`
 *   on the set symbol's box; and `artifactTag` on a layout. An older app keeps
 *   the name in one piece and the rules in the `rules` box, has no room for an
 *   augment's type line, and draws no tag.
 * - 1.38: added sticker sheets: the `sticker_sheet` layout, and the optional
 *   `stickerConfig` on a layout, which holds the art they can have and where
 *   each kind of sticker goes. Also a variant in `alternateLayouts` may now be
 *   named for a set code, and draws that set's cards when no setting names
 *   another. An older app leaves the layout out, so it can't draw a sticker
 *   sheet with the frame.
 * - 1.37: added what a vanguard needs, all optional: the `handModifier` and
 *   `lifeModifier` boxes for its two numbers, a `flavor` box for flavor text
 *   printed apart from the rules; on a text box, `stretch`, for a name or type
 *   line set wider than its font, and `lineSpacing` and `justify`, for rules
 *   and flavor text; `keepColors` on a tinted image, which is then drawn as it
 *   is; and `disabledFields` on a layout. An older app leaves the numbers out,
 *   ends the rules with the flavor text, sets every text its own way, paints
 *   the image in its `color`, and draws the set symbol where the layout's box
 *   is.
 * - 1.36: added what a plane needs, all optional: `planarConfig` on a layout,
 *   which sets a plane's chaos ability in a band of its own beside the chaos
 *   symbol, and `turned` on `collectorInfo`, for a card whose collector line
 *   reads the way its text does. An older app leaves a plane's rules out, as it
 *   has no column to set them in, and puts its collector line on the upright
 *   sheet. Also a layout's boolean setting may now name one of
 *   `alternateLayouts` by its own key; an older app ignores it.
 * - 1.35: added the optional `config.printSize`, the size of the card a frame
 *   is printed as when that isn't 63 x 88 mm. An older app draws the card the
 *   same, but trims and prints it as an ordinary one.
 * - 1.34: added, all optional on `planeswalkerConfig`: `badgeColor`, which
 *   paints the loyalty badges in the card's color, `tallBadgeScale`, their size
 *   on a card with four or more abilities, and `costFontSize`, the size of the
 *   costs on them. An older app draws the badges as they are, at one size.
 * - 1.33: added the optional frame assets `basicLandMark` and
 *   `snowBasicLandMark`, the mana symbol a basic land has in its text box, with
 *   the `useBasicLandMark` setting that turns it off, and `snowTokenTitle`, a
 *   snow token's name bar. An older app sets a basic land's rules text there,
 *   and gives a snow token the name bar of any other. Also `backCrownConfig`
 *   on a layout, where a back face's crown goes; an older app puts it where the
 *   front's does. A meld card is now drawn with the `meld` layout: a part as
 *   its front, and the card its parts make as its back.
 * - 1.32: added the optional frame assets `snow`, `snowLand` and `snowPt`, the
 *   frames and power and toughness plates of cards with "Snow" in their type
 *   line, the `useSnowFrame` setting that turns them off, and the `snow`
 *   condition, which holds for a face drawn in them. An older app draws those
 *   cards in their ordinary frames. Also `frameAssets.miracle`, art laid over a
 *   miracle card's frame, and `crown.companionInsert`, what a companion has
 *   inside its crown, with the `useMiracleFrame` and `useCompanionCrown`
 *   settings; an older app draws neither.
 * - 1.31: added, all optional:
 *   - `ptImage` on a second face's set, a power and toughness plate of its own;
 *   - `rulesParts` on a layout, the boxes of the rules a `mutate`, `prototype`
 *     or `leveler` card prints apart, which an app could not draw before. A
 *     `prototype` layout's `secondFace` mask is where its own colors go, and
 *     `frameAssets.partCost` the plate under its cost.
 *
 *   A second face's `type` became optional, so a frame that leaves it out needs
 *   a 1.31 loader; and a Room's reminder now goes in the `reminder` box, where
 *   the layout has one. An older app draws no second plate, a Room's reminder in
 *   both doors' rules, and a threshold in its badge in the text's color rather
 *   than white.
 * - 1.30: added the optional mask `secondFace`, with which a card that prints
 *   both faces on one side has each in its own colors, and beside it
 *   `secondFaceRightHalf`; and the `split_fuse` and `room` layouts, for a split
 *   card with Fuse and for a Room. An older app draws the whole frame in the
 *   first face's colors, and a Fuse card or a Room with the `split` layout.
 * - 1.29: added, all optional:
 *   - `align` on the set symbol box, which centers a narrow symbol in it or
 *     puts it on the left;
 *   - `uppercase` and `fontWeight` on text boxes, which draw a one-line field
 *     in capitals and in a weight other than its own.
 *
 *   A layout's own `rightHalf` mask now splits its two-color crowns, nyx
 *   inserts and nickname banners too. An older app keeps the symbol on the
 *   right, draws text as written in the field's own weight, and splits those
 *   three with its own fade.
 * - 1.28: added the optional `reminder` box, where a Saga's reminder text is
 *   set when the frame prints it apart from the chapters, and `dividerSpan` on
 *   a layout's `sagaConfig`, where its dividers run. An older app sets the
 *   reminder at the top of the `abilities` box, and centers the dividers there.
 * - 1.27: added the optional `frameAssets.sectionHeading`, the bar a Class's
 *   level line is set in, with `heading` on a layout's `sectionConfig` to place
 *   it; and `reminderFontSize` there, which holds a Class's reminder to one
 *   size. A two-color text box now fades through `rulesRight` on any layout
 *   that has one. An older app draws the level line as text, and the divider
 *   above it, and fades the box at the middle of the sheet.
 * - 1.26: added the optional `frameAssets.tokenTitlePair`, a color's token name
 *   bar beside another color; `tokenTitleNyx`, its bar on an enchantment; and
 *   `titleNyx`, stars over any other enchantment's name bar. An older app
 *   draws `tokenTitle`, and no stars.
 * - 1.25: added the optional mask `adventureTitleAndType`, the bars of a spell
 *   inset in a frame of its own. An older app draws a two-color spell's bars
 *   split between its colors.
 * - 1.24: added the optional planeswalker knob `bandFade`, which fades the
 *   abilities' bands into each other. An older app draws the separator there.
 * - 1.23: added the optional `frameAssets.devoid`, frames for devoid cards, and
 *   `devoidArt` on a layout, the art box behind them. An older app draws a
 *   devoid card in the frame of its colors.
 * - 1.22: added the optional `backTallBoxes`, `backTwoAbilityBoxes` and
 *   `backTallMasks` on a layout, for a planeswalker on a back face; and an
 *   `alternateLayouts` entry named for a card's double-faced frame effect,
 *   such as `originpwdfc`, now draws that card. An older app draws such a back with the front's boxes and
 *   masks, and the card with its ordinary layout.
 * - 1.21: added the optional `hybrid` on a render condition. A
 *   `sectionColors` rule now reaches a two-color hybrid as it does any card,
 *   and a pair as `base` halves it rather than making it gold. An older app
 *   ignores `hybrid`, skips rules on hybrids, and draws a pair on `base` gold.
 * - 1.20: `italicFallback` defaults to `"slant"`, as the app's own fonts
 *   with no italic are drawn; a frame that wants such a family upright says
 *   `"upright"`, which a 1.19 app honours too.
 * - 1.19: added the optional `italicFallback` on a frame's font, which lets
 *   a family with no italic face be slanted rather than drawn upright.
 * - 1.18: added the optional `colorIndicator` on a layout, which sizes,
 *   places and colors the dot an app now draws at the start of the type line
 *   of a face with a color indicator and no mana cost.
 * - 1.17: added the `<layout>_station` layouts, for a card with the Station
 *   keyword, and the optional `stationConfig` on a layout, which insets its
 *   threshold bands' text and sets each threshold in the room that leaves,
 *   `markerGap` from its text, or in a badge from the optional
 *   `frameAssets.station`, and can tint each band (`bandBacking`); and
 *   the optional `spacing` on a layout's `sectionConfig`, which spaces a
 *   column of sections in line heights.
 * - 1.16: added, all optional:
 *   - `manaSlot` on tinted images, placing one beside the mana cost so it
 *     moves as the cost widens;
 *   - `typeLineDash` on a layout, images drawn in place of the em dash
 *     between a type line's types and subtypes;
 *   - `fitToName` on a layout's `nicknameConfig`, stretching the nickname
 *     banner to the card's true name;
 *   - `flavorFontFamily` on text boxes, the font their flavor text is set in;
 *   - `font` on a layout's `manaSymbols`, mana symbols drawn in a font the
 *     frame ships, layer over layer, each layer in a color of its own;
 *   - `shadowColor`, `shadowStyle` and `textShadow` on text boxes, a text
 *     shadow in a color of the frame's choosing, dropped or joined to the text
 *     as a block, on rich text as well as plain, where the symbols among the
 *     words take it too; on a mana cost box, `shadowColor`, `shadowStyle`
 *     and the shadow offsets now style its symbols' shadow;
 *   - and `letterSpacing` on the rules box now spaces its rules and flavor
 *     text, which older apps set at the standard spacing.
 * - 1.15: added the optional `sectionColors` on a layout, rules choosing the
 *   color of the base frame, pinlines, text box, bars, crown, nickname banner
 *   and P/T plate, each under the same conditions as `overrides`.
 * - 1.14: added the optional `pinlines` condition, the card's pinline colors
 *   matched as a whole or by position, wherever `frameColor` is accepted.
 * - 1.13: added the optional `fonts` a frame ships; the optional `gradients`,
 *   `tintedImages`, `rulesSlide` and `manaSymbols` on a layout; the optional
 *   `power` and `toughness` text boxes; the optional `shadowBlur` on text
 *   boxes; the optional `frameColor` condition on text box `overrides`; and
 *   the optional `when` on gradients and tinted images, the same conditions
 *   as `overrides`, so a template setting can pick which are drawn; and the
 *   optional `powerToughnessRow` on a layout, with `ptSlot` on the tinted
 *   images it places; the optional planeswalker `abilityDivider`, a
 *   gradient painted where each two abilities meet; and the optional
 *   `anchor` on gradients, the box one moves with.
 *   A layout's `base` frame art may now be empty, for a frame with none.
 * - 1.12: added the optional planeswalker knobs `abilityFill`,
 *   `abilityFillSize`, `minFontSize`, `lineHeightRatio`, `badgeSlotHeight` and
 *   `loyaltyReserve`, which space and size abilities laid out as a column of
 *   sections, and `separatorOffsetY`,
 *   which places the separators between their bands; `topPadding`,
 *   `bottomPadding` and `textFillThreshold` are no longer read.
 * - 1.11: added the optional `sectionDividers` on a layout, fixed dividers
 *   drawn with `sectionDivider`; and an `alternateLayouts` entry can now be
 *   named by a layout's own select setting as well as by `frameVariant`.
 * - 1.10: added the optional `sectionDivider` frame asset, drawn between the
 *   sections of a Case's or Class's column.
 * - 1.9: added the optional `adventureRules`, `adventureRulesRight`,
 *   `rulesRight` and `wings` layout masks, colouring the two pages and the
 *   page edges of a storybook Adventure's text box on their own.
 * - 1.8: added the optional `fullBorder` frame asset, border art drawn under
 *   the base frame while `useFullBorder` is on; the optional
 *   `outlineColor`/`outlineWidth` on the set symbol box; the optional
 *   `tallMasks`, the planeswalker tall frame's own masks; and the optional
 *   planeswalker knobs `abilityBacking` and the loyalty badge and cost
 *   offsets. The planeswalker `separator` asset became optional, so a frame
 *   that leaves it out needs a 1.8 loader.
 * - 1.7: added the optional `firstArt` on a box set and `art` on a second
 *   face's set: the windows a card's two arts go in once it has a second one.
 * - 1.6: added the optional `rotation` on a box set, for text and art read
 *   with the card turned; the optional `secondFaceBoxes` set, for a second
 *   face printed on the same side as the first; the optional `defense` and
 *   `fuse` text boxes; and the `aftermath` layout.
 * - 1.5: added the optional `insetTitle`, `insetMana`, `insetType` and
 *   `insetRules` text boxes for the spell inset in an Adventure, Omen or
 *   Prepare card's text box, and the `omen` and `prepare` layouts.
 * - 1.4: added the optional `overrides` on text boxes, conditional restyles
 *   matched against the border settings and template settings. Also the
 *   optional `shadowOffsetX`/`shadowOffsetY` on text boxes,
 *   `lines` on the collector info box, and the `dividerBar*` frame assets.
 * - 1.3: added the optional `border` layout mask, isolating the outer
 *   border ring's own shape so it can be recolored.
 * - 1.2: added the optional `mask` asset URL on text boxes (shaped text).
 * - 1.1: added the optional `license` field on the manifest.
 */
export const CONTRACT_VERSION = "1.45";

/** The only manifest kind any loader understands today. */
export const DECLARATIVE_KIND = "declarative";

export const AssetEntrySchema = z.object({
  /** Path relative to the directory holding `frame.json`. Always POSIX. */
  path: z.string(),
  bytes: z.int().nonnegative().optional(),
  sha256: z.string().optional(),
});

export type AssetEntry = z.infer<typeof AssetEntrySchema>;

export const FrameManifestSchema = z.object({
  contractVersion: z.string(),
  /**
   * Open on purpose. Future formats (for example a frame that ships code) will
   * introduce new kinds, and a loader must reject those explicitly — see
   * {@link assertDeclarative} — rather than failing schema validation, which
   * would report the wrong problem.
   */
  kind: z.string(),
  /** Stable identifier, reverse-DNS by convention. */
  id: z.string(),
  /** The frame's own version, independent of `contractVersion`. */
  version: z.string(),
  generator: z.string().optional(),
  author: z.object({ name: z.string(), url: z.string().optional() }).optional(),
  /**
   * How the frame's art is licensed, as declared in its descriptor.
   *
   * Optional because contract 1.0 bundles predate it. Added in 1.1 so an
   * installed frame carries its licence with it — before this it existed only
   * in the release index, which an installed bundle does not travel with.
   */
  license: z.string().optional(),
  /** The frame itself, with every asset URL rewritten to a relative path. */
  frame: FrameSchema,
  /** Integrity index for the packaged files. Loaders may ignore it. */
  assets: z.array(AssetEntrySchema),
});

export type FrameManifest = z.infer<typeof FrameManifestSchema>;

export interface ContractCompatibility {
  /** Whether this loader can use the manifest at all. */
  ok: boolean;
  /**
   * True when the manifest is a newer minor than this loader: it will load,
   * but may reference fields the loader ignores.
   */
  degraded: boolean;
  reason?: string;
}

function parseVersion(
  version: string,
): { major: number; minor: number } | undefined {
  const match = /^(\d+)\.(\d+)$/.exec(version);
  if (!match?.[1] || !match[2]) {
    return undefined;
  }
  return { major: Number(match[1]), minor: Number(match[2]) };
}

/** Whether a manifest's `contractVersion` can be loaded by this build. */
export function isContractCompatible(
  contractVersion: string,
  loaderVersion: string = CONTRACT_VERSION,
): ContractCompatibility {
  const theirs = parseVersion(contractVersion);
  const ours = parseVersion(loaderVersion);
  if (!theirs || !ours) {
    return {
      ok: false,
      degraded: false,
      reason: `malformed contract version: ${contractVersion}`,
    };
  }
  if (theirs.major !== ours.major) {
    return {
      ok: false,
      degraded: false,
      reason: `contract major ${String(theirs.major)} is not supported by this build (expects ${String(ours.major)})`,
    };
  }
  return {
    ok: true,
    degraded: theirs.minor > ours.minor,
    reason:
      theirs.minor > ours.minor
        ? `frame targets contract ${contractVersion}; this build understands ${loaderVersion} and may render it with reduced fidelity`
        : undefined,
  };
}

/**
 * Narrows a manifest to one a declarative loader can use.
 *
 * Every loader must call this. A manifest of an unknown kind is a manifest
 * whose `frame` this loader has no business interpreting.
 */
export function assertDeclarative(manifest: FrameManifest): void {
  if (manifest.kind !== DECLARATIVE_KIND) {
    throw new Error(
      `unsupported frame kind ${JSON.stringify(manifest.kind)}; this build only loads ${JSON.stringify(DECLARATIVE_KIND)} frames`,
    );
  }
}

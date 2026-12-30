import { z } from "zod";

import { AssetUrlSchema } from "./assetUrl.js";

/**
 * Canonical frame color codes: WUBRG, gold (m), artifact (a), colorless (c),
 * land (l), vehicle (v). Land is always the lowercase "l" — some legacy configs
 * also shipped an uppercase "L" alias pointing at the same art, but the nested
 * configs standardize on "l".
 */
export const FRAME_COLORS = [
  "w",
  "u",
  "b",
  "r",
  "g",
  "m",
  "a",
  "c",
  "l",
  "v",
] as const;
export const FrameColorEnum = z.enum(FRAME_COLORS);
export type FrameColor = z.infer<typeof FrameColorEnum>;

/** Image URLs keyed by frame color. Every frame family is a (partial) color set. */
export const ColorSetSchema = z.partialRecord(FrameColorEnum, AssetUrlSchema);
export type ColorSet = z.infer<typeof ColorSetSchema>;

/**
 * Scryfall `frame_effects` values that name a specific transform-DFC icon
 * variant (mirrors `ScryfallFrameEffect`'s `*Dfc` members, plus `fandfc`).
 */
export const DFC_ICON_EFFECTS = [
  "convertdfc",
  "sunmoondfc",
  "compasslanddfc",
  "originpwdfc",
  "mooneldrazidfc",
  "waxingandwaningmoondfc",
  "fandfc",
  "upsidedowndfc",
] as const;
export const DfcIconEffectEnum = z.enum(DFC_ICON_EFFECTS);
export type DfcIconEffect = z.infer<typeof DfcIconEffectEnum>;

/** DFC icon image URLs keyed by which `frame_effects` variant they render. */
export const DfcIconSetSchema = z.partialRecord(
  DfcIconEffectEnum,
  AssetUrlSchema,
);
export type DfcIconSet = z.infer<typeof DfcIconSetSchema>;

/**
 * Base frames additionally allow "c2" — the hybrid title/type wash used by the
 * two-color hybrid split rendering. "c2" only ever exists in the base family.
 */
export const BASE_COLORS = [...FRAME_COLORS, "c2"] as const;
export const BaseColorEnum = z.enum(BASE_COLORS);
export type BaseColor = z.infer<typeof BaseColorEnum>;
export const BaseColorSetSchema = z.partialRecord(
  BaseColorEnum,
  AssetUrlSchema,
);
export type BaseColorSet = z.infer<typeof BaseColorSetSchema>;

/** Legendary-crown asset sets, grouped by variant. */
export const CrownAssetsSchema = z.object({
  base: ColorSetSchema.optional(),
  ub: ColorSetSchema.optional(),
  /**
   * The crown of a legendary card with a nickname: the crown and the nickname
   * banner in one picture, drawn in place of both. A template setting named
   * `useNicknameCrown` turns it off, and the card gets `base` over the
   * frame's `nickname` banner.
   */
  nickname: ColorSetSchema.optional(),
  /** `nickname`, for the Universes Beyond crown. */
  nicknameUb: ColorSetSchema.optional(),
  nyxInsert: ColorSetSchema.optional(),
  nyxInsertUb: ColorSetSchema.optional(),
  /**
   * What a companion has inside its crown, placed as the Nyx insert is and
   * drawn in its place: on a card with the `companion` frame effect, or with
   * rules that begin a line "Companion —". A template setting named
   * `useCompanionCrown` turns it off.
   */
  companionInsert: ColorSetSchema.optional(),
});
export type CrownAssets = z.infer<typeof CrownAssetsSchema>;

/** Mask pair keyed by frame size (regular = 3-ability, tall = 4-ability). */
const PlaneswalkerMasksSchema = z.object({
  regular: AssetUrlSchema.optional(),
  tall: AssetUrlSchema.optional(),
});

/** Planeswalker ability-icon assets. */
export const PlaneswalkerAssetConfigSchema = z.object({
  plus: AssetUrlSchema,
  minus: AssetUrlSchema,
  zero: AssetUrlSchema,
  /** Drawn between the ability bands; not needed with `abilityBacking` off. */
  separator: AssetUrlSchema.optional(),
  startingLoyalty: AssetUrlSchema,
  /** Ability box masks. */
  masks: PlaneswalkerMasksSchema.optional(),
  /** Colorless-frame overlay masks (nickname banner cutout). */
  colorlessNicknameMasks: PlaneswalkerMasksSchema.optional(),
});
export type PlaneswalkerAssetConfig = z.infer<
  typeof PlaneswalkerAssetConfigSchema
>;

const BannerMasksSchema = z.object({
  right: AssetUrlSchema,
  stripe: AssetUrlSchema,
});

/**
 * Saga ability badge/divider + per-color chapter banners. Read-ahead cards use
 * the `bannerTransform`/`bannerTransformMasks` variants. Banner masks live here
 * (not in `masks`) because they are per-banner-variant art wired straight into
 * the saga node, never resolved through the layout-mask path.
 */
export const SagaAssetConfigSchema = z.object({
  badge: AssetUrlSchema,
  divider: AssetUrlSchema,
  banner: ColorSetSchema.optional(),
  bannerTransform: ColorSetSchema.optional(),
  bannerMasks: BannerMasksSchema.optional(),
  bannerTransformMasks: BannerMasksSchema.optional(),
  /**
   * Where the banners and their masks sit on the sheet: the top-left corner
   * of every one of them. Set it when they are trimmed to their visible part
   * — `frame-kit trim --shared` cuts them all to one rectangle and prints this
   * position. Omitted, they are full sheets, drawn from the corner. A read-ahead
   * banner is moved down from here as one piece, masks and all.
   */
  bannerOrigin: z.object({ x: z.number(), y: z.number() }).optional(),
  /**
   * @deprecated Read-ahead cards use `bannerTransformMasks`, moved down with
   * their banner. Still accepted so a frame that declares these loads, but
   * never drawn.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- this declares it; nothing reads it
  bannerReadAheadMasks: BannerMasksSchema.optional(),
});
export type SagaAssetConfig = z.infer<typeof SagaAssetConfigSchema>;

/**
 * A station card's threshold badges, one per color: each threshold ("8+") is
 * set in one, placed by the layout's `stationConfig`.
 */
export const StationAssetConfigSchema = z.object({
  badge: ColorSetSchema,
});
export type StationAssetConfig = z.infer<typeof StationAssetConfigSchema>;

/** The full frame-asset tree for a layout. */
export const FrameAssetsSchema = z.object({
  base: BaseColorSetSchema,
  /** Planeswalker 4+-ability ("tall") variants of the base color frames. */
  tall: ColorSetSchema.optional(),
  land: ColorSetSchema.optional(),
  nyx: ColorSetSchema.optional(),
  /**
   * Whole frames for devoid cards, keyed by the color the name bar and the top
   * of the frame print in: `w`/`u`/`b`/`r`/`g`, or `m` for a gold one. The
   * rest of a devoid card is the colorless frame, so these are too: see-through,
   * with the art behind them (see `devoidArt` on a layout). A devoid card of
   * two hybrid colors is halved between its two. Its crown, nickname banner and
   * P/T plate are the colorless ones. Without this a devoid card is drawn in
   * the frame of its colors.
   */
  devoid: ColorSetSchema.optional(),
  /**
   * Whole frames for snow cards, the ones with "Snow" in their type line. Each
   * takes the place of `base`'s frame of the same color, and a color left out
   * keeps that one. A snow enchantment is drawn from these too, not from `nyx`.
   * A template setting named `useSnowFrame` turns them off.
   */
  snow: ColorSetSchema.optional(),
  /** As `snow`, for lands: these take the place of `land`'s frames. */
  snowLand: ColorSetSchema.optional(),
  /**
   * As `snow`, for the power and toughness plate: these take the place of
   * `pt`'s. For a back face whose own plate is dark and whose snow frames are
   * light.
   */
  snowPt: ColorSetSchema.optional(),
  /**
   * Art laid over the frame of a miracle card, by its frame color: a card with
   * the `miracle` frame effect, or with a miracle cost in its rules. Each is
   * the size of the frame and see-through but for what it adds, and is cut by
   * the same cutouts as the frame. A template setting named `useMiracleFrame`
   * turns it off.
   */
  miracle: ColorSetSchema.optional(),
  /**
   * As `miracle`, for a card with the `spree` frame effect, or with Spree in its
   * rules: the slanted end of its name bar and the plus past it. A template
   * setting named `useSpreeFrame` turns it off.
   */
  spree: ColorSetSchema.optional(),
  /**
   * As `miracle`, for a card with the `draft` frame effect, or one whose rules
   * begin with what is done as it is drafted: the scalloped rim of Conspiracy.
   * A template setting named `useDraftFrame` turns it off.
   */
  draft: ColorSetSchema.optional(),
  /**
   * The mana symbol a basic land has in its text box in place of rules, by the
   * mana it makes: `w`/`u`/`b`/`r`/`g`, or `c` for Wastes. Each is the size of
   * the frame and see-through but for the symbol, laid over the frame as
   * `miracle` is. A basic land with rules or flavor text of its own is drawn
   * with that instead. A template setting named `useBasicLandMark` turns the
   * symbol off, and the land's reminder text is set there.
   */
  basicLandMark: ColorSetSchema.optional(),
  /**
   * As `snow`, for the mana symbol: these take the place of `basicLandMark`'s
   * on a snow basic land.
   */
  snowBasicLandMark: ColorSetSchema.optional(),
  /**
   * Textless creature variant of the base frames — has a baked-in PT plate
   * notch, used instead of `base` when the card has power/toughness (see
   * `renderCardToCanvas`).
   */
  creature: ColorSetSchema.optional(),
  pt: ColorSetSchema.optional(),
  crown: CrownAssetsSchema.optional(),
  nickname: ColorSetSchema.optional(),
  /**
   * A token's name bar. Where the layout has a `title` mask, it takes the place
   * of the frame's own under that mask, see-through parts included, and a
   * two-color hybrid's fades from one color's to the other's. Without one, it
   * is drawn over the frame.
   */
  tokenTitle: ColorSetSchema.optional(),
  /**
   * `tokenTitle` for a color beside another on a two-color hybrid, for those
   * that differ: white's bar is light where it is alone, but darkens toward
   * the name beside another color, as every other's does.
   */
  tokenTitlePair: ColorSetSchema.optional(),
  /**
   * `tokenTitle` for an enchantment token, starry as its frame's border would
   * be, unless a `nyxTitle` setting is `"off"`. A color left out keeps its
   * `tokenTitle`.
   */
  tokenTitleNyx: ColorSetSchema.optional(),
  /**
   * As `snow`, for a token's name bar: these take the place of `tokenTitle`'s,
   * beside another color and on an enchantment too.
   */
  snowTokenTitle: ColorSetSchema.optional(),
  /**
   * Stars for the name bar of any other enchantment: one see-through image,
   * laid over the bar of any color inside the `title` mask. Drawn only where
   * a `nyxTitle` setting is `"all enchantments"`, as only tokens print it.
   */
  titleNyx: AssetUrlSchema.optional(),
  /** Crown black backing strip. */
  black: AssetUrlSchema.optional(),
  planeswalker: PlaneswalkerAssetConfigSchema.optional(),
  saga: SagaAssetConfigSchema.optional(),
  station: StationAssetConfigSchema.optional(),
  /**
   * The plate under a prototype's cost, by the cost's color, placed by
   * `manaPlate` in the layout's `rulesParts`. Drawn as long as the cost makes
   * it, so its image is as long as any cost could need.
   */
  partCost: z.partialRecord(FrameColorEnum, AssetUrlSchema).optional(),
  /**
   * Drawn between the sections of a column — a Case's steps, a Class's
   * levels — the way a Saga's divider is drawn between its chapters: across
   * nine tenths of the `abilities` box, centered, at its own aspect ratio.
   * Without it the sections keep only their gaps.
   */
  sectionDivider: AssetUrlSchema.optional(),
  /**
   * The bar a Class prints above each level after the first, with the level's
   * cost and number set in it, in place of the `sectionDivider` there. One
   * image for every color, see-through where the text box shows, placed by
   * the layout's `sectionConfig.heading`. Without it, a level's line is the
   * first of its text.
   */
  sectionHeading: AssetUrlSchema.optional(),
  /** Extended-art overlay drawn on top of the masked frame. */
  extendedOverlay: AssetUrlSchema.optional(),
  /**
   * Border art drawn *under* the base frame while the `useFullBorder` template
   * setting is on — for a frame whose base art leaves part of the ring empty.
   * It is one image for every color, cut by the same cutouts as the frame
   * ("No Border" among them), and filled with the border color when one is
   * picked: on its own, before the base frame goes on top, so the frame's own
   * art is never repainted.
   */
  fullBorder: AssetUrlSchema.optional(),
  /**
   * Legacy single DFC icon overlaid on the crown of transform cards. Superseded
   * by `dfcIconSet` (resolved from the card's actual `frame_effects`); kept as
   * a fallback for any layout that hasn't shipped the full icon set.
   */
  dfcIcon: AssetUrlSchema.optional(),
  /**
   * Transform DFC icons keyed by `frame_effects` variant (e.g. "sunmoondfc",
   * "convertdfc") — the icon actually drawn is whichever variant the card's
   * own `frame_effects` names, so every transform card gets its correct mark
   * (not just legendary ones, and not always the "convertdfc" mark). A layout's
   * `transformIcon` setting names another to draw instead (see
   * `withTransformIconSetting`).
   */
  dfcIconSet: DfcIconSetSchema.optional(),
  /**
   * Per-color DFC icons (modal DFC) — keyed by the *other* face's frame color,
   * so the front face shows the back's indicator and vice versa. Used instead
   * of the single `dfcIcon` image when the layout ships per-color icons.
   */
  dfcIconColorSet: ColorSetSchema.optional(),
  /**
   * Modal DFC "flipside" badges — small per-color badge art drawn in the
   * bottom corner of the rules area showing the *other* face's frame color.
   * The front face uses the badge for the back face's color, and vice versa.
   * Keyed by frame color (w/u/b/r/g/m/a/c/l).
   */
  flipside: ColorSetSchema.optional(),
  /**
   * Crown icon drawn on Lesson cards (rendered as a Transform front face —
   * see `getCardLayout`) in place of the usual `dfcIconSet`/`dfcIcon` mark.
   */
  lessonIcon: AssetUrlSchema.optional(),
  /**
   * The tombstone beside the name of a card that works from the graveyard, as
   * cards in the old frame print one: art on the whole sheet, drawn as
   * `dfcIconSet`'s is, on a card with Scryfall's `tombstone` frame effect or
   * rules with a keyword printed with one (`hasTombstone`). A setting named `tombstone`
   * lets people draw it or leave it out (`tombstoneSetting`). It takes the
   * place of the face's transform icon, so a transform layout's is the two
   * together, as a disturb card prints them, and the layout's `transformIcon`
   * setting is not read for a card that has one. The frame effect is the whole
   * card's, so a face that prints no tombstone, as that card's back, ships
   * none.
   */
  tombstoneIcon: AssetUrlSchema.optional(),
  /**
   * Selects a built-in rules-text divider bar (between oracle and flavor
   * text) instead of the app's default. Not an `AssetUrlSchema` — these are
   * shared app assets any layout can opt into, not something a frame package
   * bundles itself.
   */
  dividerBar: z.enum(["old"]).optional(),
  /**
   * Scales the divider bar's width (and, following its aspect ratio,
   * height) relative to the app default. 1 = default size.
   */
  dividerBarScale: z.number().optional(),
  /**
   * Scales the gap between the oracle text and the divider bar. 1 =
   * default gap.
   */
  dividerBarGapBefore: z.number().optional(),
  /**
   * Scales the gap between the divider bar and the flavor text. 1 =
   * default gap.
   */
  dividerBarGapAfter: z.number().optional(),
});
export type FrameAssets = z.infer<typeof FrameAssetsSchema>;

/**
 * Section masks the renderer actually reads. The legacy `frame` mask key is
 * intentionally absent — nothing reads it.
 */
export const LayoutMasksSchema = z.object({
  pinlines: AssetUrlSchema.optional(),
  titleAndType: AssetUrlSchema.optional(),
  rules: AssetUrlSchema.optional(),
  noBorder: AssetUrlSchema.optional(),
  /**
   * Alpha mask opaque only over the outer border ring itself (everything
   * else — art, text boxes, and the framing surface between them —
   * transparent). Clipped via `destination-in` to isolate the ring's shape
   * so the global border-color setting can recolor just that ring. Distinct
   * from `noBorder`, which cuts the internal framing band too for the
   * extended-art trim — the two are not interchangeable.
   */
  border: AssetUrlSchema.optional(),
  /**
   * Full-coverage variant of `border`, opaque over the whole outer ring
   * including the strip the collector line sits on.
   *
   * A frame ships this only when its plain `border` mask deliberately covers
   * *less* than the whole ring — m15's stops short of the collector strip, so
   * that the default border recolor leaves the collector line on its original
   * black. A `useFullBorder` template setting swaps this in for `border`, and
   * draws `frameAssets.fullBorder` when the frame ships one.
   *
   * The renderer does not work out which text that puts on the recolored
   * ring: a box that should adapt says so in its `overrides`, as m15's
   * collector info does with `settings: { useFullBorder: true }`.
   */
  borderFull: AssetUrlSchema.optional(),
  legendary: AssetUrlSchema.optional(),
  /** Legendary crown mask variant for transforming MDFC front faces — the
   * composited top-half frame uses a different legendary crown cutout than
   * the regular MDFC legendary mask. See `drawCardToStage.ts`. */
  legendaryTransform: AssetUrlSchema.optional(),
  /** No-border mask variant for transforming MDFC front faces — the
   * composited top-half frame uses a different no-border cutout than the
   * regular MDFC no-border mask. See `drawCardToStage.ts`. */
  noBorderTransform: AssetUrlSchema.optional(),
  /**
   * Where a two-color card is its second color: opaque there, clear where it
   * is the first, and in between where the two mix. It covers the whole sheet
   * and need not be a straight fade, so it can be torn, brushed or splattered.
   *
   * Overrides the app's own soft fade down the middle, which suits most
   * frames. It splits the frame, the legendary crown, the nyx insert and the
   * nickname banner alike; apps older than contract 1.29 split those last
   * three with their own fade whatever the layout ships.
   */
  rightHalf: AssetUrlSchema.optional(),
  /**
   * Where a card that prints both faces on one side is its second face:
   * opaque there and clear over the first, on the upright sheet. With it, the
   * frame is drawn once in each face's own colors, and the second is laid
   * over the first through this. Every other mask covers both faces, so
   * `rightHalf` fades once across each. Where the two faces' colors share a
   * part, such as a Fuse card's bar, this can fade there.
   *
   * Without it, and in an app older than contract 1.30, the whole frame takes
   * the first face's colors.
   *
   * On a `prototype` layout, where the prototype's own box is, which is drawn
   * in the colors of its cost.
   */
  secondFace: AssetUrlSchema.optional(),
  /**
   * The second face's `rightHalf`, for a frame whose faces share a part: a
   * Fuse card's bar is the end of one face's fade and the start of the
   * other's, which one mask cannot be both of. Without it, `rightHalf` does
   * for both.
   */
  secondFaceRightHalf: AssetUrlSchema.optional(),
  title: AssetUrlSchema.optional(),
  type: AssetUrlSchema.optional(),
  keyword: AssetUrlSchema.optional(),
  /** Extended-art cutout mask applied to the combined frame. */
  extended: AssetUrlSchema.optional(),
  /**
   * Half-frame cutouts for compositing two faces into one frame: the front
   * face's frame is trimmed to its top half and composited with the back
   * face's frame trimmed to its bottom half, so a single-face layout reads
   * as one frame built from both faces. See `getCardLayout` and
   * `drawCardToStage`.
   */
  topHalf: AssetUrlSchema.optional(),
  bottomHalf: AssetUrlSchema.optional(),
  /**
   * A storybook Adventure's text box is an open book, each page coloured on
   * its own: the right page (`rules`) by the card, the left page
   * (`adventureRules`) by its adventure. A two-colour page lays its second
   * colour over the first through `rulesRight`/`adventureRulesRight`, a copy
   * of the page's mask faded in towards its right edge. A layout that ships
   * `adventureRules` has its pages coloured this way — see
   * `selectStorybookFrameLayers`. Any other layout that ships `rulesRight`
   * fades a two-colour text box through it, in place of `rightHalf`: for a
   * box that does not straddle the middle of the sheet, as a Saga's column.
   */
  rulesRight: AssetUrlSchema.optional(),
  adventureRules: AssetUrlSchema.optional(),
  adventureRulesRight: AssetUrlSchema.optional(),
  /**
   * The name and type bars of a spell inset in a frame of its own, as an
   * Omen's or a Prepare card's is: there `adventureRules` covers the whole
   * inset, its bars and pinlines too. A two-colour spell splits those between
   * its colours, and its bars are drawn gold over them through this mask, or
   * in the land gray for hybrid mana.
   */
  adventureTitleAndType: AssetUrlSchema.optional(),
  /**
   * The storybook's page edges either side of the book. Without a
   * `pinlines` mask, a two-colour gold card halves its frame between its
   * colours, and lays gold over these as it does over the title and type
   * bars. With one, the frame stays whole and these take the pinlines'
   * colour wherever the frame is another, as on a coloured artifact.
   */
  wings: AssetUrlSchema.optional(),
});
export type LayoutMasks = z.infer<typeof LayoutMasksSchema>;

/** Mask names an overlay may reference. `rightHalf` falls back to globalMasks. */
export type OverlayMaskName =
  | "pinlines"
  | "titleAndType"
  | "rules"
  | "rightHalf"
  | "title"
  | "type"
  | "rulesRight"
  | "adventureRules"
  | "adventureRulesRight"
  | "adventureTitleAndType"
  | "wings";

/**
 * A structured reference to one frame image. "c2" is valid only in the base
 * family; every other family uses plain frame colors.
 */
export type FrameRef =
  | { family: "base"; color: FrameColor | "c2" }
  | {
      family: "land" | "nyx" | "tall" | "creature" | "devoid";
      color: FrameColor;
    };

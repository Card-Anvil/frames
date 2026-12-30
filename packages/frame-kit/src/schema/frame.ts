import { z } from "zod";

import { AssetUrlSchema } from "./assetUrl.js";
import { CollectorInfoLineSchema } from "./collectorInfo.js";
import { RenderConditionSchema } from "./condition.js";
import {
  FrameAssetsSchema,
  FrameColorEnum,
  LayoutMasksSchema,
} from "./frameAssets.js";
import { LayoutEnum } from "./layout.js";
import {
  ColorIndicatorSchema,
  GradientSchema,
  HexColorSchema,
  PlacedImageSchema,
  SlidingBoxEnum,
  TintSchema,
  TintedImageSchema,
  TypeLineDashSchema,
} from "./paint.js";
import { SectionColorsSchema } from "./sectionColors.js";

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const BoundsSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

const TextBoxFieldsSchema = BoundsSchema.extend({
  fontSize: z.number(),
  color: z.string().optional(),
  outlineColor: z.string().optional(),
  outlineWidth: z.number().optional(),
  verticalAlign: z.enum(["top", "center"]).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  /** Extra spacing between characters, in px (Konva `letterSpacing`),
   * expressed at the box's own `fontSize` — each run scales it by its font
   * size so it reads as constant tracking. Non-zero spacing switches Konva
   * to per-character drawing with kerning off; the canvas measurement path
   * mirrors that so measured widths match the render. The rules box spaces
   * its rules and flavor text by it too, since contract 1.16. */
  letterSpacing: z.number().optional(),
  /** Per-box font family override. When set, the renderer uses this instead
   * of the language-resolved default (e.g. title font). */
  fontFamily: z.string().optional(),
  /**
   * The font the box's flavor text is set in. `fontFamily` sets the rest of
   * its text, and flavor keeps the app's flavor font unless this names one.
   * Read by the boxes that hold flavor text: `rules` and `keyword`.
   */
  flavorFontFamily: z.string().optional(),
  /**
   * Whether the box draws its text in capitals, as some printed frames set
   * their names and type lines. The card's own text is not changed. Read by
   * the boxes that hold one line: names, type lines, P/T and the like, and by
   * `rules`, but for its flavor text; not `abilities` or collector info. Apps
   * older than contract 1.29 draw the text as it is written, and those older
   * than 1.42 draw the rules so.
   */
  uppercase: z.boolean().optional(),
  /**
   * The weight a one-line box is drawn in, read by the same boxes as
   * `uppercase`. Left out, it is the field's own: bold for type lines, P/T
   * and most names, because Beleren only comes bold. Say `"normal"` for a
   * font of several weights that should not be drawn in its bold, such as the
   * app's Gill Sans, whose bold is condensed. A font a frame ships in one
   * weight needs neither, as it is drawn as it is. Apps older than contract
   * 1.29 use the field's own weight.
   */
  fontWeight: z.enum(["normal", "bold"]).optional(),
  /**
   * Whether a one-line box is slanted, read by the same boxes as `fontWeight`
   * and by `rules`. Left out, it is as the field usually is. Apps older than contract 1.42 set
   * it upright.
   */
  fontStyle: z.enum(["normal", "italic"]).optional(),
  /**
   * How much wider than its font a name or type line is set, for a frame that
   * prints them stretched: 1.4 is two fifths wider, at the same height. A line
   * too long for its box loses its stretch first, down to the font's own
   * width, and only then shrinks. Read by the `title` and `type` boxes, a
   * second face's included. Apps older than contract 1.37 set the line in the
   * font's own width.
   */
  stretch: z.number().min(1).optional(),
  /**
   * How much narrower than its font a name or type line is set, for a frame
   * printed in a narrow cut of a font the app has only the usual one of: 0.85 is
   * that much of the font's width, at the same height. It stays as narrow
   * however short the line is. Read by the same boxes as `stretch`, which a box
   * has instead. Apps older than contract 1.42 set the line in the font's own
   * width.
   */
  condense: z.number().min(0.5).max(1).optional(),
  /**
   * How far apart the box's lines are, as a multiple of how the app spaces
   * them: 1.2 is a fifth further. Read by the `rules` and `flavor` boxes. Apps
   * older than contract 1.37 space them their own way.
   */
  lineSpacing: z.number().positive().optional(),
  /**
   * Whether the words of each line are spread to the box's full width, all but
   * the last of a paragraph's. Only for lines set from the left. Read by the
   * same boxes as `lineSpacing`; apps older than contract 1.37 leave the right
   * edge ragged.
   */
  justify: z.boolean().optional(),
  opacity: z.number().min(0).max(1).optional(),
  /**
   * Whether this box's content gets a drop-shadow.
   *
   * For symbol boxes (mana cost, and symbols embedded in rules/abilities
   * text) this defaults to true when omitted, matching the original
   * behavior — set to false to disable it (e.g. flipside mana-cost badges on
   * light backgrounds).
   *
   * For plain-text boxes (title, type, P/T, etc., rendered via
   * `buildOutlinedText`) there is no legacy default: omitting this leaves
   * them exactly as before, and it only takes effect once set to true. It
   * has no effect together with `outlineColor`/`outlineWidth` — an outline
   * always wins.
   */
  shadow: z.boolean().optional(),
  /**
   * Overrides the drop-shadow's default offset (in the box's own `fontSize`
   * units, same convention as the default formula). Only meaningful when
   * `shadow` is true.
   *
   * **Unlike on other boxes**, on a mana cost box they place its symbols'
   * shadow, and are canvas px at the symbol size the box's height gives,
   * scaled with a symbol drawn at another size, not units of the box's
   * `fontSize`. Offsets copied from a title box do not carry over. Older apps
   * than contract 1.16 ignore them there.
   */
  shadowOffsetX: z.number().optional(),
  shadowOffsetY: z.number().optional(),
  /** How far the drop-shadow is blurred, in px. Defaults to 0, a hard edge.
   * Plain-text boxes only, and only meaningful when `shadow` is true. */
  shadowBlur: z.number().nonnegative().optional(),
  /**
   * The color the box's text shadow is drawn in, a hex color. Defaults to a
   * near-black. Read wherever words are shadowed, by `shadow` on a plain-text
   * box or by `textShadow`, and by a mana cost box for its symbols' shadow;
   * the symbols among a rich box's words take the words' shadow.
   */
  shadowColor: HexColorSchema.optional(),
  /**
   * How the text shadow meets the text. `drop`, the default, is one copy at
   * the offset. `block` draws it at the offset and at each of the offset's
   * two sides as well, so the shadow joins the text along both edges with no
   * notch at either end of a stroke: one pixel left and one down, it is a
   * pixel font's solid shadow, as game text has it. Read wherever
   * `shadowColor` is; it has no effect with `shadowBlur`.
   */
  shadowStyle: z.enum(["drop", "block"]).optional(),
  /**
   * Whether the box's words get a drop shadow, on every kind of text box.
   *
   * On the boxes that set rich text (`rules`, `keyword`, and the text of
   * saga chapters and planeswalker abilities) it is the only way to shadow
   * the words, since `shadow` there means the symbols'. The symbols set among
   * the words take the same shadow, so a line is shadowed as one. The shadow
   * takes the same `shadowOffsetX`, `shadowOffsetY` and `shadowColor`, given
   * at the box's `fontSize` and scaled with the text as it shrinks to fit.
   *
   * On a plain-text box it does what `shadow: true` does. A frame that
   * shadows text in a color of its own can use it there too, so that a
   * loader that knows neither field draws no shadow at all rather than one
   * in the default color. An outline wins over it, as over `shadow`.
   */
  textShadow: z.boolean().optional(),
  /** Shaped-text mask: a full-canvas-sized PNG whose opaque pixels define the
   * region text in this box may occupy. Alpha is what matters (any pixel with
   * alpha > ~12% counts as inside), so color is irrelevant. Each wrapped line
   * is measured against the mask's horizontal extent at the line's vertical
   * band instead of the box's plain rectangle; lines are aligned/centered
   * within that extent. The box still bounds everything: a mask region wider
   * than the box is clamped to it, and a mask region narrower than the box
   * shrinks the usable width. When the box has no width at a line's vertical
   * position (the shape is absent there), the line falls back to the full box
   * width. */
  mask: AssetUrlSchema.optional(),
});

/**
 * One conditional restyle of a text box: when every condition in `when` holds
 * for a render, `style` is merged over the box. A condition left out matches
 * anything.
 */
export const TextBoxOverrideSchema = z.object({
  when: RenderConditionSchema,
  /**
   * The fields to replace. Style only: parts of the app read box geometry
   * without resolving overrides, so a conditional size or position would put
   * them out of step with the render.
   */
  style: TextBoxFieldsSchema.pick({
    color: true,
    outlineColor: true,
    outlineWidth: true,
    shadow: true,
    shadowOffsetX: true,
    shadowOffsetY: true,
    shadowBlur: true,
    shadowColor: true,
    shadowStyle: true,
    textShadow: true,
    opacity: true,
  }),
});

export type TextBoxOverride = z.infer<typeof TextBoxOverrideSchema>;

const textBoxSchema = TextBoxFieldsSchema.extend({
  /**
   * Conditional restyles, applied in order at render time — where two matches
   * set the same field, the later one wins. This is how a box adapts to the
   * border settings: the renderer never restyles text on its own. Text printed
   * on the border ring wants `onBorderTextOverrides`, which
   * `withCollectorInfoDefaults` gives collector info unless its bounds bring
   * their own — `[]` for none.
   */
  overrides: z.array(TextBoxOverrideSchema).readonly().optional(),
});

type TextBoxSchemaShape = typeof textBoxSchema;

/**
 * `TextBoxSchema`'s type, named. A text box appears in every box set of every
 * layout, and spelled out in full at each of them the declaration output
 * outgrows what TypeScript will write (TS7056); named, it is written once.
 */
// oxlint-disable-next-line @typescript-eslint/no-empty-object-type -- a name for the type, nothing more
export interface TextBoxSchemaType extends TextBoxSchemaShape {}

export const TextBoxSchema: TextBoxSchemaType = textBoxSchema;

export type TextBox = z.infer<typeof TextBoxSchema>;

export const CollectorInfoBoxSchema = TextBoxSchema.extend({
  /**
   * What the collector box prints, top line first. The renderer draws the
   * default two-line layout (`defaultCollectorInfoLines`) when this is left
   * out; `withCollectorInfoDefaults` fills that same default in. Build one from
   * scratch for a frame with its own collector line, or start from
   * `retroCollectorInfoLines`.
   */
  lines: z.array(CollectorInfoLineSchema).readonly().optional(),
  /**
   * Whether the box turns with its set (see `rotation` on `CardBoxesSchema`),
   * so it is measured on the turned sheet as the set's other boxes are. Left
   * out, it is upright on the unturned sheet: a battle and a split card print
   * their collector line along the sheet's bottom edge, but a plane prints
   * its along the bottom edge the card has once it is turned.
   */
  turned: z.boolean().optional(),
  /**
   * How far past the end of the card's name the lines start, in px, in place of
   * at the box's `x`: the back of an art card has its artist straight after its
   * name. The two must be in the same space, so in a turned set this box is
   * `turned`. An app older than contract 1.42 starts them at `x`.
   */
  afterTitle: z.number().optional(),
});

export type CollectorInfoBox = z.infer<typeof CollectorInfoBoxSchema>;

/**
 * Where the set symbol goes. The symbol is fitted into the box, vertically
 * centered, and against its right edge unless `align` says otherwise. An
 * outline is drawn around its silhouette only when
 * both `outlineColor` and `outlineWidth` are set, centered on the edge like a
 * text outline, so it reaches `outlineWidth / 2` past the symbol.
 */
export const SetSymbolBoxSchema = BoundsSchema.extend({
  outlineColor: z.string().optional(),
  outlineWidth: z.number().optional(),
  /**
   * Which way a symbol narrower than the box sits in it: `"right"` (the
   * default), as beside a printed type line, `"center"`, for a frame that
   * draws the symbol inside a ring or a badge, or `"left"`. Older apps than
   * contract 1.29 always put it on the right.
   */
  align: z.enum(["left", "center", "right"]).optional(),
  /**
   * Whether the symbol comes before the type line, as an augment's does, and
   * not after it: the box is where it goes on a card with no color dot, and
   * past the dot on a card that has one, and the type line keeps clear of it.
   * Apps older than contract 1.39 take the type line to end where the symbol
   * starts, so they have no room for the line.
   */
  beforeType: z.boolean().optional(),
});

export type SetSymbolBox = z.infer<typeof SetSymbolBoxSchema>;

/**
 * How far a card is turned, in degrees clockwise, to read a box set. See
 * `rotation` on `CardBoxesSchema`.
 */
export const RotationSchema = z.union([
  z.literal(90),
  z.literal(180),
  z.literal(270),
]);

export type Rotation = z.infer<typeof RotationSchema>;

export const CardBoxesSchema = z.object({
  /**
   * How far the card is turned, in degrees clockwise, to read this set: 90 for
   * a battle or a split card, whose text runs up the sheet. Left out, the set
   * reads upright.
   *
   * A turned set's boxes — `art` included — are measured on the sheet as it
   * lies after that turn, so a text box stays the upright rectangle it is
   * everywhere else. At 90 or 270 the default sheet is therefore 4440 wide and
   * 3264 tall. The art is drawn turned with the set.
   *
   * `collectorInfo` is the exception: most cards print it upright along the
   * sheet's bottom edge whichever way the text above it reads, so it is
   * measured on the unturned sheet unless it says it is `turned`. Frame art
   * and masks never turn either — they are the sheet as printed.
   */
  rotation: RotationSchema.optional(),
  art: BoundsSchema,
  /**
   * Where the card's first art goes once it has a second one, which goes in
   * the second face's `art` (see `SecondFaceBoxesSchema`). Left out, the first
   * art keeps `art`. A card has one art until a second is added, so `art` is
   * still what every card is imported with.
   */
  firstArt: BoundsSchema.optional(),
  mana: TextBoxSchema,
  title: TextBoxSchema,
  /**
   * Where the last word of the name goes, for a frame whose name bar is broken
   * in two, as a host's is: `title` then holds the words before it, and both
   * are drawn at one size. The mana cost is beside this box. A name of one word
   * is all in `title`. Apps older than contract 1.39 draw the whole name there.
   */
  titleEnd: TextBoxSchema.optional(),
  type: TextBoxSchema,
  setSymbol: SetSymbolBoxSchema,
  rules: TextBoxSchema.optional(),
  /**
   * What the frame has in the lower right of the `rules` box, such as a
   * contraption's shield. Lines level with it stop short of it, as they do of
   * the power and toughness. Apps older than contract 1.40 draw over it.
   */
  rulesCutout: BoundsSchema.optional(),
  /**
   * Where the flavor text goes, for a frame that prints it apart from the
   * rules, as a vanguard's is: `rules` then holds the rules alone, with no
   * divider, and each is fitted to its own box. In `flavorFontFamily`, or the
   * app's flavor font. Without it, the flavor text follows the rules in their
   * box, as it always does on a layout with `rulesParts`.
   */
  flavor: TextBoxSchema.optional(),
  abilities: TextBoxSchema.optional(),
  /**
   * Where a Saga's reminder text is set, for a frame that prints it apart from
   * the chapters: across the whole width above the art, as a Saga creature's
   * is. It shrinks from this box's `fontSize` to fit and is centered top to
   * bottom, and the chapters start at the top of `abilities`. Without it, the
   * reminder opens the `abilities` box.
   *
   * On a Room, where the reminder both its doors end with is set once. Without
   * it, each door's rules end with it.
   */
  reminder: TextBoxSchema.optional(),
  pt: TextBoxSchema.optional(),
  ptImage: z.object({ x: z.number(), y: z.number() }).optional(),
  /**
   * Power and toughness each in a box of its own, for a frame that prints
   * them apart rather than as one `power/toughness`. Both are needed; with
   * them, `pt` is not drawn.
   */
  power: TextBoxSchema.optional(),
  toughness: TextBoxSchema.optional(),
  collectorInfo: CollectorInfoBoxSchema.optional(),
  startingLoyalty: TextBoxSchema.optional(),
  nicknameTitle: TextBoxSchema.optional(),
  keyword: TextBoxSchema.optional(),
  flipsidePt: TextBoxSchema.optional(),
  // Modal DFC cards show the other face's type line and mana cost in small
  // badges near the bottom of the rules area so the reader knows what the
  // back plays like without flipping. The badge art itself is resolved from
  // `frameAssets.flipside` (a per-color ColorSet) using the *other* face's
  // frame color — see `borderless/mdfc/config.ts`.
  flipsideType: TextBoxSchema.optional(),
  flipsideManaCost: TextBoxSchema.optional(),
  // The other face's oracle text (last paragraph, flavor stripped), shown
  // when the other face is a land — lands have no mana cost, so the
  // flipsideManaCost badge is empty and the rules text fills that space.
  flipsideRules: TextBoxSchema.optional(),
  // Adventure, Omen and Prepare cards print a second spell in a smaller frame
  // inset within the text box. Its name, mana cost, type line and rules text
  // come from the card's second face; `title`, `mana`, `type` and `rules` keep
  // describing the card itself, with `rules` narrowed to the column the inset
  // leaves free. Which side the inset sits on is the layout's own geometry —
  // left for an Adventure or an Omen, right for a Prepare card — so the
  // renderer draws these wherever they are put.
  insetTitle: TextBoxSchema.optional(),
  insetMana: TextBoxSchema.optional(),
  insetType: TextBoxSchema.optional(),
  insetRules: TextBoxSchema.optional(),
  // A battle's defense, printed where a creature's power and toughness would
  // be. Rules text wraps around it the way it does around `pt`.
  defense: TextBoxSchema.optional(),
  // A vanguard's two numbers, each with its sign: how it changes its player's
  // hand size, and their starting life.
  handModifier: TextBoxSchema.optional(),
  lifeModifier: TextBoxSchema.optional(),
  // A Fuse card prints its Fuse line once, in a bar under both halves, though
  // Scryfall repeats it at the end of each half's rules. With this box the
  // line is drawn here and dropped from both; without it, it stays in each
  // half's rules.
  fuse: TextBoxSchema.optional(),
});

export type CardBoxes = z.infer<typeof CardBoxesSchema>;

/**
 * Where a card's second face goes when it is printed on the same side as the
 * first: the other half of a split card, the sideways half of an aftermath
 * card, the upside-down half of a flip card. Its name, mana cost, type line,
 * rules text and power/toughness come from the card's second face, each drawn
 * where its box is and left out where there is none.
 *
 * A set of its own rather than more members of `CardBoxes` because it can be
 * turned on its own: `rotation` means what it does there, and is likewise
 * measured against the sheet, not against the first face's set. A split card
 * turns both sets 90; an aftermath card leaves the first upright and turns
 * this one 270; a flip card turns this one 180.
 *
 * The card has one art, placed by the first face's `art`, unless this set has
 * an `art` of its own and the card has been given a second art.
 */
export const SecondFaceBoxesSchema = z.object({
  rotation: RotationSchema.optional(),
  /**
   * Where a second art goes: measured like the rest of this set, and drawn
   * turned with it, so it reads the way this face's text does. A layout whose
   * second face has one can take a second art; while a card has one, its first
   * art moves to the first face's `firstArt`. The two are split where they
   * meet — a straight seam midway between them — and each runs on past its
   * other edges under the frame, as a lone art does.
   */
  art: BoundsSchema.optional(),
  title: TextBoxSchema,
  mana: TextBoxSchema.optional(),
  /** Left out where the first face's type line is both faces', as a Room's is. */
  type: TextBoxSchema.optional(),
  setSymbol: SetSymbolBoxSchema.optional(),
  rules: TextBoxSchema.optional(),
  pt: TextBoxSchema.optional(),
  /**
   * Where this face's `frameAssets.pt` plate goes, drawn turned with the set
   * and in the card's own P/T color. Left out, the face has no plate: its
   * power and toughness are set straight on the frame.
   */
  ptImage: CardBoxesSchema.shape.ptImage,
  /** Power and toughness apart, as on the first face's set. */
  power: TextBoxSchema.optional(),
  toughness: TextBoxSchema.optional(),
});

export type SecondFaceBoxes = z.infer<typeof SecondFaceBoxesSchema>;

/**
 * Where one part of a card's rules goes when it is printed apart from the
 * rest: the mutate ability, a prototype's own box, one level of a leveler, or
 * the trigger of a host or an augment.
 * Its text comes out of the card's rules, which keep the `rules` box for what
 * is left, and all of a card's rules are drawn at one size: the largest every
 * box can hold. A part the card doesn't have is left out.
 *
 * Measured like the first face's set.
 */
export const RulesPartBoxesSchema = z.object({
  rules: TextBoxSchema,
  /**
   * Whether the text ends at the bottom of the box, and grows up from there. A
   * host's trigger and an augment's end level with the line the effect starts
   * on, however long they are. Apps older than contract 1.39 center it.
   */
  fromBottom: z.boolean().optional(),
  /**
   * A level's name, `LEVEL`, over the counters it takes, `2-3`: centered in
   * the box, the counters at its `fontSize` and the name smaller.
   */
  label: TextBoxSchema.optional(),
  /** A prototype's mana cost. */
  mana: TextBoxSchema.optional(),
  /**
   * Where the plate under the cost goes, `frameAssets.partCost` in the colors
   * the cost has. It is as wide as the cost makes it: from `padding` px left
   * of the cost to `right`, its image cut to that, all but its last `end` px.
   * `y` is its top.
   */
  manaPlate: z
    .object({
      right: z.number(),
      y: z.number(),
      padding: z.number(),
      end: z.number(),
    })
    .optional(),
  /** A prototype's or a level's power and toughness. */
  pt: TextBoxSchema.optional(),
});

export type RulesPartBoxes = z.infer<typeof RulesPartBoxesSchema>;

/**
 * Configuration for planeswalker ability rendering.
 * Frame templates provide this via LayoutConfig.planeswalkerConfig.
 */
export const PlaneswalkerRenderConfigSchema = z.object({
  /** Spacing between abilities (normalized 0-1) */
  abilitySpacing: z.number(),
  /** Height of the separator image (normalized 0-1) */
  separatorHeight: z.number(),
  /** Left padding for loyalty ability text in pixels (clears the badge) */
  textPaddingX: z.number(),
  /** Left padding for static ability text in pixels (no badge, so smaller) */
  staticTextPaddingX: z.number(),
  /** Right padding for all ability text in pixels */
  textPaddingRight: z.number().optional(),
  /**
   * Top padding before the first ability in pixels. Unused since 1.12: the
   * abilities are spaced by `abilityFill`.
   */
  topPadding: z.number().optional(),
  /**
   * Bottom padding after the last ability in pixels. Unused since 1.12: see
   * `loyaltyReserve`.
   */
  bottomPadding: z.number().optional(),
  /** Unused since 1.12: the font is fitted to `abilityFill`. */
  textFillThreshold: z.number().optional(),
  /**
   * The most of the abilities' height their text may take, 0–1, at
   * `abilityFillSize`; the rest is shared out evenly as padding around each
   * ability. The font shrinks in quarter printed points (3.125 of the sheet's
   * points), from the largest at or below the abilities box's `fontSize` down
   * to `minFontSize`, until the text fits it. Printed M15 planeswalkers fill
   * about 0.62 at 88. Defaults to 0.62.
   */
  abilityFill: z.number().optional(),
  /**
   * The size `abilityFill` holds at, in points. Smaller text may fill more of
   * the height and larger text less, in proportion: printed M15 planeswalkers
   * with little text set it larger, with more room around it. Defaults to 88.
   */
  abilityFillSize: z.number().optional(),
  /** The smallest size the abilities' font shrinks to, in points. Defaults to 70. */
  minFontSize: z.number().optional(),
  /**
   * The abilities' line height as a multiple of their font size. Printed M15
   * planeswalkers set about 1.32. Defaults to 1.32.
   */
  lineHeightRatio: z.number().optional(),
  /**
   * The least height a loyalty ability takes, in px, however short its text,
   * so its badge has room. Defaults to 200.
   */
  badgeSlotHeight: z.number().optional(),
  /**
   * Height at the abilities box's bottom, in px, that the abilities are laid
   * out above: the room beside the starting loyalty. The last ability's band
   * still reaches the box's bottom, and its text can run into the reserve
   * where it clears the badge. Defaults to 60.
   */
  loyaltyReserve: z.number().optional(),
  /**
   * How far each separator sits below where its two bands meet, in px. The
   * separator's wave is the top edge a band shows, so this moves where an
   * ability looks to start inside its band; its text stays put. Defaults to
   * 24, where printed M15 planeswalkers have it.
   */
  separatorOffsetY: z.number().optional(),
  /**
   * How far each stronger band fades into the weaker one beside it before the
   * two meet, in px, in place of the separator between them. Printed
   * extended-art planeswalkers fade over about 100. Leave it out for the
   * separator's torn edge.
   */
  bandFade: z.number().optional(),
  /**
   * Draw the translucent bands (and separators) behind the abilities.
   * Defaults to true. Turn it off for a frame whose art shows through the
   * ability box, and give the abilities box an outline so the text reads.
   */
  abilityBacking: z.boolean().optional(),
  /**
   * A rule painted where each two abilities meet, as a layout's `gradients`
   * are: over the art, under the text. Its `y` is measured from where they
   * meet rather than from the sheet's top, so `-height / 2` centers it there.
   * For a frame without bands, whose art shows through the ability box.
   */
  abilityDivider: GradientSchema.omit({
    anchor: true,
    slides: true,
    when: true,
  }).optional(),
  /**
   * How far each loyalty badge sits below the center of its ability, in px.
   * Defaults suit M15's badges — plus 0, minus 34, zero 16 — so a badge whose
   * point hangs below its body sits low enough for the body to center.
   */
  plusBadgeOffsetY: z.number().optional(),
  minusBadgeOffsetY: z.number().optional(),
  zeroBadgeOffsetY: z.number().optional(),
  /**
   * How far the loyalty cost on each badge sits below the center of its
   * ability, in px — moves the number alone, not its badge. Defaults to 0.
   */
  plusCostOffsetY: z.number().optional(),
  minusCostOffsetY: z.number().optional(),
  zeroCostOffsetY: z.number().optional(),
  /**
   * The size of the loyalty costs, in px, on every badge alike. Without it,
   * each is half as tall as its badge.
   */
  costFontSize: z.number().positive().optional(),
  /**
   * What the loyalty badges are painted, as a `tintedImages` color is: their
   * own color is replaced and their alpha kept, so badge art that is one shape
   * takes the card's color. Without it, and on a card its palette leaves out,
   * they are drawn as they are. The starting loyalty is not one of them: tint
   * its badge with `tintedImages`. The costs are white, or black on a badge
   * whose color is too light to read white on.
   */
  badgeColor: TintSchema.optional(),
  /**
   * How large the badges, their costs and their offsets are on a planeswalker
   * with four or more abilities, against their size on any other. Defaults to
   * 1.
   */
  tallBadgeScale: z.number().positive().optional(),
});

export type PlaneswalkerRenderConfig = z.infer<
  typeof PlaneswalkerRenderConfigSchema
>;

/**
 * Default planeswalker render config values, used when a frame template
 * does not provide its own.
 */
export const defaultPlaneswalkerConfig: PlaneswalkerRenderConfig = {
  abilitySpacing: 0.005,
  separatorHeight: 0,
  textPaddingX: 150,
  staticTextPaddingX: 50,
  textPaddingRight: 10,
  topPadding: 0,
  bottomPadding: 0,
};

/**
 * Configuration for saga ability rendering.
 * Frame templates provide this via LayoutConfig.sagaConfig.
 */
export const SagaRenderConfigSchema = z.object({
  /** Spacing between abilities (normalized 0-1) */
  abilitySpacing: z.number(),
  /** Height of the divider image (normalized 0-1) */
  dividerHeight: z.number(),
  /** Left padding for ability text in pixels (after badges) */
  textPaddingX: z.number(),
  /** Width of the badge area */
  badgeWidth: z.number(),
  /** Skip rendering reminder text and start abilities at top of the abilities box */
  skipReminder: z.boolean().optional(),
  /** Horizontal offset applied to badge X position in pixels */
  badgeOffsetX: z.number().optional(),
  /**
   * Where the dividers between the chapters run, in px on the sheet. Without
   * it, they span nine tenths of the abilities box, centered.
   */
  dividerSpan: z.object({ x: z.number(), width: z.number() }).optional(),
});

export type SagaRenderConfig = z.infer<typeof SagaRenderConfigSchema>;

/**
 * Default saga render config values.
 */
export const defaultSagaConfig: SagaRenderConfig = {
  abilitySpacing: 0.01,
  dividerHeight: 0.015,
  textPaddingX: 220,
  badgeWidth: 180,
};

/**
 * Space above and below a section's text, in line heights, measured from its
 * first line's x-height to its last baseline.
 */
export const SectionGapSchema = z.object({
  above: z.number().optional(),
  below: z.number().optional(),
});

export type SectionGapConfig = z.infer<typeof SectionGapSchema>;

/**
 * How a column of sections is spaced, in line heights, so every space scales
 * with the text: the size is the one at which the text and these spaces fill
 * the box, and any room left at the largest size is shared out in proportion
 * to them. A layout Card Anvil already spaces this way (a station card's,
 * measured off printed ones) keeps its own value for anything left out. Any
 * other (a Class's, a Case's) is spaced in line heights only once `section`
 * gives both `above` and `below`; until then it keeps its usual spacing.
 */
export const SectionSpacingSchema = z.object({
  /** A line's height, as a multiple of the font size. */
  lineHeight: z.number().optional(),
  /**
   * How far a blank line between two paragraphs of one section advances, in
   * line heights.
   */
  paragraph: z.number().optional(),
  /** Around each section's text: a station card's rules. */
  section: SectionGapSchema.optional(),
  /**
   * Around the text of a section with a marker — a station card's
   * thresholds — in place of `section`. A side left out keeps `section`'s.
   * A station card's threshold is centered in its band, so there only the
   * two sides' total counts.
   */
  marked: SectionGapSchema.optional(),
  /** Below the last section's text, to the box's bottom. */
  lastBelow: z.number().optional(),
});

export type SectionSpacingConfig = z.infer<typeof SectionSpacingSchema>;

/**
 * Configuration for a column of sections — a Class's levels, a Case's steps,
 * a station card's rules and thresholds. Frame templates provide this via
 * LayoutConfig.sectionConfig.
 */
export const SectionRenderConfigSchema = z.object({
  /**
   * Where `frameAssets.sectionDivider` runs between two sections, in px on the
   * sheet. Without it, it spans nine tenths of the abilities box, centered.
   */
  dividerSpan: z.object({ x: z.number(), width: z.number() }).optional(),
  /**
   * Leave out a Class's opening reminder ("Gain the next level as a sorcery
   * to add its ability.") and start the column at level 1, as
   * `SagaRenderConfig.skipReminder` does for a Saga's.
   */
  skipReminder: z.boolean().optional(),
  /**
   * The largest size that reminder is drawn at, in points: printed Classes
   * set it at one size, however large their levels' text is. Without it, it
   * is the size of the rest.
   */
  reminderFontSize: z.number().positive().optional(),
  /**
   * Where `frameAssets.sectionHeading` goes, and how a Class's level line
   * ("{2}{U}: Level 2") is set in it: the cost from the `abilities` box's left
   * edge, the level against its right one. Needed for the bar to be drawn.
   */
  heading: z
    .object({
      /** The bar's left edge on the sheet. It is drawn at its own size. */
      x: z.number(),
      /** How far below the bar's top the line's baseline is, in px. */
      baseline: z.number(),
      /** The line's size, in points, whatever size the levels' text is. */
      fontSize: z.number().positive(),
    })
    .optional(),
  /**
   * How the column is spaced, for a frame whose printings are spaced
   * otherwise than Card Anvil sets them. Card Anvil spaces a station card as
   * printed ones are measured: lines 1.315 of the font size, a blank line
   * 0.42 of a line, 0.8 above the rules and 0.6 below them, and 1.65 around a
   * threshold's text (1.05 and 0.6), 2.23 around the last (1.05 and 1.18),
   * half above it and half below. A band is never so short that its badge
   * comes near its edges.
   */
  spacing: SectionSpacingSchema.optional(),
});

export type SectionRenderConfig = z.infer<typeof SectionRenderConfigSchema>;

/**
 * Configuration for a station card's column: its rules, then a band for each
 * charge counter threshold ("8+ | Flying"). Frame templates provide this via
 * LayoutConfig.stationConfig.
 */
export const StationRenderConfigSchema = z.object({
  /**
   * How far a threshold's text starts in from the abilities box's left edge,
   * in px. Its threshold ("8+") is set right-aligned in the space this leaves,
   * and one wider than that space hangs past the box's left edge: an inset
   * about half a threshold's width sets the thresholds across that edge.
   */
  textPaddingX: z.number(),
  /**
   * How far the rules above the first threshold start in from the abilities
   * box's left edge, in px. They have no threshold to make room for.
   */
  staticTextPaddingX: z.number(),
  /**
   * Space between a threshold and its band's text, in px. Defaults to 0.3 of
   * the text's size, as between a loyalty cost and its ability. Not used
   * with `frameAssets.station`, whose badges hold the thresholds.
   */
  markerGap: z.number().optional(),
  /**
   * With `frameAssets.station`, how far right of the abilities box's left
   * edge each threshold's badge is centered, in px, and its threshold in it.
   * A badge is centered down its band, as the band's text is, and drawn at
   * its own size.
   * Defaults to 0: on the edge.
   */
  badgeOffsetX: z.number().optional(),
  /**
   * A tint painted behind each threshold's band, over the frame and under the
   * text, cut to the layout's `rules` mask (without one, to the abilities
   * box). Two bands meet where the space below the upper one's text ends,
   * and the last one reaches as far down as the mask does, or to the box's
   * bottom. The tint is the color of the card's P/T box,
   * from `colors`; each band is painted at the next of `opacity`, the last
   * one held for any band past them, so later thresholds can show stronger.
   */
  bandBacking: z
    .object({
      colors: z.partialRecord(FrameColorEnum, z.string()),
      opacity: z.array(z.number().min(0).max(1)).min(1),
    })
    .optional(),
});

export type StationRenderConfig = z.infer<typeof StationRenderConfigSchema>;

/**
 * Default station render config values, used when a frame template does not
 * provide its own.
 */
export const defaultStationConfig: StationRenderConfig = {
  textPaddingX: 300,
  staticTextPaddingX: 0,
};

/**
 * Configuration for a plane's text box: its rules, then its chaos ability
 * ("Whenever chaos ensues, …") in a band across the foot of the box, beside
 * the chaos symbol. Frame templates provide this via
 * `LayoutConfig.planarConfig`, on a `planar` layout with an `abilities` box.
 * A phenomenon has no chaos ability, so its rules have the box to themselves.
 *
 * The column is spaced by `sectionConfig.spacing`, the chaos ability by its
 * `marked` and `lastBelow`.
 */
export const PlanarRenderConfigSchema = z.object({
  /**
   * How far the chaos ability's text starts in from the abilities box's left
   * edge, in px.
   */
  textPaddingX: z.number(),
  /** The same for the rules above it. */
  staticTextPaddingX: z.number(),
  /**
   * The chaos symbol, drawn from the app's mana font in the text's color and
   * centered down the band: how far right of the abilities box's left edge its
   * middle is, and how wide it is, in px.
   */
  symbol: z.object({ x: z.number(), width: z.number().positive() }),
  /**
   * The tint painted behind the chaos ability, over the frame and under the
   * text, from where the space below the rules ends down to the foot of the
   * box. It is cut to the layout's `rules` mask or, without one, to the
   * abilities box. Left out, there is no band.
   */
  bandBacking: z
    .object({ color: z.string(), opacity: z.number().min(0).max(1) })
    .optional(),
});

export type PlanarRenderConfig = z.infer<typeof PlanarRenderConfigSchema>;

/**
 * Default planar render config values, used when a frame template does not
 * provide its own.
 */
export const defaultPlanarConfig: PlanarRenderConfig = {
  textPaddingX: 300,
  staticTextPaddingX: 0,
  symbol: { x: 130, width: 190 },
};

/**
 * One piece of official sticker art, which a card's stickers name by `id`. The
 * id is stored with the card, so it never changes.
 */
export const StickerArtSchema = z.object({
  id: z.string(),
  /** What it shows, for a picker to list and search. */
  name: z.string(),
  /**
   * The art alone, cut out: transparent round it, with none of its white
   * border, which the app draws.
   */
  src: AssetUrlSchema,
  /** Its size as printed, in px on the sheet. */
  width: z.number().positive(),
  height: z.number().positive(),
  /**
   * The printed sheet it is on: that card's set and collector number, and
   * where on it the middle of the art is.
   */
  printed: z.object({
    set: z.string(),
    number: z.string(),
    x: z.number(),
    y: z.number(),
  }),
});

export type StickerArt = z.infer<typeof StickerArtSchema>;

const PointSchema = z.object({ x: z.number(), y: z.number() });

/** A sticker of words, and its price in tickets where it has one. */
const StickerWordsSchema = z.object({
  text: z.string(),
  cost: z.number().int().positive().optional(),
});

/**
 * A sheet of stickers, on a `sticker_sheet` layout: words for a name, art,
 * abilities and power and toughness, each a sticker cut out of the sheet. The
 * app draws them over the frame art, with the line each is cut along, and can
 * save those lines for a cutting machine. The layout's `boxes` are there for
 * the schema; only its collector info is drawn beside the stickers.
 *
 * A kind with no place of its own here is still drawn on a sheet that has a
 * sticker of it, wherever its card says, on a `tile`.
 */
export const StickerConfigSchema = z.object({
  /** The art a sheet can be given, in the order a picker shows it. */
  library: z.array(StickerArtSchema).readonly(),
  /** The words it can be given, beside any a user types. */
  words: z
    .object({
      names: z.array(z.string()).readonly(),
      abilities: z.array(StickerWordsSchema).readonly(),
      powerToughness: z.array(StickerWordsSchema).readonly(),
    })
    .optional(),
  /**
   * Art: the white border round it and how far out from it the cut runs, in
   * px, and the places a sheet of this kind has art in.
   */
  art: z.object({
    border: z.number().nonnegative(),
    cut: z.number().nonnegative(),
    spots: z.array(BoundsSchema).readonly(),
  }),
  /**
   * The words of a name, spread along one row, and the least room between
   * two. Each is cut out as a box as tall as `cutHeight`.
   */
  names: z
    .object({ row: TextBoxSchema, gap: z.number(), cutHeight: z.number() })
    .optional(),
  /**
   * Abilities, stacked in one box that they share out by how long each is.
   * With `costs`, each has its price in a column centered on that `x`, and a
   * line in `divider` across the column from `left` to `right` between two.
   */
  abilities: z
    .object({
      box: TextBoxSchema,
      /**
       * For a sheet whose abilities are each a whole row of the box, cut out
       * with the row: how far apart the rows are, and how far in their words
       * start. Without it, each is cut out as a box round its own words, its
       * reminder text left behind.
       */
      rows: z.object({ gap: z.number(), inset: z.number() }).optional(),
      costs: z
        .object({
          x: z.number(),
          left: z.number(),
          right: z.number(),
          divider: z.string(),
        })
        .optional(),
    })
    .optional(),
  /**
   * Power and toughness, one box each, with what is cut out round it (the box
   * itself, unless it says), where the middle of its price goes, and that of
   * the small copy of it printed under the price.
   */
  powerToughness: z
    .array(
      z.object({
        box: TextBoxSchema,
        cut: BoundsSchema.extend({
          radius: z.number().nonnegative(),
        }).optional(),
        cost: PointSchema.optional(),
        label: PointSchema.optional(),
      }),
    )
    .readonly()
    .optional(),
  /**
   * What a sticker of words stands on where the frame art has no plate for it.
   */
  tile: z.object({ fill: z.string(), radius: z.number().nonnegative() }),
});

export type StickerConfig = z.infer<typeof StickerConfigSchema>;

/** What a dungeon can be made of. Each is a color of stone, not of mana. */
export const dungeonStones = [
  "brown",
  "blue",
  "green",
  "purple",
  "gray",
  "red",
  "white",
] as const;

export type DungeonStone = (typeof dungeonStones)[number];

const DungeonTextSchema = z.object({
  /** The largest it is set, in pt. */
  fontSize: z.number().positive(),
  /** From one line's baseline to the next, in font sizes. */
  lineHeight: z.number().positive(),
});

/**
 * A dungeon, on a `dungeon` layout: a map of rooms to go down through, whose
 * names and effects are the card's rules text. The app draws the map — ground,
 * walls and doors — from where its rooms are, over the frame art, and sets each
 * room's words in it. The layout's `boxes` are there for the schema; the name and
 * the collector info are drawn in theirs.
 *
 * The images are gray, and the app colors them: each is multiplied by a color
 * lightened by the image's own mean, `gray`, so what comes out is the color.
 */
export const DungeonConfigSchema = z.object({
  /**
   * Where the middle of the map's top left corner is, in px on the sheet, and
   * how big a cell of its grid is. A map is 16 cells wide, and 19 or so tall.
   */
  map: z.object({ x: z.number(), y: z.number(), cell: z.number().positive() }),
  /** The stone the map lies on, under the frame art, which leaves a hole for it. */
  plate: z.object({
    src: AssetUrlSchema,
    gray: z.number().positive().max(1),
    x: z.number(),
    y: z.number(),
  }),
  /** The wall and the mist are repeated over the whole map. */
  textures: z.object({
    wall: z.object({ src: AssetUrlSchema, gray: z.number().positive().max(1) }),
    /**
     * A sheet of floor tiles, `across` by `down` of them, each with its half of
     * the seams round it. The app lays one in every cell.
     */
    floor: z.object({
      src: AssetUrlSchema,
      gray: z.number().positive().max(1),
      across: z.number().int().positive(),
      down: z.number().int().positive(),
    }),
    mist: z.object({ src: AssetUrlSchema, gray: z.number().positive().max(1) }),
  }),
  /**
   * The colors of each stone. A plate's run down it: each is that color `at` a
   * share of the way down, and shades into the next.
   */
  stones: z.record(
    z.enum(dungeonStones),
    z.object({
      plate: z
        .array(z.object({ at: z.number().min(0).max(1), color: z.string() }))
        .min(1)
        .readonly(),
      wall: z.string(),
      floor: z.string(),
      mist: z.string(),
    }),
  ),
  /** The words in a room. All rooms are set at one size, as large as fits. */
  name: DungeonTextSchema,
  effect: DungeonTextSchema,
  /** Rules that are no room's go here, above a map that starts lower for them. */
  intro: TextBoxSchema,
});

export type DungeonConfig = z.infer<typeof DungeonConfigSchema>;

/**
 * A minigame, on a `minigame` layout. Its rules are the `abilities` box's, a
 * section under each heading in capitals. What it needs to be played, the first
 * line of its rules (`2 players | 2 packs | 5 min`), is a row of its own.
 */
export const MinigameConfigSchema = z.object({
  /** What the headings are painted. */
  headingColor: HexColorSchema,
  /**
   * Behind the row, and behind the sections on getting ready and on winning:
   * from the end of the section above to the start of the one below.
   */
  panel: z.object({ x: z.number(), width: z.number(), color: z.string() }),
  /** The row, centered in its box. Its panel is as tall as the box. */
  row: TextBoxSchema,
  /**
   * The picture before each part of the row, drawn at its own size. `players`
   * and `packs` have one for each number, the last for that many or more.
   */
  icons: z.object({
    players: z.array(AssetUrlSchema).min(1).readonly(),
    packs: z.array(AssetUrlSchema).min(1).readonly(),
    time: AssetUrlSchema,
    die: AssetUrlSchema,
    other: AssetUrlSchema,
  }),
  /**
   * At the foot of the card, centered on (`x`, `y`): `more` on a front that goes
   * on on its back, and `end` on any other side.
   */
  foot: z.object({
    more: AssetUrlSchema,
    end: AssetUrlSchema,
    x: z.number(),
    y: z.number(),
  }),
});

export type MinigameConfig = z.infer<typeof MinigameConfigSchema>;

/**
 * Where one of a layout's fixed dividers goes: the frame's `sectionDivider`,
 * drawn `length` long from (`x`, `y`) — rightwards for a horizontal one,
 * downwards for a vertical one, turned a quarter. `x`, `y` is on the line's
 * centre across its thickness, which the divider's own aspect ratio sets.
 * Measured on the sheet.
 */
export const SectionDividerPlacementSchema = z.object({
  x: z.number(),
  y: z.number(),
  length: z.number(),
  orientation: z.enum(["horizontal", "vertical"]).optional(),
});

export type SectionDividerPlacement = z.infer<
  typeof SectionDividerPlacementSchema
>;

/**
 * Moves the boxes above the rules text down when the text leaves room, so
 * short text shows more art — in whole `step`s, never more than `maxSteps`.
 *
 * The room is the `rules` box's height less the fitted text's and `padding`.
 * The listed `boxes`, every gradient anchored to one of them, and every
 * gradient and tinted image marked `slides`, go down by the slide; the
 * `rules` box's top goes down with them while its bottom stays, so the text,
 * centered in it, goes down by half. Everything else — collector info, power
 * and toughness — stays put.
 *
 * Only a card whose rules are drawn in the `rules` box slides: not a
 * planeswalker, Saga, Class or Case.
 */
export const RulesSlideSchema = z.object({
  padding: z.number().nonnegative(),
  step: z.number().positive(),
  maxSteps: z.number().int().nonnegative(),
  boxes: z.array(SlidingBoxEnum).readonly(),
});

export type RulesSlide = z.infer<typeof RulesSlideSchema>;

/**
 * Power and toughness laid out as a row from its right edge, for a frame that
 * prints them apart: the toughness ends at `right`, its symbol sits `gap`
 * left of it, the power ends `spacing` left of that symbol, and the power's
 * symbol sits `gap` left of the power. A wider number — `10`, `100`, `*`
 * — moves everything left of it.
 *
 * The symbols are the tinted images marked `ptSlot`. The `power` and
 * `toughness` boxes still give each number's font, size, color and height;
 * only their `x` and `width` are worked out. First face only, as tinted
 * images are.
 *
 * With no symbol drawn in either slot, say when a setting turns them off, the
 * two print as one `P/T` ending at `right`, in the `toughness` box's style.
 */
export const PowerToughnessRowSchema = z.object({
  right: z.number(),
  gap: z.number(),
  spacing: z.number(),
});

export type PowerToughnessRow = z.infer<typeof PowerToughnessRowSchema>;

/** The five colors and colorless, the keys of a mana symbol color map. */
export const ManaColorEnum = z.enum(["W", "U", "B", "R", "G", "C"]);

/** One layer of a symbol: its text in the symbol font, in one color. */
export const ManaSymbolLayerSchema = z.object({
  text: z.string().min(1),
  color: HexColorSchema,
});

export type ManaSymbolLayer = z.infer<typeof ManaSymbolLayerSchema>;

/**
 * Mana symbols drawn in a font the frame ships, in place of the app's own.
 *
 * `family` names one of the frame's `fonts`. `symbols` gives, per symbol as
 * it is written in a card's text (`{W}`, `{2}`, `{T}`), the layers it is
 * drawn as: each layer's text set at the same place, one over another in
 * order, each in its own color. A font whose glyphs are the parts of a symbol
 * (a disc, an icon, a shadow) can so draw every symbol in colors the frame
 * picks, without a glyph per color.
 *
 * A symbol keeps the room the app's own takes, so costs and rules text are
 * laid out as before: its layers are centered on that room, the widest layer
 * across it. The first layer takes the box's drop shadow or outline, and
 * among a rich box's words their `textShadow`. A symbol
 * not listed is drawn as the app draws it, in `manaSymbols`' colors, and so is
 * every symbol in a box the user has given symbols of their own.
 *
 * An app older than contract 1.16 draws every symbol its own way.
 */
export const ManaSymbolFontSchema = z.object({
  family: z.string().min(1),
  symbols: z.record(
    z.string().regex(/^\{[^{}]+\}$/, "a symbol as it is written, such as {W}"),
    z.array(ManaSymbolLayerSchema).min(1).readonly(),
  ),
});

export type ManaSymbolFont = z.infer<typeof ManaSymbolFontSchema>;

/**
 * How the card's mana symbols are drawn, wherever they appear: the mana cost,
 * rules text, abilities, and the keyword and flipside boxes alike.
 */
export const ManaSymbolStyleSchema = z.object({
  /**
   * `"filled"` is the usual solid pip. `"hollow"` draws the same symbols as a
   * ring with the glyph inside it, and a hybrid as two half rings.
   */
  style: z.enum(["filled", "hollow"]).optional(),
  /** The pip (or ring) color per mana color, in place of the app's. */
  colors: z.partialRecord(ManaColorEnum, HexColorSchema).optional(),
  /**
   * The glyph color per mana color, in place of the app's black. `C` is also
   * the glyph color of every symbol of no color: generic mana, `{C}`, `{T}`,
   * `{X}` and the like.
   */
  glyphColors: z.partialRecord(ManaColorEnum, HexColorSchema).optional(),
  /** Symbols drawn in a font the frame ships. See `ManaSymbolFontSchema`. */
  font: ManaSymbolFontSchema.optional(),
});

export type ManaSymbolStyle = z.infer<typeof ManaSymbolStyleSchema>;

const CrownRenderConfigSchema = z.object({
  x: z.number(),
  y: z.number(),
  nicknameCrownX: z.number().optional(),
  nicknameCrownY: z.number().optional(),
  /** Absolute canvas position of the nyx crown insert. When omitted, the
   * insert is centered horizontally on the crown and placed 2px below the
   * crown's top edge (matching the original m15 placement). */
  nyxInsertX: z.number().optional(),
  nyxInsertY: z.number().optional(),
  /** Override used in place of `nyxInsertY` when the card has a nickname
   * (the nickname crown sits at a different height, so the insert shifts). */
  nyxInsertNicknameY: z.number().optional(),
});

export type CrownRenderConfig = z.infer<typeof CrownRenderConfigSchema>;

export const defaultCrownConfig: CrownRenderConfig = {
  x: 192,
  y: 220,
};

/**
 * A nickname banner fitted to the card's true name: see
 * `NicknameRenderConfigSchema`'s `fitToName`.
 */
export const NicknameFitSchema = z.object({
  /** The width of the banner art's left end, drawn as it is. */
  left: z.number().int().nonnegative(),
  /** The width of the banner art's right end, drawn as it is. */
  right: z.number().int().nonnegative(),
  /** Space between the name and each end, in px. Defaults to 0. */
  padding: z.number().nonnegative().optional(),
});

export type NicknameFit = z.infer<typeof NicknameFitSchema>;

const NicknameRenderConfigSchema = z.object({
  x: z.number(),
  y: z.number(),
  /**
   * Fits the banner to the card's true name, the `nicknameTitle` box's text,
   * rather than drawing it at its own width. Its two ends are drawn as they
   * are, either side of the name, and the art between them is stretched to
   * span it: art whose middle is the same in every column, as a pixel-art
   * banner's is, stretches with no seam. The name shrinks to fit its box, so
   * the box is how wide the banner can grow. The banner goes wherever the
   * name is, so `x` is only used by apps older than contract 1.16, which
   * ignore this and draw the banner at `x` at its own width: set it where
   * the banner sits on a name of usual length, not to a placeholder.
   */
  fitToName: NicknameFitSchema.optional(),
});

export type NicknameRenderConfig = z.infer<typeof NicknameRenderConfigSchema>;

export const defaultNicknameConfig: NicknameRenderConfig = {
  x: 378,
  y: 577,
};

/**
 * A hint rendered under a template setting's control, for anything the label
 * alone can't carry — what the setting changes, or when to reach for it.
 * Optional everywhere; a setting without one renders exactly as before.
 */
const helperText = z.string().optional();

/**
 * True for a setting that is one card's to choose, with no sense as a default
 * for every card on the frame: which icon a card has. It is offered among a
 * card's own settings and left out of the frame's defaults. An app older than
 * contract 1.44 offers it in both.
 */
const cardOnly = z.boolean().optional();

export const TemplateSettingConfigSchema = z.union([
  z.object({
    type: z.literal("boolean"),
    label: z.string(),
    helperText,
    cardOnly,
    defaultValue: z.boolean(),
  }),
  z.object({
    type: z.literal("string"),
    label: z.string(),
    helperText,
    cardOnly,
    defaultValue: z.string(),
  }),
  z.object({
    type: z.literal("number"),
    label: z.string(),
    helperText,
    cardOnly,
    defaultValue: z.string(),
  }),
  z.object({
    type: z.literal("select"),
    label: z.string(),
    helperText,
    cardOnly,
    defaultValue: z.string(),
    options: z.array(z.string()),
    /**
     * A picture for an option, by the option's name. Where any option has one,
     * the select opens on a grid of the pictures in place of a list of names,
     * and an option with none shows its name there. A picture is shown cut
     * down to what it draws, so art made on the whole sheet can be given as it
     * is. An app older than contract 1.44 lists the names.
     */
    optionImages: z.record(z.string(), AssetUrlSchema).optional(),
  }),
]);

export type TemplateSettingConfig = z.infer<typeof TemplateSettingConfigSchema>;

export const TemplateSettingsConfigSchema = z.record(
  z.string(),
  TemplateSettingConfigSchema,
);

export type TemplateSettingsConfig = Record<string, TemplateSettingConfig>;

/** The parts of a card a frame or a layout can leave out for good. */
const DisabledFieldsSchema = z
  .array(z.enum(["setSymbol", "collectorInfo"]))
  .optional();

/**
 * The word "Artifact" torn off a card's type line and stuck elsewhere on it, as
 * hosts that are artifacts are printed. Such a card draws `images`, over the
 * layout's `tintedImages`, and leaves the word out of its type line. A card
 * without the word in its type line has none of this.
 */
export const ArtifactTagSchema = z.object({
  images: z.array(TintedImageSchema).min(1).readonly(),
  /** The type line's box on such a card. Defaults to `boxes.type`. */
  type: TextBoxSchema.optional(),
});

export type ArtifactTag = z.infer<typeof ArtifactTagSchema>;

/** How a layout draws the card's watermark, where it isn't as usual. */
export const WatermarkConfigSchema = z.object({
  /** Where it goes: centered, in 70% of the box. Defaults to the text box. */
  box: BoundsSchema.optional(),
  /** The color it is on this layout, until the card is given another. */
  color: HexColorSchema.optional(),
  /** How solid it is, 0–1. */
  opacity: z.number().min(0).max(1).optional(),
  /**
   * Pictures to draw in place of a watermark, by Scryfall's name for it: a
   * conspiracy's crown is pressed in wax. A card given a color for its
   * watermark, or one of its own, has that and not the picture.
   */
  images: z.record(z.string(), PlacedImageSchema).optional(),
});

export type WatermarkConfig = z.infer<typeof WatermarkConfigSchema>;

export const LayoutConfigSchema = z.object({
  boxes: CardBoxesSchema,
  tallBoxes: CardBoxesSchema.optional(),
  /** Boxes for 2-ability planeswalkers (overrides `boxes` when set). */
  twoAbilityBoxes: CardBoxesSchema.optional(),
  /**
   * The second face of a card that prints both faces on one side — split,
   * aftermath and flip cards. Drawn alongside `boxes`, which keeps describing
   * the first face. See `SecondFaceBoxesSchema`.
   */
  secondFaceBoxes: SecondFaceBoxesSchema.optional(),
  /**
   * The parts of the rules a `mutate`, `prototype` or `leveler` card prints
   * apart from the rest, in the order the card has them: one for the mutate
   * ability or the prototype, and one for each level. Left out, the rules are
   * all drawn in `boxes.rules`. See `RulesPartBoxesSchema`.
   *
   * On a `host` or an `augment`, since contract 1.39, the first is the trigger,
   * up to its comma or colon, and the second is what the card has before it,
   * such as Flying. `boxes.rules` is left with a host's effect, or an augment's
   * Augment ability. A third is for what comes before the trigger when it is a
   * sentence and not a keyword; without one, both go in the second.
   */
  rulesParts: z.array(RulesPartBoxesSchema).readonly().optional(),
  frameAssets: FrameAssetsSchema,
  masks: LayoutMasksSchema.optional(),
  /**
   * Masks for the planeswalker tall frame, used instead of `masks` wherever
   * `tallBoxes` is. The tall frame draws no color overlays, so `noBorder` is
   * the one that matters.
   */
  tallMasks: LayoutMasksSchema.optional(),
  planeswalkerConfig: PlaneswalkerRenderConfigSchema.optional(),
  sagaConfig: SagaRenderConfigSchema.optional(),
  sectionConfig: SectionRenderConfigSchema.optional(),
  stationConfig: StationRenderConfigSchema.optional(),
  planarConfig: PlanarRenderConfigSchema.optional(),
  stickerConfig: StickerConfigSchema.optional(),
  dungeonConfig: DungeonConfigSchema.optional(),
  minigameConfig: MinigameConfigSchema.optional(),
  /**
   * Dividers that stay put whatever the card says — an inset spell's rules
   * set off from its name and type line, and the inset from the card's own
   * rules beside it. Drawn with `frameAssets.sectionDivider`, so a layout
   * without one draws none.
   */
  sectionDividers: z.array(SectionDividerPlacementSchema).optional(),
  /** Painted over the art and under the text, in order. See `GradientSchema`. */
  gradients: z.array(GradientSchema).readonly().optional(),
  /** Shapes painted in the card's colors. See `TintedImageSchema`. */
  tintedImages: z.array(TintedImageSchema).readonly().optional(),
  /** What a host that is an artifact has. See `ArtifactTagSchema`. */
  artifactTag: ArtifactTagSchema.optional(),
  watermarkConfig: WatermarkConfigSchema.optional(),
  /**
   * An attraction's lights, 1 to 6, as they are when lit. The frame's own art
   * has them unlit, and each the card has lit is drawn over it.
   */
  attractionLights: z.array(PlacedImageSchema).length(6).readonly().optional(),
  /** Drawn in place of the type line's em dash. See `TypeLineDashSchema`. */
  typeLineDash: TypeLineDashSchema.optional(),
  /** The dot at the start of the type line. See `ColorIndicatorSchema`. */
  colorIndicator: ColorIndicatorSchema.optional(),
  rulesSlide: RulesSlideSchema.optional(),
  powerToughnessRow: PowerToughnessRowSchema.optional(),
  manaSymbols: ManaSymbolStyleSchema.optional(),
  crownConfig: CrownRenderConfigSchema.optional(),
  /**
   * `crownConfig` for the back face, where its crown sits in another place
   * than the front's. Used only with `backFrameAssets`.
   */
  backCrownConfig: CrownRenderConfigSchema.optional(),
  nicknameConfig: NicknameRenderConfigSchema.optional(),
  templateSettings: TemplateSettingsConfigSchema.optional(),
  /**
   * What this layout never draws, whatever the user's settings say: a
   * vanguard has no set symbol. On top of the frame's own (see
   * `TemplateConfigSchema`).
   */
  disabledFields: DisabledFieldsSchema,
  /**
   * The border this layout has until the user picks a border color: silver, say,
   * for cards printed with one. It needs a `border` mask, as a picked color does.
   * An older app leaves the border as the frame art has it.
   */
  borderColor: HexColorSchema.optional(),
  /** Per-color art box overrides (e.g. colorless planeswalkers need different art bounds). */
  colorArtOverrides: z.partialRecord(FrameColorEnum, BoundsSchema).optional(),
  /**
   * The art box of a card drawn in a `frameAssets.devoid` frame, which the art
   * shows through beyond its window. Without it the card's art keeps to
   * `boxes.art`.
   */
  devoidArt: BoundsSchema.optional(),
  /**
  /**
   * Which mask the two-color-hybrid colorless title/type wash overlay uses.
   * Defaults to "titleAndType" (recolors both the name and type boxes). Set
   * to "title" for templates (e.g. Borderless) whose type box shouldn't get
   * the colorless hybrid wash.
   */
  hybridTitleMask: z.enum(["title", "titleAndType"]).optional(),
  /**
   * Which color each section of the card — base frame, pinlines, text box,
   * bars, crown, nickname banner, P/T plate — is drawn in, where this layout
   * differs from the renderer's own choice. See `SectionColorsSchema`.
   */
  sectionColors: SectionColorsSchema.optional(),
  /**
   * Frame assets for the back face of double-faced cards (transform, modal
   * DFC). When present, the renderer swaps to these for `faceIndex === 1`.
   * Omitted for single-faced layouts.
   */
  backFrameAssets: FrameAssetsSchema.optional(),
  /** Section masks for the back face of double-faced cards. */
  backMasks: LayoutMasksSchema.optional(),
  /** Text box positions for the back face of double-faced cards. */
  backBoxes: CardBoxesSchema.optional(),
  /**
   * `tallBoxes`, `twoAbilityBoxes` and `tallMasks` for a planeswalker on the
   * back face, whose title or text colors differ from the front's. Each one
   * left out is the front's. Used only with `backFrameAssets`.
   */
  backTallBoxes: CardBoxesSchema.optional(),
  backTwoAbilityBoxes: CardBoxesSchema.optional(),
  backTallMasks: LayoutMasksSchema.optional(),
  /**
   * Boxes to use instead of `boxes`/`backBoxes` (or their saga-front/back
   * counterparts below) when the textless creature frame is in play — it
   * repositions the type/setSymbol/pt boxes. See `renderCardToCanvas.ts`.
   */
  creatureBoxes: CardBoxesSchema.optional(),
  backCreatureBoxes: CardBoxesSchema.optional(),
  /**
   * Masks to use instead of `masks`/`backMasks` (or their saga-front/back
   * counterparts below) when the textless creature frame is in play — its
   * baked-in PT plate changes the frame art's contours, so pinlines/border/
   * title masks shaped for the plain textless frame don't line up. See
   * `renderCardToCanvas.ts`.
   */
  creatureMasks: LayoutMasksSchema.optional(),
  backCreatureMasks: LayoutMasksSchema.optional(),
  /**
   * Boxes to use instead of `boxes` when the flipside PT box is present and
   * will actually render (the other face has power/toughness) — e.g. gives a
   * transforming Saga's abilities box a bit more clearance above it.
   */
  flipsidePtBoxes: CardBoxesSchema.optional(),
  /**
   * Saga-shaped boxes/assets/masks for a transform DFC's Saga face, keyed by
   * which physical side (front/back) that face happens to print on for a
   * given card — e.g. Fable of the Mirror-Breaker has its Saga on the front,
   * Clive, Ifrit's Dominant // Ifrit, Warden of Inferno has it on the back.
   * `boxes`/`frameAssets`/`masks` and `backBoxes`/`backFrameAssets`/`backMasks`
   * above always describe the OTHER (plain permanent) face for these layouts.
   * The renderer picks between these four sets per-face using `faceIndex`
   * plus whether that face's own (flattened) type line contains "Saga" —
   * see `renderCardToCanvas.ts`.
   */
  sagaFrontBoxes: CardBoxesSchema.optional(),
  sagaFrontFrameAssets: FrameAssetsSchema.optional(),
  sagaFrontMasks: LayoutMasksSchema.optional(),
  sagaFrontCreatureBoxes: CardBoxesSchema.optional(),
  sagaFrontCreatureMasks: LayoutMasksSchema.optional(),
  sagaBackBoxes: CardBoxesSchema.optional(),
  sagaBackFrameAssets: FrameAssetsSchema.optional(),
  sagaBackMasks: LayoutMasksSchema.optional(),
  sagaBackCreatureBoxes: CardBoxesSchema.optional(),
  sagaBackCreatureMasks: LayoutMasksSchema.optional(),
  /**
   * Frame assets for the *second* frame in a composited front face — used by
   * transforming MDFC cards (e.g. King T'Challa) whose front face is built
   * from the MDFC front frame's top half composited with the transform front
   * frame's bottom half. Only the front face (faceIndex 0) composites; the
   * back face renders normally from `backFrameAssets`. A Lesson, drawn as a
   * `transform` front with no other face, takes its bottom half from here
   * too, or from `backFrameAssets` in a layout without this. See
   * `drawCardToStage.ts`.
   */
  compositeFrameAssets: FrameAssetsSchema.optional(),
  /** Masks for the second frame in a composited front face (must ship
   * `bottomHalf`). See `compositeFrameAssets` above. */
  compositeMasks: LayoutMasksSchema.optional(),
});

export type LayoutConfig = z.infer<typeof LayoutConfigSchema>;

/**
 * The canvas a frame's boxes are measured against when it declares none.
 *
 * The full printed sheet including bleed — 2.72 x 3.7 in at 1200 DPI, or
 * 69.09 x 93.98 mm. The card face inside it is 63 x 88 mm, leaving roughly 3 mm
 * of bleed per edge.
 */
export const DEFAULT_CANVAS_WIDTH = 3264;
export const DEFAULT_CANVAS_HEIGHT = 4440;

export const TemplateConfigSchema = z.object({
  /**
   * Native pixel size this frame's box coordinates are authored in.
   *
   * Defaults to 3264 x 4440 when omitted: the full printed sheet *including*
   * bleed, 2.72 x 3.7 in (69.09 x 93.98 mm) at 1200 DPI. The card face inside
   * it is 63 x 88 mm, leaving roughly 3 mm of bleed on every edge — so box
   * coordinates are relative to the sheet, not to the card.
   */
  canvas: z
    .object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  /**
   * The card this frame is printed as, when that isn't 63 x 88 mm: the size of
   * its face, bleed excluded, and how many canvas px there are to an inch of
   * it. The face is in the middle of the canvas, or `bleedTopMm` from its top,
   * and what is left around it is bleed: leave at least the 0.12 in (3.05 mm)
   * a printer is sent on every edge. An oversized card is 88 x 126 mm.
   *
   * It says how the app trims a card, sizes it in a PDF and counts its DPI,
   * and moves no box: those are measured in canvas px either way. Added in
   * contract 1.35; an older app trims and prints the card as 63 x 88 mm.
   */
  printSize: z
    .object({
      widthMm: z.number().positive(),
      heightMm: z.number().positive(),
      dpi: z.number().positive(),
      /** From the canvas's top edge to the face's. Centered when omitted. */
      bleedTopMm: z.number().nonnegative().optional(),
    })
    .optional(),
  layouts: z.partialRecord(LayoutEnum, LayoutConfigSchema),
  // Alternate per-layout configs used instead of `layouts` when a non-default
  // frame variant is selected. Each key is a variant name (e.g. "textless",
  // "short") whose value is a map of layout → full `LayoutConfig`, the same
  // shape as `layouts`. Kept separate from `layouts` so UI that enumerates
  // supported card layouts (e.g. FrameSelection) isn't polluted with these
  // opt-in variants — each entry is a full `LayoutConfig` for a layout that
  // already exists in `layouts`, the same way `saga_creature` is a full
  // standalone config. The active variant is chosen by the `frameVariant`
  // template setting; see `getLayoutConfig`. A layout's own select setting
  // can name one too, for that layout alone: Borderless's "Adventure" setting
  // set to "inset" draws an Adventure from `alternateLayouts.inset.adventure`.
  // A layout's own boolean setting names one by its key: Oversized's
  // `useUniversesBeyondPlanes`, turned on, draws a plane from
  // `alternateLayouts.useUniversesBeyondPlanes.planar`.
  // The frame variant wins where both name a config for the card's layout.
  // Failing both, a variant named for the card's double-faced frame effect
  // (`DFC_ICON_EFFECTS`) draws it: `alternateLayouts.originpwdfc.transform_planeswalker` is M15's
  // Magic Origins planeswalkers, whose backs are printed unlike the rest.
  // So does one named for its set code: `alternateLayouts.sld.sticker_sheet`
  // draws a Secret Lair's sticker sheets as they are printed.
  alternateLayouts: z
    .record(z.string(), z.partialRecord(LayoutEnum, LayoutConfigSchema))
    .optional(),
  disabledFields: DisabledFieldsSchema,
});

export type TemplateConfig = z.infer<typeof TemplateConfigSchema>;

/**
 * A font the frame ships, for its text boxes to name in `fontFamily`.
 *
 * `family` is the frame's own name for it and only means something inside
 * this frame: the app keeps each frame's fonts apart, so a frame can neither
 * replace a font the app has (a `family` of "Beleren" is still the frame's
 * file, not the app's) nor clash with another frame's. A box naming a family
 * the frame does not ship gets the app's font of that name, as before.
 *
 * Ship only a font whose license lets it be redistributed. One entry per
 * weight and style; a family with a bold face lists it as a second entry.
 */
export const FrameFontSchema = z.object({
  family: z.string().min(1),
  src: AssetUrlSchema,
  weight: z.enum(["normal", "bold"]).optional(),
  style: z.enum(["normal", "italic"]).optional(),
  /**
   * How italic text in this family is drawn when the family ships no italic
   * face: flavor, reminder text and the true name under a nickname.
   * `"slant"`, the default, leaves it to the app to slant its upright faces,
   * as a browser makes up an italic, and as the app's own fonts with no
   * italic are drawn. `"upright"` draws it in the upright faces as they are,
   * for a pixel or display font that was never drawn to be slanted. A family
   * with an italic face of its own draws that whatever this says. One entry
   * of the family setting it sets it for the whole family.
   * Added in contract 1.19, when `"upright"` was the default; the default is
   * `"slant"` from 1.20. An app before 1.19 draws it upright.
   */
  italicFallback: z.enum(["upright", "slant"]).optional(),
  /**
   * The font's PostScript name, which a PSD export names its text layers by
   * so Photoshop finds the font when it is installed. Left out, a PSD export
   * leaves text in this font as pixels rather than a text layer.
   */
  postScriptName: z.string().optional(),
});

export type FrameFont = z.infer<typeof FrameFontSchema>;

/**
 * A frame that comes in another's bundle and is listed as a frame of its own.
 *
 * Without a `config` it is a style of the frame: the style's entry in
 * `config.alternateLayouts` is drawn, so its layouts are the only ones the frame
 * it makes has.
 */
export const FrameVariantSchema = z.object({
  /** What the frame it makes is called, on its own in a list: "Ninja Glitch". */
  name: z.string().min(1),
  previewImage: AssetUrlSchema,
  /** The frame's own, left out. */
  description: z.string().optional(),
  /** The frame's own, left out. */
  tags: z.array(z.string()).optional(),
  /**
   * All it is drawn with, for one that is more than a style: its layouts, with
   * styles of their own in `alternateLayouts`, and its canvas and print size.
   * Nothing of the frame's `config` is read then, so spread what they share.
   * Apps older than contract 1.43 don't have the variant at all.
   */
  config: TemplateConfigSchema.optional(),
  /** Its settings, for one with a `config`. The frame's own, left out. */
  templateSettings: TemplateSettingsConfigSchema.optional(),
});

export type FrameVariant = z.infer<typeof FrameVariantSchema>;

export const FrameSchema = z.object({
  name: z.string(),
  description: z.string(),
  previewImage: AssetUrlSchema,
  tags: z.array(z.string()),
  disabled: z.boolean().optional(),
  templateSettings: TemplateSettingsConfigSchema.optional(),
  /** Fonts the frame ships. See `FrameFontSchema`. */
  fonts: z.array(FrameFontSchema).readonly().optional(),
  /**
   * The other frames in the bundle, listed as frames of their own: styles, by
   * their name in `config.alternateLayouts`, and frames with a `config` of their
   * own, by any other name. A card keeps which it is on by this key, so renaming
   * one is taking it away. Leave each style in the `frameVariant` setting too: an
   * app older than contract 1.43 offers it there, and one that lists it doesn't
   * offer it twice.
   */
  variants: z
    .record(
      // It is in the names of files and in the id a card keeps.
      z
        .string()
        .regex(
          /^[A-Za-z0-9]+(?:[ _-][A-Za-z0-9]+)*$/,
          "a variant's key is letters and digits, with single spaces, hyphens or underscores between them",
        ),
      FrameVariantSchema,
    )
    .optional(),
  config: TemplateConfigSchema,
});

export type Frame = z.infer<typeof FrameSchema>;

/** Whether a frame exposes any template settings (frame-level or per-layout). */
export function frameHasTemplateSettings(frame: Frame): boolean {
  const frameLevel = Boolean(
    frame.templateSettings && Object.keys(frame.templateSettings).length > 0,
  );
  const layoutLevel = Object.values(frame.config.layouts).some((l) =>
    Boolean(l.templateSettings),
  );
  return frameLevel || layoutLevel;
}

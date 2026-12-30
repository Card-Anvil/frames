/**
 * How a frame is drawn for one card: which art a card selects and where each
 * piece goes, which cutouts and border recolor apply, which template settings
 * are in effect, and how text boxes resolve and are styled.
 *
 * Card Anvil owns the card parsing — reading a Scryfall card into
 * `FrameDetails` — and this owns everything downstream of it. It all used to
 * live in the app; it moved here so the studio and the renderer cannot drift
 * on it.
 *
 * A separate entry point from the main one: nothing on the packaging path
 * needs it, and frames themselves never import it.
 */
export {
  CROWN_BLACK_BAR,
  DEFAULT_PT_IMAGE,
  NYX_INSERT_FALLBACK_X,
  type Placed,
  type Placement,
  type PlacementConfig,
  placeAsset,
  placementOrigin,
} from "./assetPlacement.js";
export {
  type BorderStateInput,
  borderStateFor,
  ringMaskFor,
} from "./border.js";
export {
  type OverrideState,
  overrideMatches,
  resolveBoxOverrides,
  resolveSecondFaceBoxOverrides,
} from "./boxOverrides.js";
export { splitVariants, variantFrameId } from "./frameVariants.js";
export {
  type RgbColor,
  getReadableTextColor,
  parseNormalizedCssColor,
  relativeLuminance,
} from "./color.js";
export {
  type ColorIndicatorBox,
  type ColorIndicatorPlacement,
  DEFAULT_INDICATOR_COLORS,
  DEFAULT_INDICATOR_RING_COLOR,
  type IndicatorBevel,
  type IndicatorWedge,
  indicatorBevelShade,
  indicatorColorOrder,
  layOutColorIndicator,
} from "./colorIndicator.js";
export { type FrameCutoutInput, frameCutoutMasks } from "./cutouts.js";
export {
  type BannerColors,
  type DecorationCard,
  type DecorationFacts,
  type DecorationSettings,
  type DecorationState,
  crownColors,
  decorationsFor,
  identityColors,
  nicknameColors,
  ptBoxColor,
  resolveCrownAsset,
  resolveCrownNicknameAsset,
  resolveNicknameAsset,
  resolveNyxInsertAsset,
  resolvePtBoxAsset,
  withNicknameCrown,
} from "./decorations.js";
export {
  COLOR_ORDER,
  type CardShape,
  type FrameDetails,
  type FrameFamily,
  type FrameLayers,
  type FrameOverlay,
  LAYERS,
  type OverlayMaskName,
  type SelectOptions,
  colorToken,
  drawnSectionColors,
  familyFor,
  frameDetailsFor,
  frameFamily,
  makeFamilyRef,
  orderColors,
  pinlineColors,
  printedColorOrder,
  selectFrameLayers,
  selectStorybookFrameLayers,
  splitTwoColor,
  overlayMasks,
} from "./frameLayers.js";
export {
  type PaintStop,
  cardColorParts,
  gradientOffsetY,
  gradientStops,
  paintedFor,
  tintColor,
} from "./paint.js";
export {
  type ResolvedSectionColors,
  type SectionColor,
  sectionColorsFor,
  singleSectionColor,
} from "./sectionColors.js";
export {
  type ResolvedBaseFrame,
  hasFrameArt,
  resolveBaseFrame,
  resolveFrameAsset,
} from "./resolveFrameAsset.js";
export { type ManaSlotImage, manaSlotLeft, manaSlotX } from "./manaSlot.js";
export {
  type NicknameSpan,
  alignedTextLeft,
  nicknameBannerSpan,
} from "./nicknameFit.js";
export {
  type PowerToughnessRowPlacement,
  type PowerToughnessRowWidths,
  powerToughnessRow,
} from "./powerToughnessRow.js";
export { rulesSlideOffset, slideBoxes } from "./rulesSlide.js";
export { isSnowCard, usesSnowFrames, withSnowFrames } from "./snow.js";
export {
  basicLandMarkColor,
  isCompanionCard,
  isDraftCard,
  isMiracleCard,
  isSpreeCard,
} from "./treatments.js";
export type { BasicLandSource, TreatmentSource } from "./treatments.js";
export {
  type TypeLineDashLayout,
  type TypeLineDashMetrics,
  type TypeLineParts,
  layOutTypeLineDash,
  splitTypeLine,
  typeLineDashWidth,
} from "./typeLineDash.js";
export {
  type SettingValue,
  type TemplateSettingValues,
  layoutTemplateSettings,
  mergeTemplateSettings,
  templateSettingDefaults,
} from "./settings.js";
export {
  TEXT_SHADOW_COLOR,
  type TextOutline,
  type TextShadow,
  textOutlineFor,
  textShadowFor,
  richTextShadowFor,
} from "./textStyle.js";
export {
  type Matrix,
  type Point,
  type Size,
  applyMatrix,
  sheetVectorInTurned,
  turnMatrix,
  turnPlacement,
  turnedBoundsOnSheet,
  turnedSheetSize,
  turnedVectorOnSheet,
} from "./turn.js";
export {
  TOMBSTONE_EFFECT,
  TOMBSTONE_KEYWORDS,
  hasTombstone,
  resolveTombstoneIcon,
} from "./tombstone.js";
export { resolveTransformIcon } from "./transformIcon.js";

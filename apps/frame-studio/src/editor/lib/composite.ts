import type {
  FrameAssets,
  FrameColor as FrameColorToken,
} from "@cardanvil/frame-kit";
import type {
  BannerColors,
  CardShape,
  DecorationCard,
  OverrideState,
  Placement,
  PlacementConfig,
} from "@cardanvil/frame-kit/layout";

import type { FramePayload, FrameSlot } from "../api/types.js";
import { atPath, masksIn } from "./frameModel.js";
// A copy of Card Anvil's `src/assets/globalMasks/rightHalf.png`.
import sharedRightHalf from "#/editor/assets/rightHalf.png";
import { kitLayout, frameKit } from "#/editor/kit";

/** One image to draw, with whatever masks clip it. */
export interface ArtLayer {
  readonly id: string;
  readonly url: string;
  readonly placement: Placement;
  /**
   * The frame body — base art and section overlays — or something drawn over
   * it. The frame cutouts and the border recolor apply to the body alone.
   */
  readonly part: "frame" | "decoration";
  /** Clips this layer to a section of the frame. */
  readonly maskUrl?: string;
  readonly secondaryMaskUrl?: string;
  /** Blend colour only, keeping the alpha underneath. */
  readonly preserveAlpha?: boolean;
  /** Paints the art this colour, keeping its alpha. */
  readonly recolor?: string;
}

export interface CompositeInput {
  readonly payload: FramePayload;
  readonly assetSlot: FrameSlot | undefined;
  readonly maskSlot: FrameSlot | undefined;
  readonly boxSlot: FrameSlot | undefined;
  readonly shape: CardShape;
  /** Nickname text and power/toughness, which decide the banners. */
  readonly card: Omit<DecorationCard, "isLegendary">;
  readonly useNyxBorder: boolean;
  /** Template settings that swap in alternate crown art. */
  readonly useNyxInsert: boolean;
  readonly useUBCrowns: boolean;
  /** Card Anvil's border color setting; null when none is picked. */
  readonly borderColor: string | null;
  /** The "No Border" and "Color Entire Border" template settings. */
  readonly useNoBorder: boolean;
  readonly useFullBorder: boolean;
  /** Section masks switched on for inspection, applied over everything. */
  readonly inspectMasks: ReadonlySet<string>;
  /**
   * The render the layout's `sectionColors` rules are matched against, as
   * text box `overrides` are. Without one, the card's colors with the
   * default border and no settings.
   */
  readonly renderState?: OverrideState;
}

export interface CompositeResult {
  readonly layers: readonly ArtLayer[];
  /** Cut out of the frame body, in the renderer's order. */
  readonly frameCutoutUrls: readonly string[];
  /** The border ring to recolor, over the frame body once it is cut. */
  readonly ring?: { readonly maskUrl: string; readonly color: string };
  /** Masks applied as cutouts over the finished stack. */
  readonly cutoutUrls: readonly string[];
  /** Set when the requested base art was missing and another colour stood in. */
  readonly fallbackNote?: string;
}

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined;

/**
 * The payload's `frame` is the schema-validated frame, serialized to JSON with
 * asset URLs rewritten — so a slot the server labelled `kind: "assets"` really
 * is a `FrameAssets`. That is asserted once, here, rather than at every use.
 */
const asFrameAssets = (value: unknown): FrameAssets | undefined =>
  asRecord(value) as FrameAssets | undefined;

/**
 * The art a card shape selects, stacked the way the renderer stacks it.
 *
 * The frame body is derived, not picked: `selectFrameLayers` decides the base
 * frame and the section overlays exactly as Card Anvil does, so a two-colour
 * gold card gets split pinlines and a hybrid pair renders as two halves —
 * without the studio guessing. Decorations (crowns, nicknames, PT plates) stay
 * manual toggles, because whether a card is legendary or nicknamed is a
 * property of the card, not of the frame.
 *
 * The border settings are the renderer's too: the frame body loses whatever
 * `frameCutoutMasks` cuts ("No Border", the legendary crown's space, the
 * extended-art silhouette), and a border color recolors the ring
 * `ringMaskFor` picks.
 */
export function composite(input: CompositeInput): CompositeResult {
  const {
    payload,
    assetSlot,
    maskSlot,
    boxSlot,
    shape,
    card,
    useNyxBorder,
    useNyxInsert,
    useUBCrowns,
    borderColor,
    useNoBorder,
    useFullBorder,
    inspectMasks,
    renderState,
  } = input;

  const assets = assetSlot
    ? asFrameAssets(atPath(payload.frame, assetSlot.path))
    : undefined;
  const masks = masksIn(payload, maskSlot);
  if (!assets) {
    return { layers: [], frameCutoutUrls: [], cutoutUrls: [] };
  }

  // Card Anvil splits a pair's two colours with a mask of its own where a
  // layout ships none, and frames are told to ship none: the same mask here,
  // or a halved base would draw in its left colour alone.
  const maskUrl = (name: string): string | undefined => {
    const url = asRecord(masks)?.[name];
    if (typeof url === "string") {
      return url;
    }
    return name === "rightHalf" ? sharedRightHalf : undefined;
  };

  const family = kitLayout.familyFor(shape, useNyxBorder);
  const details = kitLayout.frameDetailsFor(shape);
  const layoutPath = boxSlot?.path.slice(0, -1) ?? [];
  const hybridTitleMask = atPath(payload.frame, [
    ...layoutPath,
    "hybridTitleMask",
  ]);
  // The colours the layout's `sectionColors` rules decide for this card, as
  // the renderer decides them; every other section keeps its usual colour.
  const rules = frameKit.SectionColorsSchema.safeParse(
    atPath(payload.frame, [...layoutPath, "sectionColors"]),
  );
  const decided = kitLayout.sectionColorsFor(
    details,
    rules.success ? rules.data : undefined,
    renderState ?? {
      border: "default",
      settings: {},
      frameColor: kitLayout.colorToken(details.background),
      pinlines: kitLayout.pinlineColors(details.pinlines),
      hybrid: details.isHybrid,
    },
    shape,
  );
  const selectOptions = {
    family,
    ...(hybridTitleMask === "title"
      ? { hybridTitleMask: "title" as const }
      : {}),
    sectionColors: decided,
    hasPinlineMask: maskUrl("pinlines") !== undefined,
    hasAdventureTitleMask: maskUrl("adventureTitleAndType") !== undefined,
    isAdventureHybrid: details.isHybrid,
  };
  // A storybook Adventure colours its pages on their own, as the renderer
  // does for a layout with an `adventureRules` mask. A shape has no adventure
  // of its own, so the left page takes the card's colours.
  const selected =
    maskUrl("adventureRules") !== undefined
      ? kitLayout.selectStorybookFrameLayers(details, "", selectOptions)
      : kitLayout.selectFrameLayers(details, selectOptions);

  const layers: ArtLayer[] = [];

  const resolvedBase = kitLayout.resolveBaseFrame(assets, selected.baseFrame);
  if (resolvedBase) {
    layers.push({
      id: `${selected.baseFrame.family}.${selected.baseFrame.color}`,
      url: resolvedBase.url,
      placement: kitLayout.placeAsset(
        `${resolvedBase.ref.family}.${resolvedBase.ref.color}`,
      ),
      part: "frame",
    });
  }

  // A substituted base frame was not what the overlays were composed for, so
  // the renderer drops them; the studio does the same and says why.
  const usedFallback = resolvedBase?.usedFallback === true;
  if (!usedFallback) {
    for (const overlay of selected.overlays ?? []) {
      const url = kitLayout.resolveFrameAsset(assets, overlay.frame);
      const { mask, secondaryMask } = kitLayout.overlayMasks(overlay, {
        rulesRight: maskUrl("rulesRight"),
      });
      const primary = maskUrl(mask);
      if (url === undefined || primary === undefined) {
        continue; // a frame without that art or that mask simply skips it
      }
      layers.push({
        id: `${overlay.frame.family}.${overlay.frame.color}/${overlay.mask}`,
        url,
        placement: kitLayout.placeAsset(
          `${overlay.frame.family}.${overlay.frame.color}`,
        ),
        part: "frame",
        maskUrl: primary,
        ...(secondaryMask ? { secondaryMaskUrl: maskUrl(secondaryMask) } : {}),
        ...(overlay.preserveAlpha === true ? { preserveAlpha: true } : {}),
      });
    }
  }

  // Decorations: which ones a card gets, and in what colour, are decided the
  // same way the renderer decides them — legendary gets a crown, nickname text
  // gets a plate, power *and* toughness get a PT box — so the studio shows what
  // the app would show instead of asking the author to guess.
  const numbersAt = (
    ...path: string[]
  ): { x: number; y: number } | undefined => {
    const value = asRecord(atPath(payload.frame, path));
    return typeof value?.x === "number" && typeof value.y === "number"
      ? (value as unknown as { x: number; y: number })
      : undefined;
  };

  // `isLegendary` is a type-line switch, so it lives with the other type
  // switches in the shape rather than being restated here.
  const wanted = kitLayout.decorationsFor({
    ...card,
    isLegendary: shape.isLegendary,
  });
  const hasNickname = wanted.nickname;

  /** A banner colour is one token, or two halves for a two-colour card. */
  const halves = (colors: BannerColors): FrameColorToken[] =>
    Array.isArray(colors) ? colors : [colors];

  // A frame whose crown art already includes the nickname needs no separate
  // plate, and it is that crown the nickname positions are for: the same
  // tests the renderer makes.
  const crown = decided.crown ?? kitLayout.crownColors(details, shape);
  const crownCarriesNickname =
    hasNickname &&
    wanted.crown &&
    halves(crown).some(
      (color) =>
        kitLayout.resolveCrownAsset(assets, color, {
          nickname: true,
          useUBCrowns,
        }) !==
        kitLayout.resolveCrownAsset(assets, color, {
          nickname: false,
          useUBCrowns,
        }),
    );

  const crownAt = (key: string) =>
    asRecord(atPath(payload.frame, [...layoutPath, key])) as
      | PlacementConfig["crownConfig"]
      | undefined;
  const isBack = (boxSlot?.path.at(-1) ?? "").startsWith("back");
  const placement: PlacementConfig = {
    crownConfig:
      (isBack ? crownAt("backCrownConfig") : undefined) ??
      crownAt("crownConfig"),
    nicknameConfig: numbersAt(...layoutPath, "nicknameConfig"),
    ...(boxSlot ? { ptImage: numbersAt(...boxSlot.path, "ptImage") } : {}),
    crownCarriesNickname,
  };

  const addDecoration = (
    id: string,
    url: string | undefined,
    recolor?: string,
  ) => {
    if (url !== undefined) {
      layers.push({
        id,
        url,
        placement: kitLayout.placeAsset(id, placement),
        part: "decoration",
        ...(recolor === undefined ? {} : { recolor }),
      });
    }
  };

  // The strip reads as the border showing through behind the crown, so it
  // takes the border color too — whether or not the ring itself can.
  if (wanted.crownBlackBar && typeof assets.black === "string") {
    addDecoration("black", assets.black, borderColor ?? undefined);
  }

  if (wanted.crown) {
    for (const color of halves(crown)) {
      addDecoration(
        `crown.${color}`,
        kitLayout.resolveCrownAsset(assets, color, {
          nickname: hasNickname,
          useUBCrowns,
        }),
      );
    }
    if (useNyxInsert) {
      for (const color of halves(crown)) {
        addDecoration(
          `crown.nyxInsert.${color}`,
          kitLayout.resolveNyxInsertAsset(assets, color, useUBCrowns),
        );
      }
    }
  }

  if (hasNickname && !crownCarriesNickname) {
    for (const color of halves(
      decided.nickname ?? kitLayout.nicknameColors(details, shape),
    )) {
      addDecoration(
        `nickname.${color}`,
        kitLayout.resolveNicknameAsset(assets, color),
      );
    }
  }

  if (wanted.ptBox) {
    const color =
      decided.pt === undefined
        ? kitLayout.ptBoxColor(details, shape)
        : kitLayout.singleSectionColor(decided.pt);
    addDecoration(`pt.${color}`, kitLayout.resolvePtBoxAsset(assets, color));
  }

  // What the renderer does to the frame body for these settings: the same
  // cutouts in the same order, then the ring recolor over what is left.
  const frameCutoutUrls = kitLayout.frameCutoutMasks({
    masks,
    frameAssets: assets,
    useNoBorder,
    isLegendary: shape.isLegendary === true,
    hasNickname,
    frameColor: resolvedBase?.ref.color ?? selected.baseFrame.color,
    isTallFrame: selected.baseFrame.family === "tall",
  });
  const ringMask = kitLayout.ringMaskFor(masks, useFullBorder);

  const cutoutUrls = [...inspectMasks]
    .map((name) => maskUrl(name))
    .filter((url): url is string => url !== undefined);

  return {
    layers,
    frameCutoutUrls,
    ...(borderColor && ringMask
      ? { ring: { maskUrl: ringMask, color: borderColor } }
      : {}),
    cutoutUrls,
    ...(usedFallback
      ? {
          fallbackNote:
            `no ${selected.baseFrame.family} "${selected.baseFrame.color}" art — ` +
            `using ${resolvedBase.ref.family} "${resolvedBase.ref.color}"; overlays dropped`,
        }
      : {}),
  };
}

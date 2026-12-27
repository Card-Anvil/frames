import { z } from "zod";

/**
 * Mirrors `ScryfallLayout` from `@scryfall/api-types`.
 *
 * Inlined as a literal on purpose: that package ships TypeScript source rather
 * than compiled JavaScript (`"main": "index.ts"`) and exports a runtime enum,
 * so depending on it would make this package unusable outside a bundler that
 * transpiles `node_modules`. Card Anvil's `src/models/layout.sync.test.ts`
 * fails if the two ever drift.
 */
export const SCRYFALL_LAYOUTS = [
  "normal",
  "split",
  "flip",
  "transform",
  "modal_dfc",
  "meld",
  "leveler",
  "class",
  "saga",
  "adventure",
  "mutate",
  "prototype",
  "battle",
  "planar",
  "scheme",
  "vanguard",
  "token",
  "double_faced_token",
  "emblem",
  "augment",
  "host",
  "art_series",
  "reversible_card",
] as const;

export type ScryfallLayoutName = (typeof SCRYFALL_LAYOUTS)[number];

/**
 * Card shapes that Scryfall does not distinguish but frames must: a
 * planeswalker is `normal` to Scryfall, yet needs its own box geometry. Crossed
 * with every Scryfall layout to form `<layout>_<special>`.
 *
 * `station` is a card with the Station keyword — a Spacecraft or a Planet —
 * whose rules print as a block of text above a band for each charge counter
 * threshold. Scryfall files these under `normal`, but only a frame with a
 * `<layout>_station` layout draws one: a regular layout would set its
 * thresholds as plain rules text.
 *
 * `case` is here for compatibility only. Scryfall files a Case under a `case`
 * layout of its own (see `additionalLayouts`), and Card Anvil keys every Case
 * card there, so a `<layout>_case` key is never looked up.
 */
export const specialLayouts = ["planeswalker", "case", "station"] as const;

const customLayouts = SCRYFALL_LAYOUTS.flatMap((layout) =>
  specialLayouts.map((special) => `${layout}_${special}` as const),
);

/**
 * Explicit additional layouts not covered by the `specialLayouts` cross-product.
 * `saga_transform`/`saga_transform_creature` cover a transform DFC where EITHER
 * face is a Saga — which physical side it is on varies per card and is resolved
 * at render time, not by separate keys.
 *
 * `omen` and `prepare` join `adventure` as the layouts that print a second
 * spell inset in the text box (see the `inset*` boxes in `frame.ts`). Scryfall
 * files Omen cards under `adventure`, told apart only by the inset's type
 * line, but their frame art differs, so frames key them separately. `prepare`
 * is a layout Scryfall does return; it is listed here rather than in
 * `SCRYFALL_LAYOUTS` because `@scryfall/api-types` predates it, and that list
 * has to match the package.
 *
 * `aftermath` is to `split` what `omen` is to `adventure`: Scryfall files an
 * aftermath card under `split`, told apart only by its Aftermath keyword, but
 * it prints its first half upright and its second sideways where a split card
 * turns both.
 *
 * `split_fuse` is a split card with Fuse, which Scryfall tells apart only by
 * its keyword too. Its Fuse line prints once, in a bar under both halves, and
 * a frame that draws the bar needs frames, masks and boxes of its own for it.
 * Without this layout such a card is drawn with `split`.
 *
 * `room` is a Room (Bottomless Pool // Locker Room): a `split` to Scryfall
 * too, but printed with one wide art over both doors and one type line under
 * it. A frame without this layout does not draw Rooms.
 *
 * `case` is a layout Scryfall returns for Case cards (e.g. Case of the Burning
 * Masks), listed here rather than in `SCRYFALL_LAYOUTS` for the reason
 * `prepare` is: `@scryfall/api-types` predates it.
 *
 * `sticker_sheet` is a sheet of stickers (Unfinity's and later ones), which
 * Scryfall files under `normal`. A frame draws it through `stickerConfig`.
 *
 * `conspiracy`, `attraction` and `contraption` are named for the type each has
 * on its type line, and `normal` to Scryfall. A frame without one of them draws
 * the card with `normal`.
 *
 * `dungeon` is a dungeon to venture into, `normal` to Scryfall too. A frame draws
 * its map through `dungeonConfig`; one without the layout draws no dungeons.
 *
 * `helper` is a card that explains a rule, like The Monarch or The Initiative,
 * whose type line is only "Card". It is a token to Scryfall, and a frame without
 * the layout draws it with `token`.
 *
 * `theme_card` is the card in front of a Jumpstart pack or a themed deck, with its
 * theme's name and color, which Scryfall files under `front_card`. A frame
 * without the layout draws none.
 *
 * `ring` is The Ring, an emblem whose abilities are each in a box of their own,
 * and what is on its back. A frame without the layout draws both sides with
 * `emblem`, or with `token` where it has no emblem either.
 *
 * `minigame` is a card with the rules of a game to play with boosters, a token to
 * Scryfall in a set of its own. A frame without the layout draws it with `helper`.
 */
export const additionalLayouts = [
  "saga_creature",
  "saga_transform",
  "saga_transform_creature",
  "omen",
  "prepare",
  "aftermath",
  "split_fuse",
  "room",
  "case",
  "sticker_sheet",
  "conspiracy",
  "attraction",
  "contraption",
  "dungeon",
  "helper",
  "theme_card",
  "ring",
  "minigame",
] as const;

export const layouts = [
  ...SCRYFALL_LAYOUTS,
  ...customLayouts,
  ...additionalLayouts,
] as const;

export const LayoutEnum = z.enum(layouts);

export type Layout = z.infer<typeof LayoutEnum>;

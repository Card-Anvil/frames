# Card Anvil frames

The frame templates [Card Anvil](https://cardanvil.app) ships, and the
contract third-party frames are authored against.

Card Anvil consumes this repository as a git submodule and compiles the frame
packages from source. It is also the reference implementation: a frame here is
built exactly the way a frame anywhere else should be.

| Package                                                                                    | What it is                                                                                                 |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| [`@cardanvil/frame-kit`](packages/frame-kit)                                               | The contract — schemas, types, authoring helpers, and the distributable manifest format. Published to npm. |
| [`@cardanvil/frame-m15`](packages/frame-m15)                                               | The Magic 2015 frame.                                                                                      |
| [`@cardanvil/frame-borderless`](packages/frame-borderless)                                 | The Borderless frame.                                                                                      |
| [`@cardanvil/frame-borderless-source-material`](packages/frame-borderless-source-material) | The Borderless Source Material frame.                                                                      |
| [`@cardanvil/frame-extended`](packages/frame-extended)                                     | Extended Art, derived from M15 and Borderless.                                                             |
| [`@cardanvil/frame-oversized`](packages/frame-oversized)                                   | M15 on an oversized card, 88 x 126 mm.                                                                     |
| [`@cardanvil/frame-japan-showcase`](packages/frame-japan-showcase)                         | The Japan Showcase frame.                                                                                  |

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm lint
```

Node 24+ and pnpm (both pinned — `pnpm install` will tell you if you are off).

---

## What a frame is

**A frame is data, not code.** A package exports one `Frame` object: box
geometry, asset URLs, and a handful of render knobs. Nothing in a frame runs at
render time — Card Anvil's renderer reads the object and draws from it.

That constraint is what makes frames distributable. A frame can be serialized to
a `frame.json` plus a folder of images and loaded by an app that never compiled
it, precisely because there is no behaviour to carry across.

```ts
import { type Frame, withCollectorInfoDefaults } from "@cardanvil/frame-kit";

import preview from "./preview.jpg";
import { regularLayoutConfig } from "./regular/config";

export const myFrame = {
  name: "My Frame",
  description: "A frame",
  previewImage: preview,
  tags: ["Custom"],
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(regularLayoutConfig, collectorBounds),
    },
  },
} as const satisfies Frame;
```

`as const satisfies Frame` is the idiom: `satisfies` type-checks the object
against the contract, `as const` keeps the literal types.

## The coordinate space

Every box is **absolute pixels** on a **3264 × 4440** canvas.

⚠ **A Magic card face is 63 × 88 mm.** It is _not_ 2.5 × 3.5 inches — that is the
poker-card size, and the difference is 0.5 mm across and 0.9 mm tall, roughly
24 × 43 pixels at 1200 DPI. Write millimetres. If you must write inches, the card
is 2.48 × 3.46 in.

The canvas is **not** the card face: it is the full printed sheet **including
bleed** — 2.72 × 3.7 in (69.09 × 93.98 mm) at 1200 DPI, leaving about 3 mm of
bleed on every edge. A box at `y: 0` therefore sits in the bleed, above the top
of the card.

Override the canvas per frame with `config.canvas` if your art is authored at a
different size.

A frame printed as a card of another size says so in `config.printSize`, as
`frame-oversized` does: the face in millimetres, and how many canvas pixels are
an inch of it. The face is centered on the canvas unless `bleedTopMm` says how
far down it starts. It decides how a card is
trimmed and sized in print, and moves none of your boxes.

`fontSize` is in **points**, not pixels; the renderer converts.

## Assets are barrels

An asset directory exports its images by name, and that barrel _is_ a valid
asset set:

```ts
// regular/base/index.ts
export { default as w } from "./w.png";
export { default as u } from "./u.png";
// …
```

```ts
import * as base from "./base";

export const regularLayoutConfig: LayoutConfig = {
  boxes,
  frameAssets: { base },
};
```

⚠ **A barrel must export only keys the field accepts.** Passing a whole barrel
type-checks even when it carries extra exports — excess property checks do not
apply to namespace objects — so the extra keys enter the frame silently. Where
the field is keyed by an enum this fails validation; where it is a plain object
the keys are quietly dropped when the frame is packaged. `frame-borderless`
narrows its DFC icon barrels for exactly this reason; see
[`transform/icons/dfcIconSets.ts`](packages/frame-borderless/src/transform/icons/dfcIconSets.ts).

### Trimming art

Author art on the full sheet so it lines up by itself, but where a field takes a
position, ship it trimmed: a renderer pays for every pixel of an image,
transparent or not. `frame-kit trim --shared` cuts a set of images to the one
rectangle holding all of their visible pixels and prints its position:

```bash
frame-kit trim --shared packages/frame-m15/src/saga/abilities/banner/**/*.png
# Every image was cut to 244 × 2787 at (237, 811) on the sheet.
```

```ts
saga: { banner, bannerMasks, /* … */ bannerOrigin: { x: 237, y: 811 } },
```

The pixels and colour profile are kept exactly. Today `saga.bannerOrigin` is the
field that takes a position; every other asset is drawn as a full sheet.

### Colors

`w u b r g m a c l v` — WUBRG, gold (`m`), artifact (`a`), colorless (`c`),
land (`l`), vehicle (`v`). Land is always lowercase `l`.

Base frames additionally accept `c2`, the hybrid title/type wash used by
two-color split rendering. `c2` is valid only in the `base` family, and falls
back to `c` when absent.

## Layouts

`config.layouts` is keyed by layout name: every Scryfall layout, plus a
`<layout>_planeswalker` / `<layout>_case` / `<layout>_station` cross-product for
shapes Scryfall does not distinguish but frames must, plus `saga_creature`, `saga_transform`,
`saga_transform_creature`, `omen`, `prepare` and `aftermath`. A frame only
declares the layouts it supports; unsupported ones show as disabled in the app.

A planeswalker token is a `token_planeswalker`. A frame without that layout draws one with
`normal_planeswalker`.

`adventure`, `omen` and `prepare` cards print a second spell inset in the text
box. A layout for one places it with the `insetTitle`, `insetMana`, `insetType`
and `insetRules` boxes and narrows `rules` to the column left over — the inset
on the left for an Adventure or an Omen, on the right for a Prepare card.
Scryfall files Omens under `adventure`; Card Anvil tells them apart by the
inset's type line, so a frame can give each its own art.

A layout that ships an `adventureRules` mask has art for the spell, coloured by
the spell's own mana: an Adventure's left page (`packages/frame-m15/src/adventure`),
or the small frame printed round an Omen's or a Prepare card's
(`packages/frame-m15/src/omen`, `prepare`). Every frame image then shows the
whole card, spell included, in its one color, and the masks pick which color
each part is taken from. `adventureTitleAndType` draws the bars of a two-color
spell gold.

### Station cards

A card with the Station keyword — a Spacecraft or a Planet — prints its rules
as a block of text, then a band for each charge counter threshold, each set off
by its threshold (`8+`). Scryfall files these under `normal`; Card Anvil keys
them `normal_station`, and only a frame with that layout supports one — a
regular layout would set its thresholds as plain rules text.

A `normal_station` layout gives an `abilities` box, which the rules and bands
share as a column of sections. `stationConfig.textPaddingX` is how far a band's
text is inset from the box's left edge, its threshold set right-aligned in the
room that leaves; a threshold wider than that room hangs past the edge, so a
small inset sets it across the column's edge. `markerGap` is the space between
a threshold and its text, and `staticTextPaddingX` insets the rules above the
first band.

A frame with badge art gives `frameAssets.station.badge`, one per color, picked
as the P/T box is. Each threshold is then centered in its badge, and the badge
`stationConfig.badgeOffsetX` right of the box's left edge — on a printed card,
on the text box's border. `bandBacking` tints each band in the card's P/T
color, cut to the `rules` mask, stronger for later thresholds if its `opacity`
list climbs. Card Anvil spaces the sections as printed station cards are, in
line heights, and centers each threshold's badge and text down its band, which
is always tall enough to leave the badge some room. `sectionConfig.spacing` sets
any of those spaces otherwise, for a frame whose printings are spaced
differently: `section` around the rules, `marked` around each threshold's text,
`lastBelow` under the last band's, and `lineHeight` and `paragraph` for the
lines. A station P/T plate is the layout's own `frameAssets.pt` and `ptImage`, as
on any creature; Card Anvil draws it beside the threshold the card becomes a
creature at, centered on its badge. A threshold in a badge is
always white, so draw the badge dark.
The last band's text wraps around the `pt` box, so a Spacecraft's power and
toughness stay clear; a Planet has none, and its text runs the full width.

### Planes

Planes and phenomena are `planar` cards, read with the card turned, so the
layout's `boxes` have `rotation: 90`. A plane's collector line is turned with the
rest, which `collectorInfo.turned` says: its box is then measured on the turned
sheet too.

A `planar` layout gives an `abilities` box, which holds the rules and then the
chaos ability, in a band across its foot beside the chaos symbol.
`planarConfig` places them: `textPaddingX` and `staticTextPaddingX` inset the
chaos ability and the rules, `symbol` is the middle and the width of the symbol,
which Card Anvil draws from its mana font in the text's color, and `bandBacking`
tints the band, cut to the `rules` mask. `sectionConfig.spacing` spaces the
column in line heights, as it does a station card's: `marked` is around the
chaos ability. A phenomenon has no chaos ability, so its rules have the whole
box. See `packages/frame-m15/src/planar`, whose silver frame is an alternate
layout a toggle names by its key.

### Schemes

A `scheme` layout is drawn as an ordinary card's is: a name, a type line, a set
symbol and a `rules` box, with no box of its own. Print has them in three frames,
and `packages/frame-m15/src/scheme` draws all three, picked by a select setting
that names the other two in `alternateLayouts`.

### Vanguards

A `vanguard` layout has a name, a type line and a `rules` box, and a box for each
of its two numbers: `handModifier`, how it changes its player's hand size, and
`lifeModifier`, their starting life. Print sets the flavor text apart from the
rules, which a **`flavor`** box does on any layout whose rules are all in its
`rules` box: the rules are then drawn alone, with no divider, and each text is
fitted to its own box. A layout that never has a set symbol says so with
`disabledFields: ["setSymbol"]`.

See `packages/frame-m15/src/vanguard`, which draws the printed frame and Magic
Online's.

### Sticker sheets

A `sticker_sheet` layout has no name, type line or rules of its own. What it draws
is the stickers a card carries, and **`stickerConfig`** says how:

| Member           | What it is                                                               |
| ---------------- | ------------------------------------------------------------------------ |
| `library`        | Every piece of art a sheet can use, with an id, a name and its printings |
| `words`          | The names, abilities and power and toughness to offer beside it          |
| `art`            | Its white border, how far inside that is cut, and where art starts       |
| `names`          | The row the names are centered in                                        |
| `abilities`      | The box the abilities share, and the ticket prices beside it             |
| `powerToughness` | A box, a cut and a price for each                                        |
| `tile`           | What is drawn under words moved out of their place                       |

A library's art is a transparent image with no border. Card Anvil draws the white
border and the cut line from its outline, and saves the same lines for a cutting
machine when the layout's `cutFile` setting asks for them. A card keeps the ids of
the art on it, so never change one, or take one out.

The names in `alternateLayouts` may be a set's code, as well as a setting's value:
a card from that set takes that layout when no setting picks another. The sheets of
Secret Lair and Theros do that. See `packages/frame-m15/src/stickerSheet`.

### Dungeons

A `dungeon` layout has a map of rooms where another card has art. Card Anvil draws the
map from where the card's rooms and doors are, and sets each room's words in it, so a
frame has no picture of any one dungeon. **`dungeonConfig`** gives it what to draw with:

| Member           | What it is                                                              |
| ---------------- | ----------------------------------------------------------------------- |
| `map`            | Where the map's top left corner is, and how big a square of its grid is |
| `plate`          | The stone the map lies on, seen through a hole in the frame             |
| `textures`       | The walls' stone, a sheet of floor tiles, and the misty floor           |
| `stones`         | The colors of each stone a dungeon can be made of                       |
| `name`, `effect` | How large a room's words are, at most                                   |
| `intro`          | The box for rules above the map, as Undercity has                       |

The images are gray, and Card Anvil colors them: `gray` is an image's average, from 0 to 1. See `packages/frame-m15/src/dungeon`.

### Helper cards

`helper` is a card that explains a rule, like The Monarch, whose type line is only
"Card". A frame without the layout draws it with `token`. See
`packages/frame-m15/src/helper`.

### Theme cards

`theme_card` is the card in front of a Jumpstart pack, with the name of its theme.
Card Anvil gives it the theme's color as its mana cost, so the `mana` box is where the
color goes, and anything else the card says as its rules. A frame without the layout
draws none. See `packages/frame-m15/src/theme`.

Their names are set in a narrow font. `condense` on a `title` or `type` box sets a line
narrower than its font.

### The Ring

`ring` is The Ring, from The Lord of the Rings. Each of its abilities is a section of
the `abilities` box, with `frameAssets.sectionDivider` between two, as wide as
`sectionConfig.dividerSpan` says. On its back, the first paragraph goes in the
`rulesParts` box and the rest in `rules`. A frame without the layout draws both
sides with `emblem`. See `packages/frame-m15/src/ring`.

### Art cards

`art_series` is an art card. Its front has no words. For its back, Card Anvil puts the
card's name in `title`, its set's in `type`, and its number in `power` and how many
there are in `toughness`. A back's boxes can lie on their side: give the box set a
`rotation`. See `packages/frame-m15/src/artCard`.

### Minigames

`minigame` is a card with the rules of a game to play with boosters. Card Anvil splits
its rules at each heading in capitals (`GET READY:`) into sections of the `abilities`
box, and puts its first line, how many players and packs it takes, in a row of its own
with a picture before each. `minigameConfig` says what color the headings are, and
where the row, the panels and the pictures go. A frame without the layout draws it
with `helper`. See `packages/frame-m15/src/minigame`.

### Conspiracies, attractions and contraptions

Each of these is a layout named for the word on its type line: `conspiracy`,
`attraction` and `contraption`. A frame without one draws the card with `normal`.
Three fields are for what they have and other cards don't:

- **`watermarkConfig`** moves or recolors the watermark. A contraption's goes in the
  shield at the corner, so it has a `box`, a `color` and an `opacity`. `images` has
  pictures to draw in place of a watermark by its name, as a conspiracy's wax seal is.
- **`rulesCutout`**, a box beside `rules`, is what the text keeps clear of at the lower
  right, such as that shield.
- **`attractionLights`** has an attraction's six lights as they are when lit. Draw them
  unlit in the frame, and Card Anvil puts the lit ones over them.

A conspiracy has no colors of its own, so Card Anvil draws it in the colors of its
color identity. See `packages/frame-m15/src/conspiracy`, `attraction` and
`contraption`.

### Rules printed in parts

A mutate card, a prototype, a leveler, a host and an augment each print some of
their rules apart from the rest. `rulesParts` on one of those layouts says where,
one entry for each part in the order the card has them. Card Anvil takes
the part's text out of the card's rules, and what is left goes in `boxes.rules`.
Without `rulesParts` the rules are all set there as one text.

| Layout      | Parts                        | What a part can place                       |
| ----------- | ---------------------------- | ------------------------------------------- |
| `mutate`    | The mutate ability           | `rules`                                     |
| `prototype` | The prototype's box          | `rules`, `mana`, `manaPlate`, `pt`          |
| `leveler`   | One for each level, in order | `rules`, `label` (`LEVEL` over `2-3`), `pt` |
| `host`      | The trigger; keywords        | `rules`, `fromBottom`                       |
| `augment`   | The trigger; keywords; text  | `rules`, `fromBottom`                       |

A prototype's box takes the colors of its own cost: give the layout a
`secondFace` mask that covers it, and draw the box in every frame image. The
plate under the cost is a separate image, `frameAssets.partCost`, one for each
color. Card Anvil cuts it as long as the cost needs, from `manaPlate.padding`
left of the cost to `manaPlate.right`.

A leveler's bands, arrows and power and toughness plates are at the same
heights on every printed card, so draw them in the frame image. See
`packages/frame-m15/src/mutate`, `prototype` and `leveler`.

A host's trigger runs up to its comma, and an augment's is the line before its
Augment ability. Laid over a host, an augment's trigger takes the place of the
host's and reads on into its effect. So give both boxes the same bottom, with
`fromBottom`, and start a host's `boxes.rules` on that last line. A keyword before the trigger goes in the second part. An augment can
have a sentence there, which takes the third part, or the second without one.

A host's name breaks round a crack in its bar: `boxes.titleEnd` holds the last
word. A host that is an artifact has the word torn off its type line:
`artifactTag` holds the images to draw, and the type line without it. An augment
has its set symbol before its type line, with `beforeType`. See
`packages/frame-m15/src/host` and `augment`.

### Cards read turned

A battle, a split card, an aftermath card and a flip card each print text that
does not read upright. Two things in a layout cover all four.

**A box set can be turned.** `rotation` on a set — `90`, `180` or `270` — is how
far the card is turned, clockwise, to read it. The set's boxes, `art` included,
are then measured on the sheet _as it lies after that turn_, so a text box stays
the upright rectangle it is everywhere else: at `90` or `270` the default sheet
is 4440 wide and 3264 tall. The art is drawn turned with the set.

```ts
// A battle is read with the card turned a quarter turn clockwise.
boxes: {
  rotation: 90,
  art: { x: 440, y: 0, width: 4000, height: 3264 },
  title: { x: 700, y: 386, width: 3300, height: 172, fontSize: 119 },
  // ...
}
```

Two things never turn. `collectorInfo` is always measured on the unturned
sheet, because a card prints it upright along the bottom edge whichever way the
text above it reads. And frame art and masks are the sheet as printed: a battle
frame's PNG is the portrait sheet with the frame lying on its side.

**A second face can share the side.** `secondFaceBoxes` is a set of its own for
the card's second face — `title`, plus `type`, `mana`, `rules`, `pt`, `ptImage`
and `setSymbol` where the face has them — with its own `rotation`, also measured
against the sheet. `boxes` keeps describing the first face.

| Layout      | `boxes`   | `secondFaceBoxes` | Covers                          |
| ----------- | --------- | ----------------- | ------------------------------- |
| `battle`    | turned 90 | —                 | Battles; `backBoxes` is upright |
| `split`     | turned 90 | turned 90         | Split cards, Fuse               |
| `room`      | turned 90 | turned 90         | Rooms                           |
| `aftermath` | upright   | turned 270        | Aftermath cards                 |
| `flip`      | upright   | turned 180        | Kamigawa flip cards             |

Those are how the real cards print; nothing stops a frame laying one out some
other way. Scryfall files a battle under `transform` and an aftermath card
under `split`. Card Anvil tells them apart by the front face's type line and
the Aftermath keyword, and a frame without a `battle` or `aftermath` layout
draws them through `transform` or `split` instead.

Three boxes on `boxes` belong to these cards. `defense` is a battle's defense, and
rules text wraps around it the way it does around `pt`. `fuse` is the Fuse line
a Fuse card prints once under both halves: with the box, the line is drawn there
and dropped from each half's rules; without it, it stays in both. `reminder`
does the same for the reminder both doors of a Room end with. A Room prints one
type line for both doors, so its `secondFaceBoxes` leaves `type` out.

**Each half can have its own art.** Give `secondFaceBoxes` an `art` window and a
card of that layout can take a second art, drawn there and turned with the set,
so it reads the way its half's text does. While a card has one, its first art
moves from `boxes.art` to `boxes.firstArt` (or stays in `art`, should you leave
`firstArt` out). Every card is imported with one art, so `art` is still the
window most cards use; size `firstArt` and the second `art` to split it between
the halves.

```ts
splitBoxes = {
  rotation: 90,
  art: { x: 440, y: 0, width: 4000, height: 3264 }, // one art: all of it
  firstArt: { x: 440, y: 0, width: 1941, height: 3264 }, // two: the left half
  // ...
};
splitSecondFaceBoxes = {
  rotation: 90,
  art: { x: 2381, y: 0, width: 2059, height: 3264 }, // and the right
  // ...
};
```

The two arts meet at a straight seam midway between their windows; past their
other edges each runs on under the frame, as a lone art does.

The card has one art, placed by `boxes.art`.

`config.alternateLayouts` holds named variants selected by a template setting —
this is how Borderless offers its textless variants. One named for a card's
double-faced frame effect draws the cards that have it, with no setting: M15's
`originpwdfc` holds the Magic Origins planeswalkers, whose backs are light.

A style of the frame, one the `frameVariant` setting names, can be listed as a
frame of its own. Give it a name and a picture in `variants`, under its name in
`alternateLayouts`:

```ts
config: {
  layouts: { normal, token, transform },
  alternateLayouts: { extended: { normal: extended } },
},
templateSettings: {
  frameVariant: {
    type: "select",
    label: "Style",
    defaultValue: "normal",
    options: ["normal", "extended"],
  },
},
variants: {
  extended: { name: "Crimson Fang Extended", previewImage: extendedPreview },
},
```

It stays one bundle and one download. A variant takes only cards of the layouts
under its style, `normal` here, so the frame's own never stand in for one it wasn't
drawn for. `description` and `tags` are the frame's unless it has its own. Keep the
style in the setting: apps older than contract 1.43 offer it there. The key is what
a card keeps, so don't rename one you have shipped. And don't use a set code: the
style of that name is what the frame draws that set's cards with, and a variant takes
it away. A key is letters and digits, with single spaces, hyphens or underscores
between them.

A variant that is more than a style has a `config` of its own, with its own
`layouts`, `alternateLayouts` and `printSize`, and `templateSettings` if the
frame's don't suit it. Nothing of the frame's `config` is read then, so spread what
they share. It needs a key that isn't one of the frame's styles:

```ts
variants: {
  oversized: {
    name: "Crimson Fang Oversized",
    previewImage: oversizedPreview,
    config: {
      ...config,
      printSize: { widthMm: 88, heightMm: 126, dpi: 839 },
    },
  },
},
```

Apps older than contract 1.43 have only the frame itself. `splitVariants` in
`@cardanvil/frame-kit/layout` is how an app gets the frames out.

A `LayoutConfig` carries `boxes` and `frameAssets` (both required) plus optional
parallel sets the renderer picks between: `backBoxes` for the far face,
`creatureBoxes` when the card has power/toughness, `tallBoxes` for four-ability
planeswalkers (and `backTallBoxes` for one on a back face), the
`sagaFront*`/`sagaBack*` families for transforming sagas, and
so on. The commented schema in
[`packages/frame-kit/src/schema/frame.ts`](packages/frame-kit/src/schema/frame.ts)
is the reference for what each one does.

## Text that follows the border settings

Card Anvil lets the user recolor a frame's border and, where a frame offers it,
remove the border altogether. The renderer never restyles text for either on its
own. A text box declares how it adapts with `overrides`: conditional restyles
matched against the border as it is about to be drawn.

```ts
collectorInfo: {
  ...bounds,
  color: "white",
  overrides: [
    { when: { border: "none" }, style: { outlineColor: "black", outlineWidth: 19 } },
    { when: { border: "light" }, style: { color: "black" } },
  ],
}
```

`border` is `"default"`; `"light"` or `"dark"` when a border color recolors the
ring (named for whether black or white text reads better on it); or `"none"`
when "No Border" cuts the ring away. A layout only leaves `"default"` where it
ships the masks that make the change — `border` or `borderFull`, and `noBorder` —
so a condition never fires on a frame whose border cannot change. `when.settings`
matches the frame's own template settings as well: M15 recolors its collector
line only once "Color Entire Border" is on.

Those two rules are `onBorderTextOverrides`, and `withCollectorInfoDefaults`
gives them to the collector info it fills in, because the collector line usually
sits on the ring. Give the bounds your own `overrides` to replace them — `[]`
when your collector line sits somewhere the border settings never reach.

`when.frameColor` matches the card's frame color — `w u b r g` for one color,
`m` for gold and two-color hybrids, `a c l v` for artifacts, colorless cards,
lands and vehicles — so text can take the card's color:

```ts
type: {
  ...bounds,
  color: "#ecd379",
  overrides: [
    { when: { frameColor: "r" }, style: { color: "#f13e35" } },
    { when: { frameColor: ["a", "c", "v"] }, style: { color: "#c0fffa" } },
  ],
}
```

The P/T text works the same way. Card Anvil draws it in the `pt` box's `color`
on every card, vehicles included, so a frame whose vehicle plate (`pt.v`) is
darker than its other plates says so: M15 gives its `pt` box
`{ when: { frameColor: "v" }, style: { color: "white" } }`.

`when.pinlines` matches the card's pinline colors instead, left to right: a
two-color pair is its two colors in printed order (`b`, `r`), anything else one
color — `w u b r g`, `m` for three or more, `a c l` for a colorless artifact,
colorless card or colorless land. Unlike `frameColor`, an artifact, vehicle or
land keeps its colors here. Match the whole value, the colors run together
(`"br"`, or `["br", "bg"]` for any of them), or by position, an index to a
color or colors:

```ts
collectorInfo: {
  ...bounds,
  color: "black",
  // White wherever the left of the frame is black: mono black, BR and BG
  // pairs and hybrids, black artifacts and lands — never three colors (`m`).
  overrides: [{ when: { pinlines: { 0: "b" } }, style: { color: "white" } }],
}
```

Every position named must hold, and a position the card does not have never
does, so `{ 1: "b" }` only ever matches a pair.

`when.hybrid` matches whether the card is a hybrid, its mana symbols each paid
with either of two colors. A two-color hybrid and a two-color gold card have
the same `frameColor` (`m`) and the same pinline pair, so this is what tells
them apart: `{ frameColor: "m", hybrid: false }` holds for the gold card alone.

## Choosing which color each section takes

Card Anvil picks each part of the card's color the way M15 does. The base frame
follows the card's background: its color, or artifact, gold, land, vehicle or
colorless. The pinlines and text box follow its pinline colors, and the title
and type bars its twins. The crown, nickname banner and P/T plate follow its
colors. A frame whose template colors a section differently says so with
`sectionColors` on the layout: rules, each naming sections, the color they
take and, optionally, `when`, the same conditions as text `overrides`.

The sections are `base`, the overlays drawn through the `pinlines`, `rules` and
`titleAndType` masks, and the `crown`, `nickname` and `pt` decorations. A
color is one of the [colors](#colors), or `{ from }` one of the card's:
`background`, `pinlines`, `twins` or `identity`. A two-color pair splits
across a masked section or a banner, and halves the base frame between its two
colors; the P/T plate, drawn in one color, takes gold (`m`) for a pair.

Etched paints its body through the `pinlines` mask, but an artifact's body,
crown and nickname banner stay the artifact color whatever the card's colors,
and so does its P/T plate unless it is a vehicle's — only its text box and bars
take the card's colors:

```ts
sectionColors: [
  {
    sections: ["pinlines", "crown", "nickname"],
    color: "a",
    when: { frameColor: ["a", "v"] },
  },
  { sections: ["pt"], color: "a", when: { frameColor: "a" } },
],
```

Rules are read in order, and the first one whose `when` holds decides each
section it names. A section no rule decides keeps its usual color. A rule
reaches a two-color hybrid as it does any card; one that should leave it alone
says `hybrid: false` in its `when`. A hybrid whose base a rule decides is drawn
as any two-color card, with gold bars unless a rule colors them. One whose base
no rule decides keeps its halves, and rules recolor only the sections they name
over them.

A devoid card is drawn in the frame of its colors unless the layout ships
frames for them, `frameAssets.devoid`: whole frames, keyed by the color of the
name bar and the top of the frame (`w`/`u`/`b`/`r`/`g`, or `m` for gold). The
rest prints colorless and see-through, so give the layout a `devoidArt` box that
runs the art behind it. Its crown, nickname banner and P/T plate are the
colorless ones, and a pair of hybrid colors halves the frame between them.

A snow card is drawn in its ordinary frame unless the layout ships snowy ones,
`frameAssets.snow` and, for lands, `frameAssets.snowLand`. They are whole frames
like the ones in `base` and `land`, and take their place on any card with "Snow"
in its type line. Give the frame a `useSnowFrame` setting to let people turn them
off.

A miracle card's rays and the point on its name bar are `frameAssets.miracle`:
one image per frame color, the size of the frame and see-through but for what it
adds, laid over the frame and cut as the frame is. A companion's crown is
`crown.companionInsert`, placed as `nyxInsert` is. The app draws them on cards
with Scryfall's `miracle` and `companion` frame effects, or with rules that say
so (`isMiracleCard`, `isCompanionCard`). Settings named `useMiracleFrame` and
`useCompanionCrown` let people turn them off.

A legendary card with a nickname gets its crown over the `nickname` banner. Where
the two are one piece in print, as M15's are, ship them as one picture in
`crown.nickname` (and `crown.nicknameUb`): a crown with the banner in it, drawn in
place of both, where the crown goes or at `crownConfig.nicknameCrownX`/`Y`. A
setting named `useNicknameCrown` lets people go back to the plain crown over the
plain banner (`withNicknameCrown`), so keep `frameAssets.nickname` for it and for
cards with no crown.

A setting named `useLegendaryCrown` lets people draw a legendary card with no
crown at all, as cards printed before 2018 have none: the frame is not cut for
one (`masks.legendary`), and a nickname gets the plain banner.

A transform card's icon is whichever of its layout's `dfcIconSet` the card's
`frame_effects` name, and the triangle (`convertdfc`) where they name none, as a
card typed in by hand never does. Wrap such a layout in `withTransformIconSetting`
to give it a `transformIcon` setting of its own, which offers each icon it has by
name (`TRANSFORM_ICON_NAMES`) beside "Automatic". The app draws the one chosen
(`resolveTransformIcon`).

A card that works from the graveyard prints a tombstone beside its name in the
old frame. Ship one as `frameAssets.tombstoneIcon`, art on the whole sheet as a
transform icon is, and the app draws it on a card with Scryfall's `tombstone`
frame effect, or whose rules, reminder text included, speak of the card as in
your graveyard or as cast, returned or exiled from it (`hasTombstone`,
`worksFromGraveyard`). Give the frame `tombstoneSetting` under
the name `tombstone` to let people draw it or leave it out. It is drawn in place
of the face's transform icon, so a transform layout's front ships the two in one
picture, as a disturb card prints them. Scryfall's frame effect is the whole
card's, so leaving the art out of a face's assets is what keeps the tombstone off
a face that prints none: that layout's back ships none.

A modal card names its other face at the foot of its text box: `frameAssets.flipside`,
a plate by that face's color, with `boxes.flipsideType`, `flipsideManaCost` and
`flipsideRules` for the last word of its type line, its mana cost, and its mana
ability where it is a land. A frame with one look for every color gives each color
the same picture. Retro does, and offers its plate as the modal layout's own
setting, off until asked for, since no card prints one in that frame.

Any select setting can show pictures for its options: give it `optionImages`, a
picture by option name, and the select opens on a grid of the pictures in place
of a list of names. The transform icons are offered that way. A picture is shown
cut down to what it draws, so art made on the whole sheet needs no copy.

A setting that is one card's to choose, and no default for every card on the
frame, says so with `cardOnly: true`: the app offers it among a card's own
settings and leaves it out of the frame's defaults. The transform icon is one.

`frameAssets.spree` and `frameAssets.draft` are laid over the frame in the same way:
the end of a spree card's name bar, and the rim of a card that does something as it
is drafted. The app draws them on cards with Scryfall's `spree` and `draft` frame
effects, or with rules that say so (`isSpreeCard`, `isDraftCard`). Settings named
`useSpreeFrame` and `useDraftFrame` let people turn them off.

A basic land has its mana symbol in the text box in place of rules:
`frameAssets.basicLandMark`, by the mana it makes, drawn as `miracle` is, with
`snowBasicLandMark` for snow ones. The app leaves out the reminder text under it,
and draws text instead of the symbol for a basic land that has any of its own
(`basicLandMarkColor`). A `useBasicLandMark` setting lets people turn it off. A
snow token's name bar is `frameAssets.snowTokenTitle`.

A meld card is drawn with the `meld` layout. Its parts are the front: `boxes` and
`frameAssets`, with `flipsidePt` showing the power and toughness of the card they
make. That card is the back: `backBoxes`, `backFrameAssets` and `backMasks`, with
`backCrownConfig` where its crown sits elsewhere. One that is a planeswalker is
drawn with `meld_planeswalker`.

A back face usually has dark bars and white text, and a printed snow card's back
has the same light bars as its front. `frameAssets.snowPt` swaps the plate under
the power and toughness, and a box's `overrides` can match `snow`, which holds
for a face drawn in its snow frames:

```ts
title: {
  ...title,
  color: "white",
  overrides: [{ when: { snow: true }, style: { color: "black" } }],
},
```

A layout with no `pinlines` mask cannot split a two-color card's pinlines, so
it halves the base frame into the card's two colors instead. A rule that
decides `base` stops that. Retro, whose two-color cards are printed on gold:

```ts
sectionColors: [
  { sections: ["base"], color: "m", when: { frameColor: "m", hybrid: false } },
],
```

Retro also lets the user choose, with rules before that one that read its
Multicolor Frame setting: one gives `base` the card's pair, which splits every
two-color card, and one puts every two-color card on gold, hybrids too. See
`frame-retro/src/regular/config.ts`.

## Frames without frame art

A layout whose `base` is empty has no frame art: the art runs to the edges, and
the layout paints whatever else it wants over it.

- **`gradients`** paint rectangles whose opacity changes down or across them, in
  one color or in the card's colors from a `palette` — split side by side for a
  two- or three-color card up to `maxParts`, blended over `blend` px. Write the
  opacity from a formula with `opacityStopsFrom`:

  ```ts
  import { opacityStopsFrom } from "@cardanvil/frame-kit";

  const fade = {
    x: 0,
    y: 1592,
    width: 3264,
    height: 3231,
    color: "#000000",
    opacity: opacityStopsFrom((t) => (253 / 255) * (1 - (1 - t * t) ** 8)),
    slides: true,
  };
  ```

- **`tintedImages`** draw an image recolored in the card's colors, keeping its
  own alpha: one shape shipped once instead of a copy per color. `part` picks
  which of a multicolor card's colors, and `showWith: "powerToughness"` draws it
  only on a card with power and toughness. One with **`keepColors`** is drawn in
  its own colors instead, for a piece of the art a setting swaps, such as a
  jewel; an older app paints it in its `color`. One with **`matchBorder`** takes
  the border's color, for a shape that carries the border on over the frame art.
- A layout printed with a border of another color says so with
  **`borderColor`**. It is the border until the user picks a color of their own.
- A name or type line printed wider than its font has **`stretch`** on its box:
  `1.4` is two fifths wider at the same height. A line too long for its box loses
  the stretch first, and only then shrinks. On a `rules` or `flavor` box,
  **`lineSpacing`** sets the lines further apart, and **`justify`** spreads their
  words to the box's width.
- A planeswalker's loyalty badges take the card's color the same way with
  **`planeswalkerConfig.badgeColor`**, so `plus`, `minus` and `zero` can each be
  one shape. `costFontSize` sets the costs on them at one size, and
  `tallBadgeScale` draws both smaller on a card with four or more abilities:

  ```ts
  planeswalkerConfig: {
    // …
    badgeColor: { palette: PALETTE },
    costFontSize: 128,
    tallBadgeScale: 0.82,
  },
  ```

  The starting loyalty's badge is a tinted image of its own.

- A gradient or tinted image with a **`when`** is drawn only where it holds —
  the same conditions as a text box's `overrides`. A template setting can pick
  between sets of them:

  ```ts
  templateSettings: {
    ptSymbols: { type: "select", label: "P/T Symbols", defaultValue: "Trix", options: ["Trix", "Portal"] },
  },
  // …
  tintedImages: [
    { src: trixSword, /* … */ when: { settings: { ptSymbols: "Trix" } } },
    { src: portalSword, /* … */ when: { settings: { ptSymbols: "Portal" } } },
  ],
  ```

- **`power` and `toughness`** boxes print the two apart rather than as `P/T`.
  With a **`powerToughnessRow`**, they are laid out from the row's right edge,
  each with the tinted images marked `ptSlot` beside it, so `10` or `100` moves
  everything left of it instead of overflowing its box:

  ```ts
  powerToughnessRow: { right: 2883, gap: 18, spacing: 59 },
  tintedImages: [
    { src: sword, x: 0, y: 4035, width: 113, height: 110, ptSlot: "power", /* … */ },
    { src: shield, x: 0, y: 4033, width: 106, height: 117, ptSlot: "toughness", /* … */ },
  ],
  ```

  With no symbol drawn in either slot, say when a setting turns them off, the
  two print as one `P/T` ending at `right`, in the `toughness` box's style.

- A tinted image marked **`manaSlot`** sits beside the mana cost: its right edge
  goes to the cost's left edge, and `x` nudges it from there. A divider between
  the title and the cost then moves left as the cost widens, the title stops
  short of it, and a card with no mana cost, or with the `mana` box aligned
  other than right, draws none:

  ```ts
  mana: { x: 262, y: 262, width: 1665, height: 88, fontSize: 40 }, // spans the title bar
  // …
  tintedImages: [
    { src: bar, x: -11, y: 240, color: "#9e4123", manaSlot: true },
    { src: bevel, x: -22, y: 251, color: "#dc7f45", manaSlot: true },
  ],
  ```

- **`typeLineDash`** draws images in place of the em dash between a type
  line's types and subtypes, such as a divider the height of the type bar. An
  image's `x` is from where the dash would start, a space past the types, and
  its `y` from the top of the type box; the subtypes resume a space past the
  images. A line with no dash, a rich-text line, a type box not aligned left,
  and an older app all keep the dash:

  ```ts
  typeLineDash: {
    images: [
      { src: bevel, x: 0, y: -11, height: 143, color: "#dc7f45" },
      { src: bar, x: 11, y: -22, height: 165, color: "#9e4123" },
    ],
  },
  ```

- **`colorIndicator`** places the color indicator. Apps from contract 1.18
  draw this dot at the start of the type line on any face that has a color
  indicator and no mana cost, such as the back of a transforming card. They
  draw it whether or not a layout sets this field. The dot has one wedge per
  color, in printed order. With nothing set, it is drawn as printed 2015-frame
  and borderless cards draw it, measured from scans: 1.02 of the type box's
  `fontSize` across (108 px in M15's type bar), starting 0.136 of its width
  left of the box with its center 8 px below the middle of the type line's
  capitals, in a black ring a twelfth of its width, sunk in a bevel a quarter
  of its width lit from below. The type line starts 0.45 of the dot's width
  past it. A frame whose
  `fontSize` sets larger or smaller capitals than M15's 106 should give
  `size`, as Borderless does. A type box with an outline
  (`outlineColor` and `outlineWidth`) outlines the dot the same way, sizes and
  sets it like one of the line's letters (0.93 of `fontSize` across, at the
  box's left edge and centered on it), and drops the ring and the bevel.
  There `gap` is the space left clear between the dot's outline and the
  letters', 0.2 of the dot's width unless set, so the two never merge. Each field changes one default: `size`, `x` and `y`
  (which move the dot right and down), `gap`, `ringColor`, `ringWidth`,
  `bevel` (`false`, or the band's `width` and where its `light` comes from,
  in degrees clockwise from the right), and a color per wedge:

  ```ts
  colorIndicator: {
    size: 108,
    ringWidth: 10,
    bevel: { width: 24, light: 135 },
    colors: { B: "#2b2b2b" },
  },
  ```

- **`nicknameConfig.fitToName`** fits the nickname banner to the card's true
  name in the `nicknameTitle` box. The banner art's `left` and `right` px are
  its ends, drawn as they are either side of the name, and the art between them
  stretches to span it, so a banner whose middle is the same in every column
  hugs any name with no seam. The name shrinks to fit its box, which is how wide
  the banner can grow. `x` still matters: apps older than contract 1.16 ignore
  `fitToName` and draw the banner there, so set it where the banner sits on a
  name of usual length:

  ```ts
  nicknameConfig: { x: 275, y: 416, fitToName: { left: 44, right: 44 } },
  ```

- **`rulesSlide`** moves the boxes above the rules text down, in steps, when
  the text leaves room, and every gradient and tinted image marked `slides` with
  them, so short text shows more art.
- **`manaSymbols`** draws the card's mana symbols hollow, or in colors of the
  frame's own. Its **`font`** draws them in a font the frame ships instead:
  each symbol is layers of text in that font, set over one another, each in a
  color of its own, so one disc glyph serves every color. A symbol keeps the
  room the app's takes, its layers centered on it; one not listed is drawn the
  app's way. `family` must be one of the frame's `fonts`, which `validate`
  checks, as the app has no symbol fonts of its own:

  ```ts
  manaSymbols: {
    font: {
      family: "Stardew Valley Mana", // one of the frame's `fonts`
      symbols: {
        "{W}": [
          { text: "o", color: "#f4ecbe" }, // disc: takes the box's shadow
          { text: "w", color: "#16140c" }, // icon
        ],
      },
    },
  },
  ```

- A text box's **`textShadow`** gives its words a drop shadow, in its
  **`shadowColor`**, on rules and keyword text as well as plain text, where
  `shadow` would shadow only the symbols; the symbols among the words take it
  too. Its offsets are given at the box's
  `fontSize` and shrink with the text. **`shadowStyle: "block"`** joins the
  shadow to the text, a pixel font's solid shadow, rather than dropping a copy
  apart from it.
- A mana cost box's **`shadowColor`**, **`shadowStyle`** and shadow offsets
  style its symbols' shadow, which is otherwise the app's dark drop shadow.
  **Unlike other boxes' offsets**, these are canvas pixels at the symbol size
  the box's height gives, not units of the box's `fontSize`, so offsets copied
  from the title box do not carry over. A symbol font's coin can so cast its
  own edge:

  ```ts
  // 2 of 19 pixels to the em straight down, the em the box's 128 px height
  mana: { ...box, shadowColor: "#85381a", shadowOffsetX: 0, shadowOffsetY: (2 * 128) / 19 },
  ```

- A text box's **`letterSpacing`** spaces the rules box's rules and flavor
  text as well as plain text, given at the box's `fontSize` like the shadow's
  offsets.
- **`fonts`** ship fonts for text boxes to name in `fontFamily`, or in
  `flavorFontFamily` for a box's flavor text, which otherwise keeps the app's
  flavor font. A frame's fonts are its own: naming one the app also has, such as "Beleren", still draws the
  frame's file. A font that ships no italic face draws italic text (flavor
  text, the true name under a nickname) slanted, as the browser makes up an
  italic; give one of its entries `italicFallback: "upright"` to draw it in
  its upright faces instead, for a pixel or display font that was never drawn
  to be slanted. Ship only fonts whose
  license allows redistribution.

## Extending another frame

Frames may build on other frames. Depend on the package and import from its
`/extend` subpath:

```ts
import { regularLayoutConfig } from "@cardanvil/frame-m15/extend";
```

`/extend` is public API with a stability promise; a package's `src/extend.ts`
is the list of what it offers. The main entry point exports the `Frame` itself.
`frame-extended` is the worked example — it spreads M15's regular layout and
borrows Borderless's crowns.

Prefer copying a single asset over taking a dependency for one file:
`frame-borderless` keeps its own copy of the saga ability badge rather than
depending on `frame-m15` for one 30 KB image.

## Every frame has a descriptor

A `frame.meta.json` beside a frame is what marks the directory as one. It
carries the things the `Frame` object cannot: stable identity, which module to
read, and who made the art.

```jsonc
{
  "id": "com.cardanvil.m15", // permanent; a marketplace binds it to a repo
  "slug": "m15", // names the bundle file; defaults to the folder
  "entry": "./src/index.ts",
  "export": "m15Frame",
  "author": { "name": "Card Anvil", "url": "https://github.com/Card-Anvil" },
  "license": "NOASSERTION",
}
```

There is no `version` field on purpose: every frame in a repository is released
together under one version, and a version here would be a per-frame version by
the back door. `name`, `description` and `tags` live in the `Frame`, so there is
one place to change each of them.

## Designing boxes visually

Frame Studio, the desktop app in `apps/frame-studio`, is downloaded from
[cardanvil.com/frame-studio](https://cardanvil.com/frame-studio), for Windows,
macOS and Linux. To run it from this checkout instead:

```bash
pnpm tauri-dev
```

Open this folder (or any frames repository) and it shows every frame in it,
every layout, every box drawn over the real frame art. Drag or resize a box, or
type in the inspector, and the literal in the source is rewritten — just that
number, with comments and formatting untouched.

Each field shows the file and line it comes from. A value the studio cannot
trace to a plain literal is locked, with the reason and the line that really
produces it: a layout built by a function (`withTextlessOverrides`), a value
computed from another, or a member removed by `omit`. Before writing anything it
checks the literal against the value the frame actually loaded with, so a value
it cannot account for is refused rather than guessed at.

Nearly every value authored by hand is editable; the `alternateLayouts` variants
that `frame-borderless` derives from its base layouts largely are not, by
design — edit the layout they are derived from and the variants follow. The same goes
for a frame's `variants`: one that spreads the frame's `config` moves with it, and a
layout only a variant's own `config` has isn't shown.

The card name and type line are drawn in Beleren at the authored size, and
flagged when they overflow their box. That is a single line each: no rules text,
no mana symbols, and none of the renderer's auto-shrink, which is what makes the
app the authority on whether a frame really renders.

A box set with a `rotation` is drawn through its turn, so its boxes and sample
text sit where the app draws them — sideways or upside down over the frame art,
which stays as printed. The toolbar says how far the set is turned. Dragging,
resizing and the arrow keys all move a box the way it moves on screen, and what
is written to the source is the number in the set's own turned space;
`collectorInfo` is the one box that stays on the unturned sheet. A second
face's boxes are their own box set, `secondFaceBoxes`, in the box set picker.
`rotation` itself is not a number to drag: change it in the source.

The frame body is not picked by hand: the Card panel takes a colour identity
plus the type switches (artifact, vehicle, land, enchantment, hybrid, devoid,
colourless) and runs the same selection the app runs — `selectFrameLayers` in
`@cardanvil/frame-kit/layout`, which is the app's `getFrameLayers` with the
Scryfall parsing lifted out. Crowns, nicknames and PT plates are toggles, placed
from the layout's own `crownConfig` / `nicknameConfig` / `ptImage` rather than
centred.

The Settings panel offers every template setting the frame and the current
layout declare, next to Card Anvil's border color; the frame variant, nyx
borders and UB crowns keep their own controls. They apply the way the app
applies them, through the same frame-kit functions: the frame body loses the
same cutouts ("No Border", the legendary crown's space, the extended-art
silhouette), a border color repaints the same ring, and each text box is drawn
with its `overrides` resolved for the border state that results. The inspector
lists a box's overrides and marks the ones in effect. Collector info is laid out
line by line from sample values, as Card Anvil lays it out, so you can see where
each element lands and what the overrides do to it; its Gotham text and symbols
are drawn in stand-in faces, so their widths are close rather than exact.

Scroll zooms, dragging the background pans, `0` fits and `1` is 100%. Boxes snap
to the card edges, the centre lines and each other (`alt` to override), and
`ctrl+z` undoes. The layer list switches colour, toggles each asset, reorders the
stack and applies masks as cutouts; the knob panel edits `planeswalkerConfig`,
`sagaConfig`, `crownConfig` and `nicknameConfig`, which have no box to drag.

Frames share geometry heavily — `frame-borderless` spreads `borderlessNormalBoxes`
into a dozen layouts — so a field shows `shared ×N` when other box sets read the
same literal, and an edit to one asks first, listing every layout it moves. Apply
it to them all, or to the one box set you're editing: the studio then rewrites
the source so that set reads a value of its own, spreading what it read before
(`token: { ...regular, boxes: { ...regular.boxes, title: { … } } }`), loads the
frame again, and keeps the change only if nothing but that box set moved. Adding
a field to a shared box asks the same way.

It writes to your working tree, so open a clean one. While a repository is open,
the app also builds its frames into a preview folder; **Preview in Card Anvil**
in its header shows that folder, to link in Card Anvil's Frame Gallery once.

## Validate your frame

```bash
pnpm validate        # in a frame repository
pnpm frames:validate # here
```

`frame-kit validate` loads every frame through Vite, parses it against
`FrameSchema`, resolves every asset URL to a file that actually exists, and
packs and unpacks it in memory to prove the bundle it would produce is one a
loader could read back. It writes nothing.

Problems are collected rather than thrown, so one run reports everything that
needs fixing. Under GitHub Actions it also emits workflow commands, so problems
land as inline annotations on the diff.

Typing a config as `Frame` is not enough — the schema is what a loading app
enforces, and it catches things the type system cannot.

## Testing against Card Anvil

Frame changes shift pixels, and the visual regression snapshots live in the app,
not here. So a frame change is two pull requests:

1. Merge the change here.
2. In Card Anvil, bump the submodule (`git submodule update --remote frames`),
   run `npm run test:e2e`, and commit any snapshot updates separately.

You can develop frames in Card Anvil's `frames/` submodule checkout rather than
in a separate clone. The app resolves this source through path aliases, so an
edit there is live with no install and no build step, and `pnpm install` inside
the checkout is safe when you want the tests and tooling above.

That install does put a second `zod` on disk, which would otherwise give the
frame packages a different copy of every schema type than the app has. The app
neutralises it twice — `resolve.dedupe` in its `vite.config.ts` for the bundler,
a `zod` entry in its `tsconfig.app.json` `paths` for the type-checker. Both are
needed; dedupe alone does not reach `tsc`.

## Packaging a frame

```bash
frame-kit build --out dist
```

Each frame becomes a `<slug>-<version>.cardframe` — a zip holding `frame.json`
and the art it names — plus its preview, plus one `frame-index.json` describing
the lot.

```
frame.json                       the manifest, keys sorted, deflated
assets/0f3a91c2b47e5d10.jpg      stored uncompressed, named by content hash
assets/1a7e4402ff9b0c33.png
```

Add `--watch` to rebuild on save:

```bash
frame-kit build --out <the folder Card Anvil is linked to> --watch
```

It builds once, then repacks only the frames whose files changed. A failed
rebuild keeps the previous bundle and prints the problem, and bundles are
written atomically, so the app never reads a half-written file. See
[`packages/frame-kit/README.md`](packages/frame-kit/README.md) for the details.

Asset positions are found by **walking the schema**, so a new asset field in the
contract is picked up automatically rather than needing a list kept in step.

Naming each asset after its own sha256 makes deduplication automatic — two
identical files claim the same path — and makes the output independent of
traversal order. Art is stored rather than deflated: PNG and JPEG are already
compressed, so re-deflating buys about a percent and makes the bytes depend on
the zlib version. With fixed timestamps, **the same source produces byte-identical
bundles**.

A bundle carries only what its frame references, so it is self-contained and
installable on its own — a frame that extends another ships that other frame's
art too.

`frame.json`'s `contractVersion` is `MAJOR.MINOR` and is independent of
frame-kit's version. A differing major is refused; a newer minor loads with a
reduced-fidelity warning, because added fields are always optional. A layout
the loader does not recognise is dropped with a degraded note rather than
failing the frame, so one new layout cannot cost an author every other one.
Packaging preserves everything the contract defines and drops everything it
does not — keys outside the schema do not survive the round trip.

### The release index

`frame-index.json` lists every frame in a release with its name, description,
tags, layouts, licence, preview and checksums, and the same of its `variants` —
enough to browse without downloading anything. Published to a GitHub release it is reachable at a fixed
URL:

```
https://github.com/<owner>/<repo>/releases/latest/download/frame-index.json
```

That URL needs no API call and no authentication, and always resolves to the
newest published release — which is why a release must be published rather than
drafted. It is what a marketplace polls.

Both the bundle and the preview carry a `sha256`, so a client can verify what it
downloaded and re-download only what actually changed.

### Other commands

```bash
frame-kit validate                     # check everything, write nothing
frame-kit build --out dist             # check, then pack
frame-kit build --out dist --watch     # …and repack on every change
frame-kit schema meta                  # a format as JSON Schema
frame-kit trim --shared <png...>       # cut art down to what is visible
frame-kit psd export|assets <recipe>   # build art from a Photoshop template
frame-kit --help
```

Exit codes: `0` clean, `1` one or more frames failed, `2` the command was used
wrongly.

## Repository layout

```
packages/frame-kit/     the contract (published to npm)
packages/frame-*/       one package per frame
attic/                  art no package references; kept, not shipped
docs/                   how frames are distributed, and to what
```

[`docs/distribution.md`](docs/distribution.md) covers how a frame reaches a user,
what a browser can and cannot fetch from a GitHub release (measured, and it
decides whether a marketplace can be static), and the marketplace this is all
designed around.

`attic/` exists so nothing was lost in the split from Card Anvil's
`src/templates/`. See [`attic/README.md`](attic/README.md).

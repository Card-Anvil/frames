# @cardanvil/frame-kit

The contract [Card Anvil](https://github.com/Card-Anvil) frames are authored against: the schemas that
define what a frame is, the helpers you author one with, and the format frames are distributed in.

```sh
pnpm add -D @cardanvil/frame-kit zod
```

`zod` is a peer dependency — the frame types are inferred from zod schemas, so you and this package
must share one copy.

> **Building a frame?** Start with
> [Frame Studio](https://github.com/Card-Anvil/frames/tree/trunk/apps/frame-studio), which makes a
> repository set up for it, instead of wiring this up by hand. This package is the contract
> underneath it.

## A frame is data

A frame is one plain object: box geometry, asset URLs, and a few render knobs. Nothing in it runs at
render time. That constraint is the whole reason frames are distributable — a frame can be serialized
to a `frame.json` plus a folder of images and loaded by an app that never compiled it, precisely
because there is no behaviour to carry across.

```ts
import { type Frame, withCollectorInfoDefaults } from "@cardanvil/frame-kit";

import preview from "./preview.jpg";
import { regularLayoutConfig } from "./regular/config";

export const myFrame = {
  name: "Parchment",
  description: "A hand-inked parchment frame.",
  previewImage: preview,
  tags: ["Custom"],
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(regularLayoutConfig, collectorBounds),
    },
  },
} as const satisfies Frame;
```

`as const satisfies Frame` is the idiom: `satisfies` checks the object against the contract, `as const`
keeps the literal types.

### The collector line

What the collector box prints is data too: its `lines`, each a row of elements (`rarity`, `cardNumber`,
`setCode`, `artist`, …) with their own spacing, sizing, fonts and alignment. `withCollectorInfoDefaults`
fills in `defaultCollectorInfoLines` unless the bounds bring their own. Pass `retroCollectorInfoLines`
for the Retro frame's centered artist and creator lines, or write your own:

```ts
const collectorBounds = {
  x: 460,
  y: 3880,
  width: 2330,
  height: 200,
  fontSize: 58,
  lines: [
    { elements: [{ type: "artist", prefix: "Illus. " }], align: "center" },
    {
      elements: [{ type: "setCode", spacingAfter: 24 }, { type: "cardNumber" }],
      align: "center",
    },
  ],
} as const satisfies CollectorInfoBox;
```

## Entry points

| Import                           | What it gives you                                                                                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@cardanvil/frame-kit`           | The schemas (`FrameSchema`, `LayoutConfigSchema`, `FrameAssetsSchema`, …), the inferred types (`Frame`, `LayoutConfig`, `CardBoxes`, `TextBox`, `Layout`), and the authoring helpers |
| `@cardanvil/frame-kit/manifest`  | The distributable format: `frameToManifest`, `manifestToFrame`, `walkAssets`, `FrameManifestSchema`, `isContractCompatible`, `assertDeclarative`                                     |
| `@cardanvil/frame-kit/packaging` | The packaging tools the CLI is built on: `validateFrames`, `buildFrames`, `FrameIndexSchema`. Needs Node and Vite, so it is deliberately not on the main entry point                 |
| `@cardanvil/frame-kit/studio`    | What Frame Studio runs to open a frames repository: `openStudio`, which loads its frames, answers the studio's HTTP routes and edits frame source. Needs Node, Vite and TypeScript   |

## The `frame-kit` command

```bash
frame-kit validate                # check every frame, write nothing
frame-kit build --out dist        # check, then pack each one
frame-kit build --out dist --watch  # …and repack whenever a source changes
frame-kit schema meta             # a format as JSON Schema
frame-kit trim --shared a.png b.png  # cut art down to what is visible
frame-kit psd assets recipe.json  # build frame art from a Photoshop template
frame-kit migrate --from 0.11.0   # rewrite the frames for this frame-kit
frame-kit --help
```

A frame is any directory holding a `frame.meta.json`, so this works both in a
workspace of packages and in a flat repository.

`validate` loads every frame through Vite, parses it against `FrameSchema`,
resolves every asset to a file that exists, and round-trips it through the
manifest in memory. Problems are collected rather than thrown, so one run
reports everything; under GitHub Actions they become inline annotations.

`build` adds hashing, zipping and the release index. Each frame becomes a
`<slug>-<version>.cardframe`, and `frame-index.json` describes the set.

Exit codes: `0` clean, `1` one or more frames failed, `2` used wrongly.

### Frames you do not want to ship

A descriptor can opt its frame out of every build:

```json
{
  "id": "com.example.example",
  "private": true,
  "author": { "name": "Your Name" },
  "license": "CC-BY-4.0"
}
```

`validate` still loads and checks it; `build` reports it as skipped and packs
nothing, so it never reaches a bundle, the index, or a release. That is the
combination a worked example needs — a reference frame stays in the repository
and stays correct, without an `id` that is permanent identity ending up in
somebody's release by accident.

### `--watch`

`build --watch` builds once, then rebuilds only the frames whose files changed,
until you stop it. It is meant to be pointed at a folder Card Anvil is linked to,
so saving a source file updates the preview without any manual step.

```bash
frame-kit build --out ~/CardAnvilFrames --watch
```

A failed rebuild leaves the previous bundle in place and prints the problem — the
app keeps rendering the last good build rather than losing the frame mid-edit.
Bundles are written atomically, so a watcher on the other side never reads a
half-written file. `--watch` refuses to combine with `--json` or `--summary-md`,
which describe a single run that has finished.

Changes are debounced 200 ms, and a rebuild already in flight is allowed to
finish before the next one starts: two builds writing one bundle would race.
Output files, dotfiles, `node_modules`, `dist` and editor droppings are ignored,
so a rebuild cannot trigger itself.

Because bundles are byte-deterministic, saving a file that does not change the
built output produces an identical bundle, and a consumer watching for content
changes sees nothing happen — which is correct.

⚠ **Frames are loaded through a long-lived Vite server**, and its SSR module
cache is invalidated on each pass. Without that a rebuild would re-serve the
module Vite loaded first, so an edited layout number would rebuild
byte-identically and the watch would appear to do nothing. If you embed the
build API yourself, call `invalidateFrameModules` between passes on a server you
reuse.

Packaging needs Vite — it is what turns `import w from "./w.png"` into a file —
so it is an **optional** peer dependency, loaded only when packaging runs. The
schemas above work under plain Node and in a browser without it.

### `frame-kit trim`

```bash
frame-kit trim [--shared] [--out <dir>] [--dry-run] [--json] <png...>
```

Cuts PNGs down to their visible pixels and prints where each now sits on the
sheet. Art is authored on the full sheet so it lines up by itself, but a
renderer decodes, caches and composites every pixel of an image, transparent or
not — a Saga banner is under 5% of its sheet, and trimmed it costs a twentieth
as much on every card.

`--shared` cuts every image given to one rectangle, the smallest holding all of
their visible pixels, so images drawn together — a banner and the masks cut from
it — keep one position. Put that position in the frame wherever a field asks for
one, such as `saga.bannerOrigin`; only fields that take a position can use
trimmed art.

The pixels kept are byte-for-byte the originals, and the chunks that tell a
decoder how to show them — colour profile, gamma — are carried over, so the art
draws exactly as before. Each trimmed image also records its position in an
`oFFs` chunk, so trimming it again reports where it sits on the sheet rather
than in itself. Without `--out` each image replaces its original. Only 8-bit
PNGs are trimmed: decoding 16 bits a channel would lose detail.

### `frame-kit migrate`

```bash
frame-kit migrate --from <x.y.z> [--dry-run] [--json] [--root <dir>]
```

After upgrading frame-kit, rewrites the frames for it: each release that breaks a frame ships a
codemod, and `migrate` runs every one between the version the frames were written for
(`--from`) and the installed one. `--dry-run` lists the files it would change. Frame Studio's
Update everything runs it for you, on a branch, and shows each layout before and after.

### The studio

The visual box editor is Frame Studio, a desktop app in this repository
(`apps/frame-studio`). It was `frame-kit studio` until 0.12; that command is
gone. The app runs frame-kit's `./studio` export in a Node process of its own.

It runs the frame-kit your repository has installed, so the studio loads, edits and draws your
frames with the version they're written for, and a frame-kit update reaches it without an app
update. `frameStudio.api` in this package's `package.json` says which version of what the app uses
from frame-kit this release provides; the app runs it when it shares the app's major, and its own
otherwise.

### `frame-kit psd`

```bash
frame-kit psd export <recipe.json> --psd <file.psd> [--dump] [--dump-only] [--only <prefix>]
frame-kit psd assets <recipe.json> [--skip-assets]
# both: [--root <dir>] [--work <dir>]
```

Builds a frame's art from a layered Photoshop template, such as a Proxyshop
`.psd`. A JSON **recipe** maps the PSD's layers to the frame's asset families,
and it drives two steps:

1. **`export`** drives Photoshop to render each layer combination the recipe
   lists as a full-canvas PNG. Photoshop does the compositing because nothing
   else gets adjustment layers, blend modes, clipping and group masks exactly
   right. `--dump` also writes `layers.json`: the layer tree with bounds, blend
   modes, and each text layer's font, effective size and colour.
2. **`assets`** turns those PNGs into the frame's sheets, crops, crowns and
   masks, solves the two-colour `rightHalf` blend from the PSD's own two-colour
   layers, checks the results, and drafts `boxes.draft.ts` from `layers.json`.
   It writes a `report.json` with every placement, mask coverage, blend RMS and
   file size, and exits `1` if a check failed.

```bash
frame-kit psd export frames/my-frame/psd-recipe.json --psd ~/templates/my.psd --dump-only
frame-kit psd export frames/my-frame/psd-recipe.json --psd ~/templates/my.psd --dump
frame-kit psd assets frames/my-frame/psd-recipe.json
```

Renders, `layers.json` and the reports go to the work folder,
`.psd-export/<recipe.frame>/` under `--root` by default. It is scratch: keep it,
and the PSD, out of version control, and commit the recipe and the assets.
Assets are written under the recipe's `post.frameDir`, relative to `--root`.
Barrels and `boxes.ts` stay hand-written: the draft is a starting point.

- **`export` needs Windows with Photoshop installed.** It talks to Photoshop
  over COM, and starts it if it is not running. `assets` runs anywhere.
- **Install the template's fonts first.** Missing-font dialogs are suppressed,
  so a text layer in a missing font renders in a substitute without a word.
- **The PSD must be the canvas size** — 3264 × 4440 at 1200 DPI, the full
  printed sheet including bleed, by default — because nothing is scaled.
  Proxyshop's 1200 DPI templates already are.

Recipes have a JSON Schema: `frame-kit schema psd-recipe`, also shipped as
`schema/psd-recipe.schema.json`, so `"$schema"` gives an editor completion. The
recipe format and workflow are documented in the
[`psd-import` agent skill](skills/psd-import/SKILL.md), which ships with this
package. For a frame no template exists for, the
[`redraw-from-print` skill](skills/redraw-from-print/SKILL.md) covers making its
art from scans of printed cards.

### `@cardanvil/frame-kit/layout`

How a frame is drawn for one card, as pure functions:

- `selectFrameLayers(details, options)` — the base frame and section overlays a
  set of `FrameDetails` selects. Split out of Card Anvil's `getFrameLayers`, so
  the studio and the renderer cannot drift on two-colour splits, hybrid halves
  or the coloured-artifact fallback.
- `sectionColorsFor(details, rules, state, facts)` — the colors a layout's
  `sectionColors` rules decide for one card, matched against the same render
  state as `overrides`. Only the sections a rule decides are returned: hand
  them to `selectFrameLayers` as `sectionColors`, and use the crown, nickname
  and P/T ones in place of `crownColors`, `nicknameColors` and `ptBoxColor`
  (`singleSectionColor` for the plate).
- `frameDetailsFor(shape)` — those details from a plain description of a card
  (colours plus artifact / vehicle / land / enchantment / hybrid / devoid),
  for callers with no Scryfall card to parse.
- `placeAsset(path, config)` — where a piece of art is drawn. Most frame art is
  full-sheet and centres, but crowns, nicknames and PT plates come from the
  layout's own render config; centring those puts a legendary crown in the
  middle of the card.
- `resolveFrameAsset` / `resolveBaseFrame` — exact per-family lookup, and the
  base-frame fallback chain.
- `frameCutoutMasks(input)` — the masks cut out of a face's frame body, in the
  renderer's order: "No Border", the legendary crown's space, the extended-art
  silhouette, the colorless nickname banner.
- `ringMaskFor(masks, useFullBorder)` and `borderStateFor(input)` — the mask a
  border color recolors through, and the border state that results:
  `default`, `light`, `dark` or `none`.
- `resolveBoxOverrides(boxes, state)` — a box set with each text box's
  `overrides` merged in for one render's border state and template settings,
  so everything that draws a frame agrees on what a condition matches.
  `overrideMatches` tests a single rule, and
  `resolveSecondFaceBoxOverrides` does the same for a `secondFaceBoxes` set.
- `turnPlacement(sheet, rotation)` / `turnMatrix(sheet, rotation)` — where a
  turned box set (one with a `rotation`) sits on the sheet, as a node's
  position and rotation or as a matrix. `turnedSheetSize` is the sheet as such
  a set measures it, `turnedBoundsOnSheet` one of its boxes back on the sheet
  as printed, and `turnedVectorOnSheet` / `sheetVectorInTurned` a direction
  taken one way or the other.
- `templateSettingDefaults(frame)`, `mergeTemplateSettings` and
  `layoutTemplateSettings(settings, layout)` — a frame's settings the way Card
  Anvil stores them, and the values in effect for one layout.
- `textOutlineFor(box)` / `textShadowFor(box)` — how a plain-text box is
  outlined or shadowed; `richTextShadowFor(box)` the shadow under the words of
  a rich-text box, which only `textShadow` turns on.
- `getReadableTextColor` and friends — the contrast rule that decides whether
  a border color reads as light or dark.

Card Anvil still owns the other half — reading a Scryfall card into
`FrameDetails` — because that is where the Scryfall types live.

## Type it, then validate it

Typing a config as `Frame` is weaker than the schema a loading app enforces. The clearest example:
passing a whole asset barrel to a typed field type-checks even when the barrel exports extra keys,
because excess property checks do not apply to namespace objects — and those extra keys then enter the
frame contract where nothing can resolve them.

```ts
import { FrameSchema } from "@cardanvil/frame-kit";

const result = FrameSchema.safeParse(myFrame);
expect(result.error?.issues ?? []).toEqual([]);
```

## The coordinate space

Boxes are **absolute pixels** on a **3264 × 4440** canvas.

⚠ **A Magic card face is 63 × 88 mm** — _not_ 2.5 × 3.5 inches, which is the poker-card size and is
wrong by 0.5 mm across and 0.9 mm tall, roughly 24 × 43 pixels at 1200 DPI. In inches the card is
2.48 × 3.46.

The canvas is **not** the card face: it is the full printed sheet **including bleed** — 2.72 × 3.7 in
(69.09 × 93.98 mm) at 1200 DPI, about 3 mm of bleed per edge. A box at `y: 0` sits in the bleed, above
the top of the card. Override the canvas per frame with `config.canvas`.

`fontSize` is in **points**, not pixels; the renderer converts.

## The distributable format

`@cardanvil/frame-kit/manifest` converts a `Frame` into something an app can install: a `frame.json`
with every asset URL rewritten to a package-relative path, plus the files themselves.

Asset positions are found by **walking the schema**, not from a hard-coded list of field paths, so a
new asset field in the contract is picked up automatically.

```ts
import { frameToManifest } from "@cardanvil/frame-kit/manifest";

const manifest = frameToManifest(myFrame, {
  id: "com.example.parchment",
  version: "1.0.0",
  resolveAsset: (url) => ({ path: `assets/${hashOf(url)}.png` }),
});
```

`manifestToFrame` reverses it, turning package-relative paths back into URLs the renderer can load —
an object URL for a zip, an `asset://` URL for a directory on disk, an absolute URL for a remote
package.

A manifest carries a `contractVersion` of the form `MAJOR.MINOR`, independent of this package's
version. A differing major is refused; a newer minor loads with a reduced-fidelity warning, because
added fields are always optional. A layout the loader does not recognise is dropped with a
degraded note rather than failing the frame, so one new layout cannot cost an author every other
one. Packaging preserves everything the contract defines and drops everything it does not — keys
outside the schema do not survive the round trip.

## Licence

MIT. See [LICENSE](https://github.com/Card-Anvil/frames/blob/trunk/LICENSE).

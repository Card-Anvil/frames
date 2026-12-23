# Recipe reference

The JSON Schema is `frame-kit schema psd-recipe`, also shipped as
`node_modules/@cardanvil/frame-kit/schema/psd-recipe.schema.json`. Unknown keys
are an error, so a misspelt field fails loudly instead of being ignored.

Paths in `to` and `writeMasks` are relative to `post.frameDir`, which is
relative to `--root` (default: the current directory). Every `from`, `with`,
`without`, `pair`, `a` and `b` names a render: `raw/<name>.png` in the work
folder.

## Top level

| Field      | Shape                                   | Meaning                                                    |
| ---------- | --------------------------------------- | ---------------------------------------------------------- |
| `frame`    | string, required                        | Names the work folder, `.psd-export/<frame>/`              |
| `tables`   | `{ name: [{ key: "value" }] }`          | Rows that fill `{key}` placeholders in entries with `each` |
| `baseline` | `{ clear?, hide?, show? }`, layer paths | Applied before every render                                |
| `renders`  | `[{ name, each?, show?, hide?, … }]`    | One full-canvas PNG each; fields below                     |
| `post`     | object, below                           | What `frame-kit psd assets` builds                         |

## `renders`

| Field        | Shape                           | Meaning                                            |
| ------------ | ------------------------------- | -------------------------------------------------- |
| `name`       | string, required                | `raw/<name>.png`; may contain `/`                  |
| `each`       | table name                      | One render per row                                 |
| `show`       | layer paths                     | Shown, with every group above them                 |
| `hide`       | layer paths                     | Hidden                                             |
| `fill`       | `[{ layer, color: "#rrggbb" }]` | A Solid Color fill directly above `layer`, clipped |
| `enableMask` | layer paths                     | Turn on each layer's disabled layer mask           |
| `layerMask`  | layer path                      | Render only this layer's layer mask; nothing else  |

`{key}` is filled in every one of them, `fill`'s `layer` and `color` included.
Two renders with one name are an error.

A render applies, in order: the baseline, `hide`, `show`, `enableMask`, then
`fill`. Fills and masks are removed again before the next render, so they never
leak into one that does not ask for them.

- **`fill`** is for templates that colour a shape in code. Proxyshop's vector
  templates draw a white or black `Shape` group and clip a Solid Color fill to
  it at render time, from a colour map in the template class. The fill sits
  directly above `layer` in its parent and is clipped to it, so it covers
  exactly the pixels `layer` draws, whether `layer` is a group or one layer.
  `layer` must be shown, by the baseline or `show`, for the fill to show.
  `color` must be six hex digits after filling, or expansion fails.
- **`enableMask`** turns on a mask the PSD stores disabled, such as a mask that
  hides the top of the frame where a legendary crown goes. A path whose layer
  has no layer mask is an error.
- **`layerMask`** writes white whose alpha is the layer's layer mask, with every
  other layer hidden. Use it for a layer that carries only a mask, such as
  Proxyshop's `Masks/1/2` blend: shown, it renders nothing. Area outside the
  mask's own bounds counts as the mask's background colour. It cannot be
  combined with `show`, `hide`, `fill` or `enableMask`.

A render with a missing layer fails as `No layer: <path>`, and one with a
`enableMask` or `layerMask` path that has no mask as `No layer mask: <path>`.

## `post`

`{key}` is filled only in the fields listed per entry. `group`, `within` and
`carve` are literal.

| Field          | Shape                                         | Filled                  |
| -------------- | --------------------------------------------- | ----------------------- |
| `frameDir`     | string, required                              |                         |
| `canvas`       | `[width, height]`, default `[3264, 4440]`     |                         |
| `artWindow`    | `[x, y, w, h]`                                |                         |
| `sheets`       | `[{ from, to, each?, artWindow?: false }]`    | `from`, `to`            |
| `crops`        | `[{ from, to, each?, group }]`                | `from`, `to`            |
| `crowns`       | `[{ with, without, to, each?, group }]`       | `with`, `without`, `to` |
| `masks`        | `{ name: { union, minus?, rect?, invert? } }` |                         |
| `compareMasks` | `{ name: [a, b] }`                            |                         |
| `rightHalf`    | object, below                                 | `pair`, `a`, `b`        |
| `writeMasks`   | `{ maskName: path }`                          |                         |
| `boxes`        | `{ key: { layer } }`                          |                         |

They run in this order: sheets, crops and crowns, masks, compareMasks,
rightHalf, writeMasks, boxes. A mask can only use masks defined before it, and
`writeMasks` sees masks after `rightHalf` has carved them.

Every render must be exactly the canvas size; a render of another size stops
the build.

### sheets

A full-canvas copy. **Fails** if any pixel inside `artWindow` has alpha > 0.
`"artWindow": false` skips the check for that entry.

### crops and crowns

- **crops** take the bounds of each render's pixels with alpha > 0.
- **crowns** keep only the pixels where `with` differs from `without` by more
  than 2 in any RGBA channel, and take their bounds.
  - A pixel that differs for any crown in the `group` is kept in all of them, so
    a white crown over a white frame has no holes. Card Anvil draws the first
    colour's crown whole under the second's, and it would show through one.
    Put only the colours of one decoration in a group.
  - A hole every colour shares, or one in a crown with no other colour in its
    group, stays. Cut those against a marker: a `without` render that shows the
    crown layer with a `fill` colour the art doesn't use, such as `#ff00ff`.
  - Use a crown for decoration under other layers, such as a legendary crown
    beneath the title bar. A crop would carry along whatever covers it.
- Every member of a `group`, crops and crowns together, is cut to the union of
  their bounds. One placement then serves every colour.
- Each group's box is written to `report.placements` as `{ x, y, width,
  height }` on the canvas. That position is what a frame field asks for, such
  as a p/t plate's placement.
- **Fails** on an empty crop or a crown that adds nothing.

### masks

Each mask is per-pixel alpha in 0–1.

- `union`: renders (their alpha) or earlier masks, combined by maximum.
- `minus`: renders or masks to take away. Multiplies by (1 − alpha).
- `rect`: `[x, y, w, h]`. Zeroes everything outside it. This splits one shape
  in two, such as `title` and `type` from `titleAndType`.
- `invert`: `true` swaps covered and clear, after the three above. For
  example, a `legendary` cutout, everything except what a crown mask removes:
  `{ "union": ["mask/body"], "minus": ["mask/body-legendary"], "invert": true }`.

`report.masks[name].coverage` is the fraction of the sheet covered.
`compareMasks` records the mean absolute difference between two shapes in
`differs`, and **warns** when it is above 0.0005. It catches two layers that
should match, such as a normal and a land text box, when they do not.

`writeMasks` writes a mask as white pixels whose alpha is the mask. **Fails**
for a mask name that does not exist, and **warns** for one named `rightHalf`
(below).

### rightHalf

**Rarely ship a `rightHalf` mask.** Card Anvil has a shared one, a soft fade
down the middle, used for any layout that does not ship its own. What this
section solves is a fade too, so shipping it gains little, and an app older
than contract 1.29 splits two-colour crowns, nyx inserts and nickname banners
with the shared mask whatever the frame ships: there, the frame would blend in
one place and its crown in another. Writing one, through `to` or `writeMasks`,
**warns**.

Ship one when the template's blend is not a fade: torn, brushed or splattered.
Since contract 1.29 it splits the crown, nyx insert and nickname banner as well
as the frame, so one mask must suit them all; check that the PSD's two-colour
crowns split where its frame does. This section cannot solve such a mask, since
its result only varies across x. Solve `t` below for each pixel instead,
outside the recipe.

The section is still worth running on templates with two-colour layers. It
measures how well a blend rebuilds the PSD's pairs, and with `gold` it carves
gold-only ornaments out of the colour masks. Both of those are kept without
writing the mask:

```json
"rightHalf": {
  "each": "pairs",
  "pair": "pair/{P}",
  "a": "base/{a}",
  "b": "base/{b}",
  "within": ["pinlines", "rules"],
  "gold": "base/m",
  "carve": ["pinlines", "rules"],
  "maxRms": 3
}
```

How it is solved:

- For each pair, on pixels where `within` is at least 0.99 and the two colours
  differ enough (|b − a|² ≥ 40²), it projects `pair − a` onto `b − a`. That
  gives the share of colour b, `t`.
- It takes the median `t` per column for each pair, then the median across
  pairs.
  - A column needs `minSamples` pixels (default 50).
  - Columns with no samples are interpolated: 0 before the first known column,
    1 after the last.
- The profile is smoothed by `smooth` columns either side (default 9).
- The mask varies only across x, which is how frame-kit uses it.
- The result is the mask named `rightHalf`, written to `to` if given. Give
  `to` only to look at it: the RMS is measured against this solved blend, not
  Card Anvil's shared one, so it says how well the art blends, not where.

`report.rightHalf` has:

- `profile`: the columns where `t` first reaches 10%, 50% and 90%;
- for each pair, the RMS (0–255) of how well `a + t(b − a)` rebuilds it inside
  the region.

Without `gold`, an RMS above `maxRms` (default 3) **warns**.

With `gold`, it also finds pixels that most pairs draw exactly as the gold
render does, and not as a blend. Those are ornaments only the gold art has.

- "Most" means at least half the pairs: blend error > 20²·3 and gold error
  < 8²·3.
- The area is grown by `goldGrow` pixels (default 2) and softened.
- It is multiplied out of every mask in `carve`, so the gold base shows through
  there.
- RMS is then measured with gold kept, and a pair above `maxRms` **fails**.

If the RMS is high:

- Check that `within` covers only pixels the pairs actually blend.
- Check that every pair's `a` and `b` are in the same order as the PSD's
  gradient: `a` on the left.
- Look at `goldOwnedPixels`. Zero while ornaments are visible means `gold` is
  not set or names the wrong render.

### boxes

Needs `layers.json`, so export with `--dump`. Without it, this step only warns.

For each key, it finds the layer and writes `{ x, y, width, height }` from the
layer's bounds. Text layers also get:

- `fontSize`: the PSD's effective type size in px × 0.75, because frame-kit
  sizes are points and px = pt × 4/3;
- `color`, unless it is black.

The output is `boxes.draft.ts` in the work folder. It ends with each crop
group's placement. A layer that does not exist **warns**.

## How frame-kit composites two-colour cards

This decides what the masks must cover. The source of truth is
`frameLayers.ts` in `@cardanvil/frame-kit/layout`.

| Card              | Composite                                                                                                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gold, two colours | The gold base. Colour 1 through `pinlines` and `rules`, then colour 2 through the same masks × `rightHalf`. Outside those masks stays gold, normally the title and type bars. |
| Hybrid            | Colour 1's base, colour 2 through `rightHalf`, then the `c2` sheet through `titleAndType`.                                                                                    |
| Land              | The `land` family by colour identity. `base.l` is the colourless land.                                                                                                        |

So:

- `pinlines` and `rules` must cover every pixel that changes colour on a
  two-colour card and nothing else.
- `titleAndType` covers the bars.
- `rightHalf` is the blend across the card. It is Card Anvil's shared mask;
  the frame does not ship one (see `rightHalf` above).

A gold-only ornament inside `pinlines` would be painted over by the colours.
That is what `gold` and `carve` remove.

An overlay whose mask the layout does not ship is skipped, except `rightHalf`,
which falls back to the shared mask. So a template whose text box follows the
title bars (`twins`) rather than the pinlines leaves `rules` out and puts the
text box in `titleAndType`; a gold pair then keeps the gold text box.

A template that blends two colours in code, such as a Proxyshop vector
template drawing a gradient fill, has no two-colour layers, so there is no pair
to render and no `rightHalf` section. Its blend comes from Card Anvil's shared
mask like any other frame's; compare a two-colour card with the template's own
render, and expect the split to sit where Card Anvil puts it rather than where
the template did.

## Output files

- **The work folder** (`.psd-export/<frame>/` by default) holds:
  - `raw/<render>.png`;
  - `layers.json`, with `--dump`. Each node has `name`, `type`, `visible`,
    `opacity`, `blend` and `bounds`, plus `children` for a group, and for a
    layer `kind` and `clipped`. Text layers add `text` (font, colour, size).
    Solid-fill and shape layers add `fill`, their own colour as six hex digits.
    A layer or group with a mask adds `mask: { pixel, enabled, vector }`, so a
    disabled mask shows as `pixel: true, enabled: false`;
  - `export.log`;
  - `_run.jsx`, the script Photoshop ran;
  - `report.json`: failures, warnings, placements, rightHalf, masks, the size
    of each asset written, and the total bytes;
  - `boxes.draft.ts`.
- **`post.frameDir`** holds every `to` and `writeMasks` path.

Nothing else is written, and code (barrels, `boxes.ts`, the frame module) is
never generated.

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
| `renders`  | `[{ name, each?, show?, hide? }]`       | One full-canvas PNG each                                   |
| `post`     | object, below                           | What `frame-kit psd assets` builds                         |

In `renders`, `{key}` is filled in `name`, `show` and `hide`. Two renders with
one name are an error.

## `post`

`{key}` is filled only in the fields listed per entry. `group`, `within` and
`carve` are literal.

| Field          | Shape                                      | Filled                  |
| -------------- | ------------------------------------------ | ----------------------- |
| `frameDir`     | string, required                           |                         |
| `canvas`       | `[width, height]`, default `[3264, 4440]`  |                         |
| `artWindow`    | `[x, y, w, h]`                             |                         |
| `sheets`       | `[{ from, to, each?, artWindow?: false }]` | `from`, `to`            |
| `crops`        | `[{ from, to, each?, group }]`             | `from`, `to`            |
| `crowns`       | `[{ with, without, to, each?, group }]`    | `with`, `without`, `to` |
| `masks`        | `{ name: { union, minus?, rect? } }`       |                         |
| `compareMasks` | `{ name: [a, b] }`                         |                         |
| `rightHalf`    | object, below                              | `pair`, `a`, `b`        |
| `writeMasks`   | `{ maskName: path }`                       |                         |
| `boxes`        | `{ key: { layer } }`                       |                         |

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

`report.masks[name].coverage` is the fraction of the sheet covered.
`compareMasks` records the mean absolute difference between two shapes in
`differs`, and **warns** when it is above 0.0005. It catches two layers that
should match, such as a normal and a land text box, when they do not.

`writeMasks` writes a mask as white pixels whose alpha is the mask. **Fails**
for a mask name that does not exist.

### rightHalf

frame-kit's two-colour blend mask, solved from the PSD's own two-colour layers.

```json
"rightHalf": {
  "each": "pairs",
  "pair": "pair/{P}",
  "a": "base/{a}",
  "b": "base/{b}",
  "within": ["pinlines", "rules"],
  "to": "regular/masks/rightHalf.png",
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
- The result is the mask named `rightHalf`, written to `to` if given.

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
- `rightHalf` is the blend across the card.

A gold-only ornament inside `pinlines` would be painted over by the colours.
That is what `gold` and `carve` remove.

## Output files

- **The work folder** (`.psd-export/<frame>/` by default) holds:
  - `raw/<render>.png`;
  - `layers.json`, with `--dump`;
  - `export.log`;
  - `_run.jsx`, the script Photoshop ran;
  - `report.json`: failures, warnings, placements, rightHalf, masks, the size
    of each asset written, and the total bytes;
  - `boxes.draft.ts`.
- **`post.frameDir`** holds every `to` and `writeMasks` path.

Nothing else is written, and code (barrels, `boxes.ts`, the frame module) is
never generated.

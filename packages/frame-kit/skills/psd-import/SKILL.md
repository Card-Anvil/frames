---
name: psd-import
description: >
  Use when building a Card Anvil frame's art from a layered Photoshop template (.psd), such as a Proxyshop template: writing or fixing a `frame-kit psd` recipe, exporting layer combinations from Photoshop, generating the frame's sheets, crops, crowns and masks, checking the two-colour blend, reading report.json failures, turning boxes.draft.ts into the frame's boxes, or colouring a template whose shapes are coloured in code, such as Proxyshop's vector templates. Not for hand-drawn art, tuning boxes visually (Frame Studio), or packaging frames (frame-kit validate/build).
metadata:
  purpose: >
    Convert a layered Photoshop or Proxyshop template into a Card Anvil frame's assets and starting boxes with `frame-kit psd export` and `frame-kit psd assets`, driven by a JSON recipe.
  type: core
  library: "@cardanvil/frame-kit"
  library_version: "0.15.0"
sources:
  - "Card-Anvil/frames:packages/frame-kit/src/cli/psd/*.ts"
  - "Card-Anvil/frames:packages/frame-kit/extendscript/psd-export.jsx"
  - "Card-Anvil/frames:packages/frame-kit/src/layout/frameLayers.ts"
---

# Build a frame from a Photoshop template

A JSON **recipe** maps the PSD's layers to the frame's asset families. Two
commands use it:

1. `frame-kit psd export` drives Photoshop to render each layer combination the
   recipe lists as a full-canvas PNG. **Windows with Photoshop only.**
2. `frame-kit psd assets` turns those PNGs into the frame's art, checks it, and
   drafts text boxes. Runs anywhere.

Photoshop composites because nothing else reproduces adjustment layers, blend
modes, clipping and group masks exactly. Everything after that is Node.

## Setup

Check before starting, and tell the user what is missing rather than working
around it:

- Windows with Photoshop installed, for `export`. It is driven over COM
  (`Photoshop.Application`) and starts if it is not running.
- **The template's fonts installed.** Missing-font dialogs are suppressed, so a
  text layer in a missing font (Proxyshop's DFC icons use the `mana` font)
  renders in a substitute, silently.
- A PSD the size of the canvas: 3264 × 4440 at 1200 DPI by default. Nothing is
  scaled. Proxyshop's 1200 DPI templates are already this size.
- The frame directory exists. Make it with the repository's `new-frame` script
  if it has one.

The canvas is the **full printed sheet including bleed** (69.09 × 93.98 mm),
not the 63 × 88 mm card face. PSD and frame coordinates share it 1:1, so
`y: 0` is in the bleed.

## Workflow

Keep the recipe beside the frame, e.g. `frames/<slug>/psd-recipe.json`, with
`"$schema": "../../node_modules/@cardanvil/frame-kit/schema/psd-recipe.schema.json"`
(adjust the depth) for editor completion. Commands run from the repository
root; the work folder defaults to `.psd-export/<recipe.frame>/`. Add
`.psd-export/` to `.gitignore`, and never commit the PSD.

```bash
# 1. Dump the layer tree. Write a recipe with just "frame" first.
frame-kit psd export frames/<slug>/psd-recipe.json --psd <file.psd> --dump-only
#    -> .psd-export/<frame>/layers.json

# 2. Write tables, baseline and renders (below), then export them all.
#    Several seconds per render; progress is in .psd-export/<frame>/export.log.
frame-kit psd export frames/<slug>/psd-recipe.json --psd <file.psd> --dump

# 3. Re-export only what changed while iterating.
frame-kit psd export frames/<slug>/psd-recipe.json --psd <file.psd> --only crown/

# 4. Write `post`, then build the assets into post.frameDir.
frame-kit psd assets frames/<slug>/psd-recipe.json
#    --skip-assets runs every check and writes the reports, but no PNGs
```

Then:

5. Read `.psd-export/<frame>/report.json`. Fix every entry in `failures`; the
   command exits 1 while any remain. Judge each `warnings` entry and tell the
   user about the ones you keep.
6. Look at the renders and assets. Open PNGs and check them visually: a check
   passing does not mean the art is right.
7. Write the asset barrels by hand. Each barrel exports only the keys its
   frame field accepts, for example
   `export { default as w } from "./w.png";`. The command never writes code.
8. Copy values from `.psd-export/<frame>/boxes.draft.ts` into the frame's
   `boxes.ts`, using `report.placements` for crop groups such as the p/t plate.
   Then the user tunes the boxes in Frame Studio and against real
   renders.
9. Run `frame-kit validate`.

## Writing the recipe

Read [the recipe reference](references/recipe.md) before writing or changing
any `post` section. It covers every field, what each check measures, and how
frame-kit composites two-colour cards, which decides what the masks must
cover.

The shape, with the patterns that matter:

```json
{
  "$schema": "../../node_modules/@cardanvil/frame-kit/schema/psd-recipe.schema.json",
  "frame": "my-frame",
  "tables": {
    "colors": [
      { "c": "w", "C": "W" },
      { "c": "u", "C": "U" }
    ]
  },
  "baseline": {
    "clear": ["Background", "Pinlines & Textbox"],
    "hide": ["Border Crop", "Art Frame"]
  },
  "renders": [
    {
      "name": "base/{c}",
      "each": "colors",
      "show": ["Background/{C}", "Pinlines & Textbox/{C}"]
    },
    { "name": "mask/textbox", "show": ["Masks/Textbox"] }
  ],
  "post": {
    "frameDir": "frames/my-frame",
    "artWindow": [374, 599, 2516, 1867],
    "sheets": [
      { "from": "base/{c}", "to": "regular/base/{c}.png", "each": "colors" }
    ]
  }
}
```

- `each: "<table>"` repeats an entry per row, filling every `{key}` from it.
- Layer paths are `/`-separated from the document root. A layer name that
  contains `/` (`Power / Toughness`) still resolves: the longest matching run
  of segments wins.
- Every render starts from the visibility the document had when the export
  began, then applies the baseline, then its own `hide`, then its own `show`,
  then any `enableMask` and `fill` (below), which are undone before the next
  render. Showing a layer also shows every group above it. If the PSD is
  already open in Photoshop, its current visibility is the starting point, and
  it is left open and unsaved.
- `baseline.clear` shows a group and hides all its children. Use it for colour
  groups, so each render turns on exactly one colour.
- Render names may contain `/` and become subfolders of `raw/`.

## Templates that colour shapes in code

Proxyshop's vector templates (classes extending `VectorTemplate`) keep part of
the frame as a plain white or black `Shape` group and colour it while rendering:
a Solid Color fill clipped to the group, or a gradient for two colours. Showing
layers alone then renders every colour the same. The tells:

- In `layers.json`, a group whose only child is `Shape`, with no colour
  layers beside it, and shape layers whose `fill` is one flat colour.
- In the template's Python class, a `*_color_map` of RGB lists and
  `generate_layer` called with them.

Read the colours from the class, not the PSD: copy each map entry the frame
needs into a table as `#rrggbb`, and give each render a `fill`:

```json
"tables": {
  "colors": [
    { "c": "w", "C": "W", "pin": "#fcfeff" },
    { "c": "u", "C": "U", "pin": "#0075be" }
  ]
},
"renders": [
  {
    "name": "base/{c}",
    "each": "colors",
    "show": ["Pinlines/Shape/Normal", "Textbox/{C}"],
    "fill": [{ "layer": "Pinlines", "color": "{pin}" }]
  },
  {
    "name": "crown/{c}",
    "each": "colors",
    "show": ["Pinlines/Shape/Normal", "Textbox/{C}", "Pinlines/Shape/Legendary"],
    "enableMask": ["Pinlines/Shape/Normal"],
    "fill": [{ "layer": "Pinlines", "color": "{pin}" }]
  }
]
```

- **Two colours:** these templates blend in code too, so there are no
  two-colour layers and no `rightHalf` section. Ship no `rightHalf` mask: the
  frame uses Card Anvil's shared one, like its crowns and nickname banners
  (the reference's `rightHalf` section says why).
- **Legendary:** a crown that replaces the top of the frame does it through a
  layer mask the PSD stores disabled (`mask.enabled: false` in `layers.json`).
  Turn it on with `enableMask` in the crown render, as above, and cut the crown
  with `crowns` against the plain render as usual. Then check that the crown
  render is nowhere more transparent than the base. A crown overlay can only
  add pixels, so anything it removes needs a `legendary` cutout, built with
  `invert` (see the reference's masks section).
- **Which colour each section takes:** the class also picks a colour per
  section (`pinlines_colors`, `textbox_colors`, `twins_colors`,
  `crown_colors`, `pt_colors`), and a template may override Card Anvil's
  defaults: `EtchedTemplate` keeps an artifact's body and crown the Artifact
  colour whatever the card's colours. Where the class differs, say so on the
  layout with `sectionColors` (documented on `SectionColorsSchema`) rather
  than baking a special case into the art. Check a
  printed card too: Etched's printed P/T plate is the artifact colour, though
  the class draws it in the card's.

## Common mistakes

- **Assuming `export` worked because it exited.** It succeeds only when
  `export.log` ends in exactly `DONE`. `DONE with N error(s)` lists each failed
  render above it, usually as `No layer: <path>`. Check the path against
  `layers.json`.
- **Text in the wrong font.** Nothing reports it. Compare text renders with
  the PSD and install the font. Only then re-export with `--only`.
- **A sheet failing "art window not clear".** The render shows something inside
  the art window, often a reference or "Art Frame" layer left visible. Hide it
  in the baseline. Set `"artWindow": false` on a sheet only for art meant to
  cover the window, such as full-art or borderless sheets.
- **Cropping a decoration that sits under other layers.** A `crops` entry cuts
  the render's alpha, so it carries along whatever is drawn over the
  decoration. Use `crowns` (`with` minus `without`) to keep only the pixels the
  decoration adds.
- **A crown covering the gold title bar.** Where two-colour cards have a gold
  bar and the crown render redraws the bar in the card's colour, the crown
  carries it along and hides the gold. Show the same bar layer in both the
  `with` and `without` renders, so the bar is no difference, then check a
  two-colour legendary card in Card Anvil.
- **Giving a crop and a crown the same `group`.** Groups are shared between
  `crops` and `crowns`, so they would be cut to one combined box. Use distinct
  names unless that is intended.
- **Every colour rendering the same.** The template colours a shape in code;
  add a `fill` from the class's colour map (above).
- **A blank render of a mask layer.** A layer that carries only a mask draws
  nothing when shown. Use `layerMask` to see the mask.
- **Shipping a `rightHalf` mask that is only a fade.** Card Anvil's shared
  mask already is one, and apps older than contract 1.29 split two-colour
  crowns and nickname banners with it whatever the frame ships. `assets`
  warns; leave `to` off the `rightHalf` section and keep `rightHalf` out of
  `writeMasks`. A blend the PSD tears, brushes or splatters is worth a mask of
  its own (see the reference).
- **Editing assets by hand and then re-running `assets`.** The command
  overwrites everything under `frameDir` that the recipe names. Put the fix in
  the recipe instead.
- **A high rightHalf RMS.** See the reference. Usually `within` covers pixels
  the pair does not blend, or a gold-only ornament needs `gold` and `carve`.
- **Treating boxes.draft.ts as final.** Its boxes are ink bounds of the PSD's
  sample text. The frame's real text boxes are usually wider, and the user
  checks them in the studio.

## Completion

- `frame-kit psd assets` exits 0 with no `failures` in `report.json`.
- Every warning has been read, and either fixed or explained to the user.
- Barrels exist for every asset folder, and `frame-kit validate` passes.
- The recipe, assets, barrels and `boxes.ts` are committed. `.psd-export/` and
  the PSD are not.
- Tell the user to check the frame in Card Anvil (`frame-kit build`, then drag
  the `.cardframe` in). Only the app shows the final pixels.

# @cardanvil/frames-workspace skill spec

Skills for people authoring frames with `@cardanvil/frame-kit`. They ship in the frame-kit
package (`packages/frame-kit/skills/`). Consumer repositories, such as the ones Frame Studio
makes, install them with TanStack Intent.

## psd-import

**Task:** turn a layered Photoshop template, usually a Proxyshop `.psd`, into a frame's art and
starting boxes.

**Evidence:**

- `packages/frame-kit/src/cli/psd/*` (`frame-kit psd export|assets`) and its tests.
- `packages/frame-kit/extendscript/psd-export.jsx`.
- `src/layout/frameLayers.ts`, for how two-colour cards composite.
- The Crimson Fang frame, built this way in a consumer repository. Its recipe is the test
  fixture `src/cli/psd/__fixtures__/crimson-fang.recipe.json`.

**Decisions:**

- One skill covers the whole workflow: recipe, export, assets, boxes. The steps are a single
  developer task built around a single recipe. The full field reference sits behind a link
  (`references/recipe.md`), and the skill says to read it before writing `post`.
- The command never generates barrels or `boxes.ts`. The skill says to hand-write them, because
  frames are data and the draft is only a starting point.
- `export` is Windows-only, because it drives Photoshop over COM. The skill tells the agent to
  report missing prerequisites instead of working around them.

**Verification:** `frame-kit psd assets` rebuilt Crimson Fang from its existing renders. All 60
assets were pixel-identical to those from the earlier sharp-based tool in the consumer repository.
The report (placements, mask coverage, rightHalf profile and RMS) matched exactly.

**Vector templates (added with render `fill`, `enableMask`, `layerMask` and mask `invert`):**

- Evidence: Proxyshop's `EtchedTemplate` (`src/templates/normal.py`) and `LOTRTemplate`. Their
  frame body is a white or black `Shape` group that `VectorTemplate.generate_layer` colours with
  a clipped Solid Color fill or gradient from a class colour map, and their two-colour textbox
  blend copies the mask of an empty `Masks/1/2` layer. Visibility alone cannot export either.
- Decision (maintainer): bake each colour into ordinary sheets at export, rather than tint a
  mask at render time in Card Anvil. No Frame schema or contract change.
- Decision: the skill says to read colours from the template class, not the PSD, because the PSD
  holds no colour for those shapes. Gradients are not reproduced.
- Decision (maintainer): **a frame ships no `rightHalf`; it uses Card Anvil's shared mask.**
  Evidence: Card Anvil's `buildRightHalfMaskedNode` (`src/konva/nodes/imageNodes.ts`) splits
  two-colour crowns, nyx inserts and nickname banners with `globalMasks.rightHalf` whatever the
  layout ships, so Etched's template-derived mask put its nickname banner's split visibly off
  its body's. The maintainer preferred the shared mask over making the app honour the frame's.
  `assets` now warns on `rightHalf.to` and on `writeMasks.rightHalf`; the `rightHalf` section is
  kept for its RMS check and gold carving. Crimson Fang and Etched were changed to match.
- Decision: legendary crowns that replace the top of the frame through a disabled mask use
  `enableMask` and the usual `crowns` diff. Etched showed no pixel the crown render makes more
  transparent than the base, so no `legendary` cutout was needed; the skill says to check that.
- Verification: unit tests cover expansion, hex validation, `layerMask` exclusivity, the config
  reaching Photoshop, `invert` and the shipped-`rightHalf` warnings. The ExtendScript half ran in
  Photoshop on Etched (34 renders, `DONE`): fills, `enableMask`, `layerMask` and the cleanup
  between renders all worked, and `assets` built the frame with no failures or warnings.
  Crimson Fang rebuilt pixel-identical apart from the dropped `rightHalf.png`.

**Per-section colours (added with the layout's `sectionColors`, contract 1.15):**

- Evidence: Etched rendered a coloured artifact's body, crown, nickname banner and P/T plate in
  the card's colours. `EtchedTemplate.pinlines_colors` and `crown_colors` return Artifact for
  any non-land artifact, and printed etched cards (CMM Torrential Gearhulk, CMR Armix) keep the
  body, crown and plate silver. Frames had no way to say so; Card Anvil chose every section's
  colour in code.
- Decision (maintainer): a general, per-section rule list on the layout, conditional on the
  existing render conditions, rather than an artifact-only flag. The P/T plate follows the
  printed card rather than Proxyshop; a vehicle keeps the vehicle plate, as printed (ACR Jackdaw).
- Decision: the skill points authors at `sectionColors` from the vector-template section,
  because that is where a template's colour properties are read.

**One crown shape per group:**

- Evidence: each colour's crown was cut from its own difference alone, so pixels that matched
  the sheet became holes. Card Anvil draws a two-colour card's first crown whole and masks the
  second over it, so the first showed through them (red streaks on Etched's white half).
- Decision: a pixel any crown of a `group` adds is kept in all of them. Recipes don't change.
- Decision: the reference gives a marker `without` render for what the group can't recover (a
  hole every colour shares, or a one-colour group), and the skill says how to keep a gold title
  bar out of a crown, which Colorshifted needed.
- Verification: unit tests cover a crown that matches its sheet, and groups staying apart.
  Etched, Double Feature and Crimson Fang, rebuilt with `psd assets` from recipes that cut
  against the plain sheet, had no wrong pixels in any two-colour pair.

**A frame's own `rightHalf` (contract 1.29):**

- Evidence: Card Anvil split two-colour crowns, nyx inserts and nickname banners with its own
  fade whatever a frame shipped, so a frame with its own mask did not match its crown. Sketch
  prints a paint splatter that runs through both.
- Decision: the app now splits those with the layout's `rightHalf` too. The skill still says to
  ship none by default; the reference names the exception, a join that is not a plain fade.
- Verification: Sketch rendered in Card Anvil with a splatter mask against its MH2 printing.

**Remaining:** none recorded. A fresh-consumer run of the skill has not been done.

## Coverage and batch history

- Added `psd-import` together with the `frame-kit psd` command, migrated from a consumer
  repository's `tools/psd-import`. Authored against frame-kit 0.7.0 and released in the next
  version.
- Extended `psd-import` for templates that colour shapes in code (Proxyshop vector templates),
  against frame-kit 0.8.0 plus render fills and masks; for the next minor release.
- Pointed `psd-import` at the layout's `sectionColors` for a template's per-section colours,
  against frame-kit 0.9.0 plus `sectionColors`; for the next minor release.
- Described the shared crown shape, the marker render and gold title bars in `psd-import`,
  against frame-kit 0.14.1 plus the shared shape; for the next release.
- Described when a frame ships its own `rightHalf` in `psd-import`, against frame-kit 0.15.0 plus
  contract 1.29; for the next release.

## redraw-from-print

**Task:** make a frame's art, or one texture of it, from scans of printed cards when no good
template exists.

**Evidence:**

- The planes in `frame-m15` and `frame-oversized`: both looks drawn from 86 and 40 averaged scans.
- The legendary crowns and Nyx inserts in `frame-m15` and `frame-borderless` (#105), whose texture
  scores, bevel settings and star counts the skill quotes.
- `PrintSizeSchema` and the masks' names in `src/schema/frame.ts`.

**Decisions:**

- A skill of its own rather than part of psd-import: the starting point (scans, no PSD), the tools
  and the ways it goes wrong are all different. Each skill's description names the other's task.
- It ships scripts, which psd-import doesn't need: averaging, tracing and scoring were written again
  and again while making the planes and crowns, each time with the same mistakes to find. They are
  Python, since frame-kit has no image library and these need OpenCV, and `frame-kit` doesn't run them.
- Texture cleaning, bevels and drawing are described, not scripted. They differ for every frame.
- `scripts/selftest.py` is the task check. It makes cards whose frame is known, then asserts the
  shifts, the outline and the score of a right and a wrong texture. It has no place in CI, which has
  no Python.

**Verification:** the self-test passes. On the real planes, `stack_scans.py` lined up all 86 scans and
agrees with the average they were drawn from to 0.06 px, `outline.py` traced the title bar within
0.15 px of the shipped one, and `compare.py` scored the shipped stone 0.84 and 0.83 where print
scores 0.92 and 0.97 against itself. Not yet tried by an agent that hasn't seen the work.

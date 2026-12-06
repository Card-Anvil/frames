# @cardanvil/frames-workspace skill spec

Skills for people authoring frames with `@cardanvil/frame-kit`. They ship in the frame-kit
package (`packages/frame-kit/skills/`). Consumer repositories, such as ones made from
Card-Anvil/frame-template, install them with TanStack Intent.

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

**Remaining:** none recorded.

## Coverage and batch history

- Added `psd-import` together with the `frame-kit psd` command, migrated from a consumer
  repository's `tools/psd-import`. Authored against frame-kit 0.7.0 and released in the next
  version.

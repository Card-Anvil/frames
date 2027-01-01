# AGENTS.md

Guide for coding agents working in this repo. Read [README.md](README.md) first — it is the
authoring reference and this file does not repeat it.

## What this is

Frame templates for [Card Anvil](https://github.com/Card-Anvil), `@cardanvil/frame-kit`, the
contract they are authored against, and Frame Studio, the desktop app for making frames. A pnpm
workspace: one package per frame, plus the kit, plus the app in `apps/frame-studio`. Card Anvil
consumes this repo as a git submodule and compiles the frames and the kit from source.

| Task         | Command                |
| ------------ | ---------------------- |
| Install      | `pnpm install`         |
| Typecheck    | `pnpm typecheck`       |
| Test         | `pnpm test`            |
| Lint         | `pnpm lint`            |
| Format       | `pnpm format`          |
| Build kit    | `pnpm build`           |
| Check frames | `pnpm frames:validate` |
| Pack frames  | `pnpm frames:build`    |
| Watch frames | `pnpm frames:watch`    |
| Frame Studio | `pnpm tauri-dev`       |
| App tests    | `pnpm test:apps`       |
| Storybooks   | `pnpm storybook`       |
| TS bindings  | `pnpm bindings`        |

Node 24+, pnpm (both pinned).

## Where to look

| Question                                                 | File                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| How do I author a frame?                                 | [`README.md`](README.md)                                                      |
| What does a field in the schema mean?                    | `packages/frame-kit/src/schema/frame.ts` — commented, and the source of truth |
| What does the contract package expose?                   | [`packages/frame-kit/README.md`](packages/frame-kit/README.md)                |
| How does a frame reach a user? What can a browser fetch? | [`docs/distribution.md`](docs/distribution.md)                                |
| What happens once a bundle reaches the app?              | Card Anvil's `docs/third-party-frames.md`                                     |
| How is a frame built from a Photoshop / Proxyshop PSD?   | `packages/frame-kit/skills/psd-import/SKILL.md`; code in `src/cli/psd/`       |
| How is a frame, or a texture, redrawn from print?        | `packages/frame-kit/skills/redraw-from-print/SKILL.md`                        |

## Card dimensions — be exact

**A Magic card face is 63 × 88 mm.**

Never write **2.5 × 3.5 inches**. That is the poker-card size and it is wrong: 0.5 mm too wide and
0.9 mm too tall, about 24 × 43 pixels at 1200 DPI. It has appeared in this codebase before and is
the kind of error that silently propagates into layout maths and documentation.

- Prefer **millimetres**. In inches the card is **2.48 × 3.46 in** — never round to 2.5 × 3.5.
- The **3264 × 4440 canvas is not the card face.** It is the full printed sheet _including bleed_:
  2.72 × 3.7 in (69.09 × 93.98 mm) at 1200 DPI, with roughly 3 mm of bleed per edge. Box
  coordinates are relative to that sheet, so `y: 0` is in the bleed, not the top of the card.
- Card Anvil holds the constants in `src/utils/print.ts` (`CARD_WIDTH_MM`, `CARD_HEIGHT_MM`,
  `PRINT_WIDTH_IN`, `PRINT_HEIGHT_IN`). Reference them rather than restating numbers, and when
  a number must be written in prose, state which of the two rectangles it describes.

## Conventions

- **Frames are data, not code.** A package exports one `Frame` object. Nothing in a frame runs at
  render time — that is what makes frames distributable.
- **A barrel is an asset set.** `export { default as w } from "./w.png"` plus
  `import * as base from "./base"`. A barrel must export _only_ keys the target field accepts:
  passing one wholesale type-checks even with extra exports, because excess property checks do not
  apply to namespace objects. See `frame-borderless/src/transform/icons/dfcIconSets.ts`.
- **Validate, do not just type.** `pnpm test` parses every frame against `FrameSchema`. Typing a
  config as `Frame` is weaker than the schema a loading app enforces.
- **frame-kit stays asset-free and bundler-free.** It is published to npm and must work under plain
  Node, which is why the Scryfall layout list is inlined rather than imported.
- **Relative imports:** extensionless inside frame packages (consumed as source); explicit `.js`
  inside `frame-kit` (compiled by `tsc` for publishing).
- Frame packages are **not** built. Vite must own the asset pipeline — asset URLs depend on the
  consuming app's base path and inline threshold, and emitted filenames are content hashes.

## Frame Studio

The desktop app for making and managing a frames repository, scaffolded from
[stacks](https://github.com/alex-taxiera/stacks)' `tauri` stack (with its `updater`, `titlebar`,
`zustand` and `screenshots` add-ons) and moved in. This repo is not a stacks repo, so
`stacks update` does not reach it; keep it in step with stacks by hand.

- `apps/frame-studio` (`@cardanvil/frame-studio`) — the Tauri 2 app. The window is Vite, React and
  Chakra (`src/`); its commands are Rust (`src-tauri/src/lib.rs`), over `crates/studio-core`.
  `pnpm tauri-dev` opens it (Vite on 3000).
- `packages/studio-ui` (`@cardanvil/studio-ui`) — the Chakra UI v3 snippets, theme, provider and
  shared Storybook preview. Source only: import `@cardanvil/studio-ui/<snippet>`,
  `@cardanvil/studio-ui/theme`. Never published.
- `crates/studio-core` (`frame-studio-core`) — the Rust logic the app's commands call, tested on its
  own. The root `Cargo.toml` is the workspace: `crates/*` and `apps/*/src-tauri`.
- `apps/frame-studio/sidecar` — the Node process the app starts beside its window
  (`src-tauri/src/sidecar.rs`). It hosts what needs Node: frame-kit's `./studio` (the loaded frames
  and the edit engine) and the preview build Card Anvil links. The window reaches it over HTTP on
  127.0.0.1 with a token, through `src/sidecar.ts` only, which Storybook mocks. `pnpm sidecar:build`
  bundles it to `sidecar/dist/main.js`; `tauri dev` runs that first, with the `node` on your PATH.
  Types both sides share are in `src/sidecarProtocol.ts`. **An installed app carries its own Node**:
  `pnpm sidecar:stage` (run by the release config, `tauri.release.conf.json`) puts the bundle, the
  Node running the script, its corepack, and Vite and TypeScript for the target in
  `src-tauri/resources/sidecar` (ignored). Users install neither Node nor pnpm: a repository with
  no `node_modules` is installed by the sidecar through corepack (`sidecar/dependencies.ts`).
- `apps/frame-studio/src/editor` — the studio itself: canvas, boxes, masks, knobs and settings.

Rules for the app:

- **The front end calls Rust only through `src/api.ts`**, which Storybook mocks
  (`.storybook/preview.tsx`), as it does every `@tauri-apps/*` module the app uses. What the
  window may do is in `src-tauri/capabilities/`: grant a command or plugin there, narrowly,
  before using it. The content security policy is in `tauri.conf.json`.
- **Rust:** `cargo fmt`, and `cargo clippy --workspace --all-targets -- -D warnings` clean. Work
  goes in `crates/studio-core`; a Tauri command only converts between it and the front end. A type
  the front end sees derives `TS` with `#[ts(export)]`; `pnpm bindings` writes it to
  `apps/frame-studio/src/bindings` (never edit those by hand), and CI fails when it's out of date.
- **The title bar is the app's own.** On Windows and Linux the native one is off
  (`open_main_window` in `src-tauri/src/lib.rs`) and `AppHeader` draws it, with
  `WindowControls`; on macOS the native traffic lights sit over the header. `src/appWindow.ts`
  says which, and Storybook mocks it as Windows. **Dialogs and drawers open below the header and
  leave it usable:** import them from `#/components/ui/dialog` and `#/components/ui/drawer`,
  never the UI package's (oxlint enforces it).
- **Git and GitHub are set up on the first run** (`src/components/setup`). Git is the one tool the
  app doesn't carry. GitHub sign-in is the device flow (`src-tauri/src/github.rs`), with the token
  in the system keychain; it never reaches the window. **Frame Studio is a GitHub App, not an
  OAuth app**, so it reaches only the repositories a user picks when they install it, and only
  with the app's permissions (contents, workflows, actions and pull requests, all read and write).
  Never ask for more: no Administration, so the app can't make or delete a repository. A user makes
  one on github.com from a filled-in link (`github_new_repo_url`) and gives Frame Studio access to
  it; `github_repo_access` says whether the open repository was given, and `RepoAccessNotice`
  offers the install page when it wasn't. **A trip to the browser ends with the window coming
  back by itself:** signing in is one press (the code is copied and GitHub opened together), and
  whatever sends the user to GitHub to give it a repository — the setup's Choose repositories,
  `RepoAccessNotice`, the clone dialog, Publish — then asks GitHub every few seconds
  (`useCheckWhile`) and on focus until it sees the change, then calls `returnFromBrowser`, which
  brings the window to the front (`bring_to_front`, in `src-tauri/src/front.rs`). Its tokens expire after eight hours and are renewed with
  the refresh token (`saved_token`, one renewal at a time, since a refresh token works once). A
  build needs the app's client id and its github.com/apps name, from the
  `FRAME_STUDIO_GITHUB_CLIENT_ID` and `FRAME_STUDIO_GITHUB_APP_SLUG` variables; a build without
  the id says it can't sign in.
- **Frame Studio makes frames repositories; frame-template is retired.** The template it writes is
  `apps/frame-studio/sidecar/scaffold/template` (`.tmpl` files, so no tool here reads them as this
  repo's own), with an example frame that uses every layout and option frame-kit offers
  (`sidecar/scaffold/example`): its source is `example/source`, and its art is drawn when it's
  written, by `example/art.ts` on a canvas of the sidecar's own (`canvas.ts`, `raster.ts`,
  `encodePng.ts`), so no art is checked in; Montserrat, which it ships and labels with, is the one
  binary. `example/example.test.ts` fails on an option frame-kit adds that the example leaves out:
  show it working there, or exempt it in `coverage.ts` with the reason. The new-frame form
  (`sidecar/scaffold/newFrame.ts`) writes the example cut to the layouts and variants picked
  (`example/prune.ts`, which drops what no longer reaches the frame, art included); a layout the
  example gains needs a line in `example/catalog.ts`. A repository on an older frame-kit than the
  template's is asked to update it first.
  **A change to the template that an existing repository needs is a migration**: raise `SCAFFOLD_VERSION`
  and add a step to `MIGRATIONS` (`sidecar/scaffold/migrations.ts`); a repository records its
  version in `package.json`'s `frameStudio.scaffold`, and the window offers what it is missing.
  A step rewrites `package.json`, and may write files of its own (`files`) and install the
  dependencies again (`reinstall`), after which what it wrote is formatted. Template files are
  stored as the repository's formatter, oxfmt, writes them, so a new repository passes
  `format:ci`. Repositories lint with oxlint, type-aware, and format with oxfmt since scaffold 2
  (`sidecar/scaffold/oxc.ts`).
- **Publishing and cloning are Rust's** (`src-tauri/src/publish.rs`), since they need the token:
  GitHub's API is called with it, and Git is handed it in `GIT_CONFIG_*` variables, never on its
  command line. Git runs with the sidecar's `node` and `pnpm` shims first on the path
  (`sidecar/shims.ts`), because a repository's pre-commit hook runs pnpm and users have neither.
  A first commit from someone with no Git identity uses their GitHub name and private noreply
  address.
- **Shared state lives in a Zustand store** in `src/stores/` (`recentRepos.ts` is the pattern):
  select the slice a component needs, never the whole store.
- **Imports inside the app use `#/`** (`#/components/AppHeader`).
- **It updates itself** — checking at start-up, every half hour and from the start screen's button,
  one check at a time, never in development (`src/stores/updates.ts`) — from the
  `frame-studio-updater` release, which
  `.github/workflows/updater-frame-studio.yml` points at a release when its draft is published.
  Release builds sign updates with the `FRAME_STUDIO_UPDATER_KEY` and
  `FRAME_STUDIO_UPDATER_KEY_PASSWORD` secrets; `pnpm --filter frame-studio updater:keys --secrets`
  sets them from the key in `~/.tauri`, which must never be lost or committed.
- **Updates and the key that signs them.** A copy takes an update only if it is signed with the key
  it trusts (`plugins.updater.pubkey`), and asks one address (`endpoints`); both are built into it.
  The key was changed after **0.7.0**, so the updater's release carries two files
  (`apps/frame-studio/scripts/update-files.ts`):
  - `update.json`, which 0.7.0 and every copy since asks for: the newest release, signed with the
    key they trust.
  - `latest.json`, which every copy before 0.7.0 asks for: 0.7.0, and never anything else. They
    take it, and it finds the newest by itself. Nobody installs by hand; a copy that skipped 0.7.0
    updates twice.

  0.7.0 is signed with the old key and trusts the new one, which is what lets it stand between
  them. Once it is published, **never build 0.7.0 again, never set it back to a draft and never
  replace its files**: `latest.json` points at them, a draft's files can't be downloaded, and a
  build now would be signed with a key older copies don't trust. The workflow stops at a release
  signed with a key its copies don't trust, at one with an installer missing, at a 0.7.0 from
  before it trusted the new key, and at a later release published before 0.7.0 is what older
  copies are offered. It leaves `update.json` be when that already offers a newer release. To
  change the key again, do the same with one more stop: a new file name in `endpoints`, a release
  signed with the old key that trusts the new one, then the secrets, and teach the script the new
  stop.

  Publishing a draft runs the updater's workflow **as it is at the commit the draft was made
  from**, not as it is on trunk. A draft from before a change to that workflow, or to what the app
  trusts and asks for, is deleted and built again, never built into: a build that stops early
  leaves the older build's installers in its `latest.json`. Build it with a new run from trunk.
  Running an old run again builds the old commit, and no check on the files can tell.

- **It releases with frame-kit, from one workflow** (see [Releasing](#releasing)): the Release
  workflow's pull request sets the version in `apps/frame-studio/src-tauri/tauri.conf.json`, and
  merging it starts `.github/workflows/release-frame-studio.yml`, which builds the installers into
  a draft release. Publishing the draft, once its installers are checked, ships it. macOS builds
  once per processor, since the Node it carries is made for one. Load the
  `release-frame-studio` skill to cut one. Its releases, like frame-kit's, must not take
  `releases/latest`.
- **Everything is written to the frame's source by frame-kit's studio**, never by the window.
  The canvas edits literals (`/api/edit`), and gives one box set its own value where others read
  the same one (`/api/fork`, `edit/fork.ts`); the Frame drawer (`src/editor/frame`) adds and takes
  out fields (`/api/change`), places art and fonts (`/api/assets/put`, `/api/fonts/add`) and
  edits `frame.meta.json` (`/api/meta`). Its forms are drawn from the frame's JSON Schema
  (`/api/schema`, read by `src/editor/lib/schema.ts`), so a field frame-kit adds appears with no
  change here. A file dropped on the window reaches the target under the cursor through
  `src/hooks/fileDrop.ts`: give a drop target `useFileDropTarget`, not a DOM `drop` handler,
  since Tauri takes the drop before the page sees it. Building art from a PSD runs the
  repository's own `frame-kit psd` (`sidecar/psd.ts`).
- **The Frames drawer is the repository's dashboard** (`src/components/FramesDrawer.tsx`): every
  frame from the studio's list, with its layouts and its newest load's error and warning counts,
  read again on each frame event. It is the one place to choose the frame the editor shows: the
  editor has no frame picker of its own, and names the open frame on its Frame drawer's button.
  The open frame is a store (`src/stores/openFrame.ts`), so the drawer can open one.
- **Changes and releases are Rust's too** (`src-tauri/src/changes.rs`, `src-tauri/src/release.rs`;
  their parsing and types in `crates/studio-core`). The Changes drawer stages, commits, pulls and
  pushes. A pull rebases this copy's commits onto GitHub's, so a branch with commits on both sides
  can pull then push and a user never lands in a merge; it refuses, changing nothing, when an
  uncommitted change touches a file GitHub's commits change (`pull_blockers`) or the rebase
  conflicts, which it aborts. A pull never pushes, but the rebase drops commits whose changes
  GitHub already has, so it reports what is left to push and what it dropped (`Pulled`), and
  the toast says so. Otherwise a pull that leaves nothing to push looks as if it pushed. Its
  commit message is drafted
  from the frames a commit touches. It discards what isn't staged, once the user confirms: a
  changed file goes back to what's staged, a new one is deleted (`git_discard`). It also switches and starts branches (`BranchPicker`): a
  switch opens the repository again (`sidecar.openRepo`), or reinstalls first when the branches'
  dependencies differ, and `useRepo`'s `generation` restarts the editor on the reopened studio.
  The Release dialog runs the repository's `release.yml` with a bump `src/lib/bump.ts` suggests
  from the latest release's `frame-index.json`: a frame or layout gone is major, a new one minor,
  anything else a patch. Once a release carries its index, it opens the gallery's "List my
  frames" form, filled in.
- **Updates are the Updates drawer's** (`src/components/updates`). The sidecar
  (`sidecar/updates.ts`) asks npm for frame-kit's newest version, compares the workflows' action
  pins with the app's template, and reads the scaffold's migrations; Rust lists Dependabot's pull
  requests. Update everything runs them all on a branch named for what it updates, numbered past
  any taken here or on GitHub (`updateBranch`), checks every frame, draws each layout
  before and after (`src/editor/lib/renderLayout.ts`), and is then kept as a pull request or
  undone. Which frame-kits the app edits is `kit.ts`'s, below.
- **The studio runs each repository's own frame-kit** (`sidecar/kit.ts`), so a repository is
  loaded, edited, previewed and drawn by the frame-kit its frames are written for, and a frame-kit
  release reaches Frame Studio without a Frame Studio release. frame-kit declares a studio API in
  its `package.json`, `frameStudio.api` (`major.minor`); the app runs a repository's frame-kit
  when it shares the app's major from `APP_API.minor` on. The sidecar loads its `./studio` and
  `./packaging` through Vite, and builds its `./layout` and main entry into one module the window
  loads (`/api/kit/window.js`). **The window never imports frame-kit's values**: it calls them
  through `kitLayout` and `frameKit` in `src/editor/kit.ts`, which hold the repository's once
  `useRepoKit` has loaded it, and the app's otherwise; type imports are fine. Anything an older
  frame-kit lacks is drawn with the app's. A frame-kit from before `frameStudio.api`, or one the
  app can't work with, runs on the app's own frame-kit, as every repository once did, within
  `SUPPORTED_FRAME_KIT`; the Updates drawer says which side to update. Raise `APP_API.minor` when
  the app starts using something frame-kit added.
- **`docs/screenshots/frame-studio` follows the UI.** `pnpm --filter frame-studio screenshots`
  photographs every story tagged `screenshot`, in light and dark; the `screenshots-frame-studio`
  skill says when and how.

### UI

- **Chakra v3 only.** v2 patterns do not apply — no `extendTheme`, no `useColorModeValue`, no
  `sx`, no `colorScheme`. The `chakra-ui-builder` and `chakra-ui-refactor` skills and the
  `chakra-ui` MCP server are the sources of truth.
- **Reach for a snippet before a compound component.** `packages/studio-ui/src/components/ui`
  holds Chakra's snippets, so a component writes `<Switch checked>Label</Switch>`, not the five
  parts behind it. oxlint enforces it outside `packages/studio-ui/src` and `.storybook`. Check
  what's there with the `storybook-ui` MCP's `docs-list`. Add a missing one with
  `pnpm --filter @cardanvil/studio-ui exec chakra snippet add <name> --tsx --outdir src/components/ui`,
  convert it to React 19 style (`ref` as a prop, no `forwardRef`, no `"use client"`), and give it
  a story. Inside a drawer or dialog, give a `SelectContent` `portalled={false}`.
- **Semantic tokens, never hex.** `bg`, `bg.panel`, `fg`, `fg.muted`, `border`, `accent.fg`…
  Theme tokens and recipes live in `packages/studio-ui/src/theme.ts`; run
  `pnpm --filter @cardanvil/studio-ui typegen` after changing it. Two things genuinely cannot use
  tokens, and are commented where they appear: Konva paints to a canvas and cannot read the CSS
  variables tokens compile to, and the WUBRG swatches are Magic's colours, not the theme's.
- **Tell the user through a toast** from `@cardanvil/studio-ui/notify`: `showError(title, error)`
  for anything that failed, `showSuccess`, `showInfo`, `showWarning`, and `showLoading`.
- **A select, segmented control or tab list over a string union** narrows its value with
  `findOption` (`@cardanvil/studio-ui/options`), not a cast.

### Storybook

Stories sit next to their component and every one runs as a test under `pnpm test:apps`, in
headless Chromium. `packages/studio-ui` has its Storybook on 6008, the app on 6009; the app's
composes the library's.

- Use the `storybook-ui` / `storybook-frame-studio` MCP tools before answering questions about or
  changing UI components. Never guess props: `docs-list`, then `docs-show`.
- Call `get-storybook-story-instructions` before creating or updating stories, and `test-run` to
  verify.
- Cover each state a component can reach (empty, loading, error…), with a `play` function using
  role- or label-based queries. Overlays render in a portal: query them with `screen`, and
  `waitFor` them.
- Don't wrap stories in a provider or add a `<Toaster />`, a `title` or `tags: ["autodocs"]`.
- There is no Tauri in Storybook. Override a mocked `api` call in a story's `beforeEach`; if a
  component starts importing another `@tauri-apps/*` module, add it to the preview's `sb.mock`.

### Accessibility

The a11y addon runs axe on every story; violations are reported, not failed. Fix structural issues
yourself (labels, roles, `aria-label` on icon-only buttons, alt text, heading order). Ask before
changing anything visual, such as contrast, sizes or focus styles. Don't turn rules off to make a
report go away.

## Agent configuration

Configuration is written once and fanned out, so every agent sees the same
servers and skills.

**Canonical — edit these:**

| Path              | Purpose                               |
| ----------------- | ------------------------------------- |
| `AGENTS.md`       | This file.                            |
| `.mcp.json`       | MCP servers, in Claude Code's schema. |
| `.agents/skills/` | Vendored agent skills.                |

**Generated by `pnpm sync:agents` — do not edit:** `.cursor/mcp.json`,
`.vscode/mcp.json`, `.codex/config.toml`, and `.claude/skills/` (gitignored,
because Claude Code only reads that path).

After editing `.mcp.json` or `.agents/skills/`, run `pnpm sync:agents` and
commit the result. `pnpm sync:agents:check` fails if they have drifted.

| Server                   | Use it for                               |
| ------------------------ | ---------------------------------------- |
| `chakra-ui`              | Chakra v3 component APIs, props, theming |
| `konva-documentation`    | Konva canvas APIs, used by the studio    |
| `storybook-ui`           | `packages/studio-ui`'s Storybook (6008)  |
| `storybook-frame-studio` | The app's Storybook (6009)               |

### Skills frame-kit ships

`packages/frame-kit/skills/` holds skills for **frame authors**, published in the npm package and
installed into their repositories by [TanStack Intent](https://tanstack.com/intent)
(`npx @tanstack/intent install`). They are not synced into this repository's `.claude/skills`:
`.agents/skills/` is for agents working _on_ this repository, `packages/frame-kit/skills/` for
agents working _with_ frame-kit. Intent's planning records live in `_artifacts/`, and
`check-skills.yml` validates them on every pull request.

<!-- intent-maintainer:start -->

### Maintaining the skills

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before substantial library source, documentation, examples, tests, or skill work, run `pnpm exec intent maintainer meta generate-skill` and follow the packaged maintainer procedure.
Use the current request and repository evidence. For initial skills, propose a useful batch and reuse any scope already agreed with the maintainer.
Before handing off a skill batch or library change, run `pnpm exec intent maintainer review --json`. Follow the maintainer procedure to update affected guidance, run task checks, and record completed review outcomes. Report an evidence-backed no-op or missing evidence explicitly.
Create and incrementally maintain domain_map.yaml, skill_spec.md, and skill_tree.yaml in the established artifact location for every skill batch. Preserve prior tasks, maintainer decisions, and remaining work.
Keep maintainer decisions and changes in the repository; do not require the user to repeat the procedure in later sessions.
Use intent maintainer setup to initialize missing records, maintainer add to register skills, maintainer status to identify work, and maintainer sync to update generated metadata. Finish with intent maintainer check.
<!-- intent-maintainer:end -->

## Testing a frame change

Visual regression snapshots live in Card Anvil, not here, so this repo's CI cannot tell you whether
a change shifted pixels. A frame change is two pull requests: merge here, then in Card Anvil run
`git submodule update --remote frames`, `npm run test:e2e`, and commit snapshot updates separately.

## The watch loop

`build --watch` exists so a frame author can point Card Anvil at a folder and see a save land in
the preview. Two things in it are load-bearing and easy to break:

- **The Vite server is reused across rebuilds, and its SSR module cache must be invalidated every
  pass** (`invalidateFrameModules`). Without that a rebuild re-serves the module Vite loaded first,
  so an edited layout number rebuilds byte-identically and the watch silently does nothing. Starting
  a fresh server per rebuild is correct but costs a second or two per save, which is the whole
  point of the loop.
- **Bundles and the index are written atomically** (temp file plus rename). The consumer is
  watching the same directory, so a plain write hands it a truncated zip.

Rebuilds are debounced, and one already in flight finishes before the next starts — two builds
writing one bundle race. Anything the build itself produces is ignored, so a rebuild cannot
retrigger itself.

## Releasing

frame-kit and Frame Studio release from one workflow, together or apart.

**A release that breaks a frame ships a codemod**: add it to `CODEMODS` in
`packages/frame-kit/src/cli/migrate.ts`, with a test, so `frame-kit migrate` and Frame Studio's
Update everything rewrite the frames instead of leaving their authors a changelog.

Two steps, because `trunk` is protected and locked and a release does not get to talk its way
around that.

1. **Actions → Release → Run workflow** (`release-kit-and-studio.yml`). Pick frame-kit's bump
   (`none`, `patch`, `minor` or `major`) and Frame Studio's (the same, or `auto`), then Run.
   It works out the versions, checks the frames still pack, and opens one pull request with the
   bumps. A frame-kit bump stamps the skills in `packages/frame-kit/skills/` with the new version
   (`metadata.library_version`) in the same commit and records that in
   `.intent/review-state.json`, so Intent does not report them as stale.
2. **Merge that pull request.** The push to `trunk` starts what each bump needs:
   - frame-kit's version in `packages/frame-kit/package.json` starts _Publish frame-kit_, which
     tags `frame-kit-v<version>`, cuts the GitHub release, and publishes to npm with trusted
     publishing — there is no NPM_TOKEN in this repository and there should never be one.
   - Frame Studio's version in `tauri.conf.json` starts _Release frame-studio_, which builds its
     installers into the draft `frame-studio@v<version>`. **Publish the draft** once they're
     checked: that's what reaches installed copies, through `frame-studio-updater`.

**Frame Studio's `auto`** releases it as a patch when frame-kit's studio API major
(`frameStudio.api`) has moved past the one the last published Frame Studio was built with: installed
copies run a repository's own frame-kit only within their major, so without it they couldn't run
repositories that upgrade. Any other frame-kit release, breaking for frames or not, needs no Frame
Studio release. Choosing `none` beside a moved major is allowed, with a warning.

**Raise `frameStudio.api`** in `packages/frame-kit/package.json` in the pull request that changes
what Frame Studio uses from frame-kit: the studio's routes and what they send or take,
`./studio`, `./packaging`, `./layout` and the main entry's exports the window calls, and the shape
of the frame source Frame Studio writes (its new-frame templates). Adding to them raises the minor;
changing or removing anything raises the major, which needs a Frame Studio release beside it.

The version comes from the one in `packages/frame-kit/package.json`, not from tags: 0.2.0 was
published before this repository tagged anything, so tags are not a complete history of the
registry.

Publishing keys off the version changing rather than the pull request merging, so a version npm
already has is a no-op — that file changes for plenty of reasons that are not a release. Every step
is skipped if it has already happened, so a run that fails at the npm step can be re-run from the
Actions tab without cutting another version.

Opening the pull request uses a **GitHub App**, not a personal token. A pull request opened with
the default `GITHUB_TOKEN` does not start other workflows, so `ci` would never run on it and a
protected branch would never let it merge — that is the only reason a separate identity is needed
at all. Publishing needs no app: the default token tags and releases.

The app is configured by two values on this repository:

| Name                      | Kind     | What it is                                     |
| ------------------------- | -------- | ---------------------------------------------- |
| `RELEASE_APP_CLIENT_ID`   | variable | The app's client id, which is not secret       |
| `RELEASE_APP_PRIVATE_KEY` | secret   | The whole `.pem`, `BEGIN`/`END` lines included |

**Nothing about it expires**, which is the point: a personal token has a lifetime, belongs to a
person, and needs the organisation to approve its access to organisation repositories — a
resource-owner setting and an approval queue that are easy to get wrong and give an unhelpful
`Permission ... denied` when you do. Installing an app _is_ the grant.

The app needs **Contents: write** and **Pull requests: write**, and to be installed on this
repository. Both are load-bearing and they fail differently: without contents the push is refused,
and without pull requests the branch lands but `gh pr create` says `Resource not accessible`. The token minted per run lives about an hour, reaches only this repository, and is
narrowed again by `permission-` inputs in the workflow so it states what it uses. If the release
fails at the push, the app is almost certainly not installed here.

Re-running a failed release is fine. The branch is recreated rather than appended to, so a run that
died after pushing does not wedge every run after it — but a version with an **open** release pull
request is refused, because rewriting one somebody may be reading is worse than stopping.

The release is created with `--latest=false` on purpose: `releases/latest` in this repository is
reserved for frame bundles, which is the URL a marketplace reads. A package release must not take
that slot.

⚠ **Pack with pnpm, publish with npm.** `publishConfig.exports` is a pnpm feature: the package
resolves to TypeScript source in the workspace, and pnpm rewrites those entries to `dist` when it
packs. npm does not implement that rewrite, so `npm pack` here would produce a package whose entry
points aim at source files `files` does not ship. Publishing the _tarball_ with npm is what gets
OIDC, which pnpm does not implement. The workflow asserts the packed version matches the release
and that no export still points into `src` before it publishes.

`publishConfig` deliberately does **not** set `provenance`. Provenance needs a CI provider to
attest the build, so setting it fails a local publish outright with `provider: null` — and it is
unnecessary anyway, because trusted publishing generates attestations on its own.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), matching Card Anvil:
`<type>(<scope>): <description>`, imperative, lower case, no trailing period. Scopes follow the
package or area touched — `frame-kit`, `m15`, `borderless`, `extended`, `manifest`, `cli`,
`packaging`, `cicd`, `studio`, `studio-ui`.

The default branch is **`trunk`**.

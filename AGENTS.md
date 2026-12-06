# AGENTS.md

Guide for coding agents working in this repo. Read [README.md](README.md) first — it is the
authoring reference and this file does not repeat it.

## What this is

Frame templates for [Card Anvil](https://github.com/Card-Anvil), and `@cardanvil/frame-kit`, the
contract they are authored against. A pnpm workspace: one package per frame, plus the kit. Card
Anvil consumes this repo as a git submodule and compiles it from source.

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

## The studio's UI

`packages/frame-studio` is a React + Chakra UI v3 app, built into
`frame-kit/dist/studio` and served by `frame-kit studio`. It is the only UI in
this repo, and the conventions are the app's:

- **Chakra v3 only.** v2 patterns do not apply — no `extendTheme`, no
  `useColorModeValue`, no `sx`, no `colorScheme`. The `chakra-ui-builder` and
  `chakra-ui-refactor` skills and the `chakra-ui` MCP server are the sources of
  truth.
- **Semantic tokens, never hex.** `bg`, `bg.panel`, `bg.muted`, `fg`,
  `fg.muted`, `border`, `fg.error`. A raw hex bypasses the theme and breaks one
  of the two colour modes — both of which the studio ships.
- **Components come from the CLI.** `npx @chakra-ui/cli snippet add <name>`
  writes into `src/components/ui/`. Those files are generated: do not hand-edit
  them, and do not hold them to this repo's lint style — `eslint.config.js`
  exempts them for exactly that reason. The CLI installs their dependencies
  into a nested `node_modules` under `src/`; move those to the package's own
  `devDependencies` and delete the nested copy, because a `package.json` inside
  `src` decides CJS/ESM for that subtree under `nodenext`.

Two things genuinely cannot use tokens, and both are commented where they
appear: Konva paints to a canvas and cannot read the CSS variables tokens
compile to, and the WUBRG swatches are Magic's colours rather than the theme's.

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

| Server                | Use it for                               |
| --------------------- | ---------------------------------------- |
| `chakra-ui`           | Chakra v3 component APIs, props, theming |
| `konva-documentation` | Konva canvas APIs, used by the studio    |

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

## Releasing frame-kit

Two steps, because `trunk` is protected and locked and a release does not get to talk its way
around that.

1. **Actions → Release frame-kit → Run workflow → pick `patch`, `minor` or `major` → Run.**
   It works out the next version, checks the frames still pack, and opens a pull request with the
   bump. The same commit stamps the skills in `packages/frame-kit/skills/` with the new version
   (`metadata.library_version`) and records that in `.intent/review-state.json`, so Intent does
   not report them as stale.
2. **Merge that pull request.** The push to `trunk` starts _Publish frame-kit_, which tags
   `frame-kit-v<version>`, cuts the GitHub release, and publishes to npm with trusted publishing —
   there is no NPM_TOKEN in this repository and there should never be one.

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
`packaging`, `cicd`.

The default branch is **`trunk`**.

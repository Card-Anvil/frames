---
name: release-frame-studio
description: Cut a release of Frame Studio (apps/frame-studio) - the Release workflow's version bump PR (alone or with frame-kit), the release notes, the draft GitHub release the release-frame-studio workflow builds once that PR merges, checking its installers, and publishing it. Use whenever the user wants to release, ship, publish, tag or cut a new version of Frame Studio, bump its version, write its release notes, or finish or fix a release of it that is still a draft or whose build failed, even if they do not say "release".
---

# Releasing Frame Studio

A release is a GitHub release named **Frame Studio v<version>**, tagged `frame-studio@v<version>`,
holding the Windows, macOS and Linux installers. The **Release** workflow
(`.github/workflows/release-kit-and-studio.yml`) opens a pull request that sets the version in
`apps/frame-studio/src-tauri/tauri.conf.json`, alone or beside a frame-kit release. Merging it makes
`.github/workflows/release-frame-studio.yml` build all three platforms and attach them to a draft.
Publishing the draft is what ships it, and makes its tag.

Hold on to these throughout:

- **Publishing is the release.** Show the user the version and notes and get a yes before running
  the Release workflow, and ask again before publishing. Until the draft is published, nothing
  reaches anyone: a PR can be closed, and a draft deleted.
- **Publishing is also the update.** Publishing makes
  `.github/workflows/updater-frame-studio.yml` put the release's `latest.json` on the
  `frame-studio-updater` release as `update.json`, and every installed copy offers the update the
  next time it starts. (`latest.json` there is what copies from before 0.7.0 ask for, and stays
  0.7.0: see "Updates and the key that signs them" in AGENTS.md.)
  Setting the release back to a draft doesn't undo that: see step 8.
- **The version is `tauri.conf.json`'s, and only the Release workflow changes it.** The build
  names the draft from it (`tagName: frame-studio@v__VERSION__`), and starts when a push to trunk
  changes it to a version with no release yet. Don't push `frame-studio@v*` tags by hand: publishing
  the draft makes the tag.
- **Only this app's tags.** Other apps in the repo release under their own `<name>@v*` tags; never
  touch them. Never create one of this app's releases by hand (`gh release create`): the workflow
  makes the draft.
- **No pre-releases.** The workflow publishes with `prerelease: false`, and Windows' MSI bundler
  rejects versions like `0.3.0-rc1`. If the user wants one, say so; it needs workflow changes first.

The remote is `origin` and the default branch is `trunk`. Commit messages and PR titles follow
Conventional Commits; the Release workflow writes its own: `chore(release): Frame Studio <version>`,
or `chore(release): frame-kit <x> and Frame Studio <version>`.

`gh`'s subcommands differ a lot between versions, so the steps below use `gh api` and
`--json`/`--jq`, which work with any version. `gh api` fills `{owner}/{repo}` in itself. A draft
has no tag yet as far as the API's `releases/tags/` is concerned, so find a release by listing:

```bash
gh api 'repos/{owner}/{repo}/releases?per_page=30' --jq '.[] | select(.tag_name=="frame-studio@v<version>") | {id, name, draft}'
```

and use its `id` as `<release-id>` below.

## 1. Is there something to release?

```bash
git fetch origin --tags
git describe --tags --abbrev=0 --match 'frame-studio@v*' origin/trunk   # the last release, if any
git log --oneline <last-tag>..origin/trunk -- apps/frame-studio crates packages/studio-ui
gh run list --workflow ci.yml --limit 20 --json headBranch,status,conclusion --jq '[.[] | select(.headBranch=="trunk")][0]'   # must be completed, success
```

- If nothing since the last tag touches the app (`apps/frame-studio`, `crates/`, `packages/studio-ui/`),
  say so: other apps, docs, CI and agent changes don't need a release. Ask whether one is really
  wanted.
- If CI on trunk's head is red or still running, stop until it's green.
- Check the release list for a leftover draft of this app. If one exists for the version you're
  about to cut, this is a resumed release: skip to the step it got to.

Work from `origin/trunk`, not from whatever is checked out. If the working tree has uncommitted
changes, don't stash or touch them: do the release in a worktree
(`git worktree add ../frame-studio-release origin/trunk`) and work there.

## 2. Version

Pick it with the user if they didn't give one: `MAJOR.MINOR.PATCH`, a minor bump for new features,
a patch bump for fixes only. The Release workflow raises `tauri.conf.json`'s version by the bump
picked, so the version follows from that; it refuses one that already has a release.

**Ask whether frame-kit goes out with it.** If `packages/frame-kit` changed since frame-kit's last
release (`git describe --tags --abbrev=0 --match 'frame-kit-v*' origin/trunk`), the user may want
both in one run. Frame Studio runs each repository's own frame-kit within its studio API major
(`frameStudio.api`), so a frame-kit release needs a Frame Studio release beside it only when that
major has moved since the last one; the workflow's `auto` adds one as a patch then.

## 3. Release notes

There is no changelog file. The notes go on the release in step 7; the Release workflow's `notes`
input can carry a line for the PR. Write
them for someone who uses the app, not for a developer: what they can now do, what was fixed. No
commit subjects, crate names, refactors, CI, Storybook or agent changes. Work out what changed from
`git log <last-tag>..origin/trunk -- apps/frame-studio crates packages/studio-ui` and the merged PRs'
bodies (`gh pr view <n> --json body`). Follow the last release's shape if there is one; otherwise:

```markdown
If you have <previous version> installed, the app offers this update when it starts.
To install it fresh, download the installer for your system below.

## New

### <A headline feature>

<What it is, in a sentence or two.>

- <How to use it, naming controls in **bold** as the app labels them.>

### Also new

- <Smaller additions.>

## Fixed

- <What was wrong, as the user saw it, and that it no longer is.>
```

Drop a section that would be empty. Write the notes to a scratch file and show them to the user.

## 4. Run the Release workflow

Once the user agrees to the version and notes:

```bash
gh workflow run release-kit-and-studio.yml --ref trunk -f frame_kit=<none|patch|minor|major> -f frame_studio=<patch|minor|major>
```

It checks the frames still pack and opens one PR, on a branch named `release/…` for the versions,
with the bumps. Find it and wait for CI:

```bash
gh pr list --state open --json number,title,url,headRefName --jq '.[] | select(.headRefName | startswith("release/"))'
gh pr checks <n> --watch
```

If the run failed before opening the PR, read its log (`gh run view <run-id> --log-failed`); it
says what to fix. A failure at the push or the PR is the release app (see AGENTS.md, **Releasing**).

Merging is the user's call: ask whether they want you to merge it or will do it themselves.

## 5. The build

Merging the PR starts `release-frame-studio.yml` on trunk. It takes a while (macOS builds once for
each processor), so watch it in the background:

```bash
gh run watch $(gh run list --workflow release-frame-studio.yml --limit 20 --json databaseId,headBranch,event --jq '[.[] | select(.headBranch=="trunk" and .event=="push")][0].databaseId') --exit-status
```

If its Plan job says the version already has a release, the merge didn't change the version:
check `jq -r .version apps/frame-studio/src-tauri/tauri.conf.json` on trunk.

The platforms build independently (`fail-fast: false`). If one fails:

- A flaky step: `gh api -X POST 'repos/{owner}/{repo}/actions/runs/<run-id>/rerun-failed-jobs'`.
- Signing errors mean the `FRAME_STUDIO_UPDATER_KEY` and `FRAME_STUDIO_UPDATER_KEY_PASSWORD`
  secrets are missing or wrong. `pnpm --filter frame-studio updater:keys --secrets` sets them from
  the key in `~/.tauri`, on the machine that has it. Only its owner can; tell the user.
- A real build failure: fix it on trunk through a PR, then build just that platform into the same
  draft with `gh workflow run release-frame-studio.yml --ref trunk -f platform=<windows|macos|linux>`.
  This works because the draft is found by `tauri.conf.json`'s version. If the fix changes what the
  other platforms built, build them all again (`-f platform=all`).
- A Mac job cancelled after 15 minutes without starting: GitHub had no Mac free. Re-run it as for a
  flaky step.

To try a build without touching any release, add `-f dry_run=true`, with `--ref <branch>` for a
branch's. Its installers are kept with the run for three days.

The builds keep the Rust libraries they compile in the `rust-libraries` release, for the next one to
start from. A build that compiles them all again, as after a new Rust version or a change to
`Cargo.lock`, takes a few minutes longer. Deleting that release only means the next build does.

## 6. Check the draft

```bash
gh api 'repos/{owner}/{repo}/releases?per_page=30' --jq '.[] | select(.tag_name=="frame-studio@v<version>" or .tag_name=="<last-tag>") | {tag_name, name, draft, assets: [.assets[].name]}'
```

It should be a draft named `Frame Studio v<version>`, with the same kinds of files as the last
release under the new version: Windows `_x64-setup.exe` and `_x64_en-US.msi`; macOS
`_aarch64.dmg` and `_x64.dmg`; Linux `.AppImage`, `.deb` and `.rpm`.

The updater adds `latest.json`, a macOS `.app.tar.gz` for each processor, and a `.sig` beside
every file but the `.dmg`s. Check the manifest, which is what installed copies read:

```bash
gh api 'repos/{owner}/{repo}/releases/<release-id>' --jq '.assets[] | select(.name=="latest.json") | .id'
gh api 'repos/{owner}/{repo}/releases/assets/<asset-id>' -H 'Accept: application/octet-stream' > <scratch dir>/latest.json
jq '{version, platforms: (.platforms | keys)}' <scratch dir>/latest.json
```

`version` must be `<version>`. Then have the script that runs after publishing read it now, while
a build can still be added to the draft:

```bash
gh release download frame-studio-updater --pattern '*.json' --dir <scratch dir>/updater
node apps/frame-studio/scripts/update-files.ts --tag frame-studio@v<version> \
  --made <scratch dir>/latest.json --offered <scratch dir>/updater/latest.json \
  --current <scratch dir>/updater/update.json --out <scratch dir>/update-files
```

It writes only to that folder. It says which files the updater's release would get, or why it
wouldn't: an installer missing from `platforms` (a copy on that platform gets no update), or one
signed with a key its copies don't trust. Fix that before publishing. Once published, a release's
files are not replaced.

Last, where the draft was made from, which the script can't see:

```bash
gh api 'repos/{owner}/{repo}/releases/<release-id>' --jq .target_commitish
git fetch origin trunk
git merge-base --is-ancestor <that commit> origin/trunk && echo "on trunk"
git diff --stat <that commit> origin/trunk -- .github/workflows/updater-frame-studio.yml apps/frame-studio/src-tauri/tauri.conf.json
```

It must be on trunk, and the diff must show nothing, or nothing under `plugins.updater` in the
config. Publishing tags that commit and runs the updater's workflow as it is there, and the
installers trust the key and ask the address that commit's config has. If either is older than
trunk's, delete the draft (`gh api -X DELETE 'repos/{owner}/{repo}/releases/<release-id>'`, after
asking the user) and build it again with a new run, step 5's `-f platform=all` on trunk. Building
into it keeps the old commit, a build that stops early keeps the older build's installers in
`latest.json`, and running an old run again builds the old commit.

Offer the user the chance to install one of the draft's installers before publishing: download it
by its asset id (`gh api 'repos/{owner}/{repo}/releases/assets/<asset-id>' -H 'Accept: application/octet-stream'`)
into a directory of its own.

## 7. Notes and publish

```bash
gh api -X PATCH 'repos/{owner}/{repo}/releases/<release-id>' -F body=@<notes file> --jq .html_url
```

Show the user that URL (a draft's page is visible only to the repo's maintainers). Ask the user
before publishing, then:

```bash
gh api -X PATCH 'repos/{owner}/{repo}/releases/<release-id>' -F draft=false -f tag_name=frame-studio@v<version> --jq '{tag_name, draft, html_url}'
```

Always pass `tag_name`. Without it, GitHub can publish the draft under a placeholder tag,
`untagged-<hash>`, even though `frame-studio@v<version>` exists, and every download link on it is
a 404. The output must show `frame-studio@v<version>`, not `untagged-…`; if it doesn't, set it back
at once with `gh api -X PATCH 'repos/{owner}/{repo}/releases/<release-id>' -f tag_name=frame-studio@v<version>`.

Publishing also starts `.github/workflows/updater-frame-studio.yml`, which points `frame-studio-updater`
at this release. Watch it, then check what installed copies now see:

```bash
gh run watch $(gh run list --workflow updater-frame-studio.yml --limit 5 --json databaseId,event --jq '[.[] | select(.event=="release")][0].databaseId') --exit-status
curl -sL https://github.com/Card-Anvil/frames/releases/download/frame-studio-updater/update.json | jq -r .version   # <version>
curl -sL https://github.com/Card-Anvil/frames/releases/download/frame-studio-updater/latest.json | jq -r .version   # 0.7.0, always
```

If the run failed, installed copies aren't offered the update yet. Read why first: it stops at a
release signed with the wrong key, at one with an installer missing from `latest.json`, at a
0.7.0 built before it trusted the new key, and at a later release while the updater's own
`latest.json` is not 0.7.0, and running it again won't change that. Otherwise re-run it with
`gh api -X POST 'repos/{owner}/{repo}/actions/runs/<run-id>/rerun'`.

Report the release's URL.

## 8. If a bad build went out

**Not for 0.7.0.** Every older copy is sent to its files, and a draft's files can't be downloaded:
leave it published, whatever is wrong with it, and tell the user. See "Updates and the key that
signs them" in `AGENTS.md`.

Setting the release back to a draft
(`gh api -X PATCH 'repos/{owner}/{repo}/releases/<release-id>' -F draft=true`) takes it off the
releases page, so nobody else downloads it.
It doesn't stop the update, though: installed copies are offered it until `frame-studio-updater`
points back at the last good release:

```bash
gh release download <last-good-tag> --pattern latest.json --output <scratch dir>/update.json
gh release upload frame-studio-updater <scratch dir>/update.json --clobber
```

As `update.json`, and only that: never replace the updater's `latest.json`, which older copies
follow to 0.7.0. The last good release has to be 0.7.0 or later, since the copies that ask for
`update.json` can't take one signed with the key from before it.

Copies that already updated stay on the bad build. Don't run the bad release's updater run again:
it would offer it once more.
The fix ships as the next patch release, not by replacing files on this one.

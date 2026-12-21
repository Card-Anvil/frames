//! What changed in a repository, as the window's changes view shows it: read from
//! `git status --porcelain=v2 --branch -z`, and a commit message drafted from it.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How a file changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ChangeKind {
    Added,
    Modified,
    Deleted,
    Renamed,
    /// New, and not yet added to Git.
    Untracked,
    /// Both sides of a pull changed it: it needs sorting out by hand.
    Conflicted,
}

/// One file's change, on one side: staged for the next commit, or not yet.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FileChange {
    /// Relative to the repository, with forward slashes.
    pub path: String,
    /// What a renamed file was called.
    #[ts(optional)]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub previous: Option<String>,
    pub kind: ChangeKind,
}

/// A repository's branch, how far it is from GitHub's, and its changes.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RepoChanges {
    /// None when Git is between branches, mid-rebase or on a bare commit.
    pub branch: Option<String>,
    /// The branch it pulls from and pushes to, such as `origin/main`.
    pub upstream: Option<String>,
    /// Commits here that GitHub hasn't got.
    pub ahead: u32,
    /// Commits on GitHub that aren't here, as of the last fetch.
    pub behind: u32,
    pub staged: Vec<FileChange>,
    pub unstaged: Vec<FileChange>,
    pub conflicted: Vec<FileChange>,
}

fn kind_of(code: u8) -> Option<ChangeKind> {
    match code {
        b'A' => Some(ChangeKind::Added),
        b'M' | b'T' => Some(ChangeKind::Modified),
        b'D' => Some(ChangeKind::Deleted),
        b'R' | b'C' => Some(ChangeKind::Renamed),
        _ => None,
    }
}

/// Reads `git status --porcelain=v2 --branch -z --untracked-files=all`.
pub fn parse_status(output: &str) -> RepoChanges {
    let mut changes = RepoChanges::default();
    let mut fields = output.split('\0').filter(|field| !field.is_empty());
    while let Some(entry) = fields.next() {
        if let Some(header) = entry.strip_prefix("# ") {
            if let Some(head) = header.strip_prefix("branch.head ") {
                changes.branch = (head != "(detached)").then(|| head.to_owned());
            } else if let Some(upstream) = header.strip_prefix("branch.upstream ") {
                changes.upstream = Some(upstream.to_owned());
            } else if let Some(counts) = header.strip_prefix("branch.ab ") {
                for count in counts.split(' ') {
                    if let Some(ahead) = count.strip_prefix('+') {
                        changes.ahead = ahead.parse().unwrap_or(0);
                    } else if let Some(behind) = count.strip_prefix('-') {
                        changes.behind = behind.parse().unwrap_or(0);
                    }
                }
            }
            continue;
        }
        if let Some(path) = entry.strip_prefix("? ") {
            changes.unstaged.push(FileChange {
                path: path.to_owned(),
                previous: None,
                kind: ChangeKind::Untracked,
            });
            continue;
        }
        // `1 XY sub mH mI mW hH hI path`, `2 XY sub mH mI mW hH hI Xscore path` then its old
        // path as the next field, and `u XY sub m1 m2 m3 mW h1 h2 h3 path`.
        let (fixed, renamed) = match entry.as_bytes().first() {
            Some(b'1') => (8, false),
            Some(b'2') => (9, true),
            Some(b'u') => (10, false),
            _ => continue,
        };
        let parts: Vec<&str> = entry.splitn(fixed + 1, ' ').collect();
        let (Some(xy), Some(path)) = (parts.get(1), parts.get(fixed)) else {
            continue;
        };
        let previous = renamed.then(|| fields.next().unwrap_or_default().to_owned());
        let path = (*path).to_owned();
        if entry.starts_with('u') {
            changes.conflicted.push(FileChange {
                path,
                previous: None,
                kind: ChangeKind::Conflicted,
            });
            continue;
        }
        let xy = xy.as_bytes();
        if let Some(kind) = xy.first().copied().and_then(kind_of) {
            changes.staged.push(FileChange {
                path: path.clone(),
                previous: previous.clone(),
                kind,
            });
        }
        if let Some(kind) = xy.get(1).copied().and_then(kind_of) {
            changes.unstaged.push(FileChange {
                path,
                previous: (kind == ChangeKind::Renamed).then_some(previous).flatten(),
                kind,
            });
        }
    }
    changes
}

/// What a change did to one frame, for the message.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum FrameChange {
    Added,
    Removed,
    Updated,
}

/// A commit message for `files`, from the frames they belong to: "Add the m15 frame",
/// "Update borderless and showcase", or "Update the repository" for anything else.
pub fn suggest_message(files: &[FileChange]) -> String {
    let mut frames: Vec<(String, FrameChange)> = Vec::new();
    let mut other = false;
    for file in files {
        let Some(slug) = file
            .path
            .strip_prefix("frames/")
            .and_then(|rest| rest.split_once('/'))
            .map(|(slug, _)| slug)
        else {
            other = true;
            continue;
        };
        let is_meta = file.path.ends_with("/frame.meta.json");
        let change = match file.kind {
            ChangeKind::Added | ChangeKind::Untracked if is_meta => FrameChange::Added,
            ChangeKind::Deleted if is_meta => FrameChange::Removed,
            _ => FrameChange::Updated,
        };
        match frames.iter_mut().find(|(known, _)| known == slug) {
            // Adding or removing a frame says more than updating it.
            Some((_, known)) => *known = (*known).min(change),
            None => frames.push((slug.to_owned(), change)),
        }
    }
    let list = |slugs: Vec<&str>| match slugs.as_slice() {
        [] => String::new(),
        [one] => (*one).to_owned(),
        [rest @ .., last] => format!("{} and {last}", rest.join(", ")),
    };
    let named = |change: FrameChange| {
        let mut slugs: Vec<&str> = frames
            .iter()
            .filter(|(_, known)| *known == change)
            .map(|(slug, _)| slug.as_str())
            .collect();
        slugs.sort_unstable();
        slugs
    };
    let mut phrases = Vec::new();
    for (change, verb) in [
        (FrameChange::Added, "add"),
        (FrameChange::Removed, "remove"),
        (FrameChange::Updated, "update"),
    ] {
        let slugs = named(change);
        if slugs.is_empty() {
            continue;
        }
        let noun = match (change, slugs.len()) {
            (FrameChange::Updated, _) => String::new(),
            (_, 1) => " frame".to_owned(),
            _ => " frames".to_owned(),
        };
        let article = if change == FrameChange::Updated { "" } else { "the " };
        phrases.push(format!("{verb} {article}{}{noun}", list(slugs)));
    }
    if phrases.is_empty() {
        return if other || files.is_empty() {
            "Update the repository".to_owned()
        } else {
            "Update the frames".to_owned()
        };
    }
    let mut message = phrases.join("; ");
    if let Some(first) = message.get(..1) {
        message = format!("{}{}", first.to_uppercase(), &message[1..]);
    }
    message
}

/// What a pull did with this copy's commits. Putting them after GitHub's drops any whose changes
/// GitHub already has, such as the same work pushed from another copy, so a branch that had
/// commits to push can have none left without anything being pushed.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Pulled {
    /// Commits now after GitHub's, still to push.
    pub to_push: u32,
    /// Commits dropped because GitHub already had their changes.
    pub already_on_github: u32,
}

impl Pulled {
    /// From how many commits GitHub hadn't got before the pull, and after it.
    pub fn from_counts(ahead_before: u32, ahead_after: u32) -> Self {
        Self {
            to_push: ahead_after,
            already_on_github: ahead_before.saturating_sub(ahead_after),
        }
    }
}

/// The files a pull would trip over: uncommitted changes, new files included, to files GitHub's
/// commits change too. `incoming` is `git diff --name-only -z HEAD...@{upstream}`: what GitHub's
/// side changed since the two last matched. Every other change is set aside while this copy's
/// commits are put after GitHub's and comes back untouched, since nothing in between changed it.
pub fn pull_blockers(changes: &RepoChanges, incoming: &str) -> Vec<String> {
    let incoming: Vec<&str> = incoming.split(['\0', '\n']).filter(|path| !path.is_empty()).collect();
    let mut blockers: Vec<String> = changes
        .staged
        .iter()
        .chain(&changes.unstaged)
        .flat_map(|file| std::iter::once(&file.path).chain(&file.previous))
        .filter(|path| incoming.contains(&path.as_str()))
        .cloned()
        .collect();
    blockers.sort();
    blockers.dedup();
    blockers
}

/// Git's refusal to pull, said for someone who may not know Git; anything else as Git said it.
pub fn pull_error(error: &str) -> String {
    // Git words these differently from one version to the next: "Could not apply", "could not apply".
    let said = error.to_lowercase();
    if said.contains("conflict (") || said.contains("could not apply") || said.contains("resolve all conflicts") {
        "Your commits and GitHub's change the same lines, so they can't be put one after the other. \
         Nothing was changed here: ask for help, or sort it out in Git."
            .to_owned()
    } else if said.contains("would be overwritten") {
        "Some files here that aren't committed would be lost, because GitHub's commits change them \
         too. Commit them or discard them, then pull."
            .to_owned()
    } else if said.contains("unmerged") || said.contains("unresolved conflict") {
        "Some files still need sorting out from an earlier pull. Sort them out and commit, then pull.".to_owned()
    } else {
        error.to_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_a_pull_only_on_files_both_sides_changed() {
        let changes = RepoChanges {
            staged: vec![change("frames/m15/index.ts", ChangeKind::Modified)],
            unstaged: vec![
                change("README.md", ChangeKind::Modified),
                FileChange {
                    path: "frames/new.ts".into(),
                    previous: Some("frames/old.ts".into()),
                    kind: ChangeKind::Renamed,
                },
                change("frames/m15/index.ts", ChangeKind::Modified),
                change("notes.txt", ChangeKind::Untracked),
            ],
            ..RepoChanges::default()
        };
        assert_eq!(
            pull_blockers(
                &changes,
                "frames/m15/index.ts\0frames/old.ts\0notes.txt\0package.json\0"
            ),
            vec!["frames/m15/index.ts", "frames/old.ts", "notes.txt"]
        );
        assert!(pull_blockers(&changes, "package.json\0").is_empty());
        assert!(pull_blockers(&changes, "").is_empty());
    }

    #[test]
    fn says_why_a_pull_was_refused() {
        assert!(pull_error("git rebase failed: CONFLICT (content): Merge conflict in a.ts").contains("same lines"));
        assert!(pull_error("git rebase failed: Could not apply 33b0db0... a").contains("same lines"));
        assert!(
            pull_error("error: The following untracked working tree files would be overwritten by checkout")
                .contains("Commit them or discard them")
        );
        assert!(pull_error("error: cannot rebase: You have unmerged files.").contains("earlier pull"));
        assert_eq!(pull_error("fatal: unable to access"), "fatal: unable to access");
    }

    #[test]
    fn counts_the_commits_a_pull_dropped() {
        assert_eq!(
            Pulled::from_counts(2, 0),
            Pulled {
                to_push: 0,
                already_on_github: 2
            }
        );
        assert_eq!(
            Pulled::from_counts(3, 1),
            Pulled {
                to_push: 1,
                already_on_github: 2
            }
        );
        assert_eq!(
            Pulled::from_counts(0, 0),
            Pulled {
                to_push: 0,
                already_on_github: 0
            }
        );
    }

    fn change(path: &str, kind: ChangeKind) -> FileChange {
        FileChange {
            path: path.to_owned(),
            previous: None,
            kind,
        }
    }

    #[test]
    fn reads_branch_and_changes() {
        let output = [
            "# branch.oid 1234",
            "# branch.head main",
            "# branch.upstream origin/main",
            "# branch.ab +2 -1",
            "1 M. N... 100644 100644 100644 aaa bbb frames/m15/index.ts",
            "1 .M N... 100644 100644 100644 aaa bbb README.md",
            "1 MM N... 100644 100644 100644 aaa bbb frames/m15/base/w.png",
            "2 R. N... 100644 100644 100644 aaa bbb R100 frames/new name.ts",
            "frames/old.ts",
            "u UU N... 100644 100644 100644 100644 aaa bbb ccc package.json",
            "? frames/showcase/frame.meta.json",
            "",
        ]
        .join("\0");
        let changes = parse_status(&output);
        assert_eq!(changes.branch.as_deref(), Some("main"));
        assert_eq!(changes.upstream.as_deref(), Some("origin/main"));
        assert_eq!((changes.ahead, changes.behind), (2, 1));
        assert_eq!(
            changes.staged,
            vec![
                change("frames/m15/index.ts", ChangeKind::Modified),
                change("frames/m15/base/w.png", ChangeKind::Modified),
                FileChange {
                    path: "frames/new name.ts".into(),
                    previous: Some("frames/old.ts".into()),
                    kind: ChangeKind::Renamed,
                },
            ]
        );
        assert_eq!(
            changes.unstaged,
            vec![
                change("README.md", ChangeKind::Modified),
                change("frames/m15/base/w.png", ChangeKind::Modified),
                change("frames/showcase/frame.meta.json", ChangeKind::Untracked),
            ]
        );
        assert_eq!(changes.conflicted, vec![change("package.json", ChangeKind::Conflicted)]);
    }

    /// Real Git's output, not a transcription of it: a commit, then a file changed, staged,
    /// renamed, deleted and added.
    #[test]
    fn reads_what_git_writes() {
        use std::process::Command;
        let dir = std::env::temp_dir().join(format!("studio-core-status-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("frames/m15")).unwrap();
        let git = |args: &[&str]| {
            let output = Command::new("git")
                .args([
                    "-c",
                    "user.name=Test",
                    "-c",
                    "user.email=test@example.com",
                    "-c",
                    "commit.gpgsign=false",
                ])
                .args(args)
                .current_dir(&dir)
                .output()
                .expect("git runs");
            assert!(
                output.status.success(),
                "git {args:?}: {}",
                String::from_utf8_lossy(&output.stderr)
            );
            String::from_utf8_lossy(&output.stdout).into_owned()
        };
        git(&["init", "--quiet", "--initial-branch=main"]);
        std::fs::write(dir.join("frames/m15/index.ts"), "one\n").unwrap();
        std::fs::write(dir.join("frames/m15/old name.ts"), "two\n").unwrap();
        std::fs::write(dir.join("README.md"), "three\n").unwrap();
        git(&["add", "--all"]);
        git(&["commit", "--quiet", "--message", "first"]);
        std::fs::write(dir.join("frames/m15/index.ts"), "one, changed\n").unwrap();
        git(&["mv", "frames/m15/old name.ts", "frames/m15/new name.ts"]);
        std::fs::remove_file(dir.join("README.md")).unwrap();
        std::fs::write(dir.join("frames/m15/frame.meta.json"), "{}\n").unwrap();

        let changes = parse_status(&git(&[
            "status",
            "--porcelain=v2",
            "--branch",
            "-z",
            "--untracked-files=all",
        ]));
        let _ = std::fs::remove_dir_all(&dir);
        assert_eq!(changes.branch.as_deref(), Some("main"));
        assert_eq!(changes.upstream, None);
        assert_eq!(
            changes.staged,
            vec![FileChange {
                path: "frames/m15/new name.ts".into(),
                previous: Some("frames/m15/old name.ts".into()),
                kind: ChangeKind::Renamed,
            }]
        );
        let mut unstaged = changes.unstaged.clone();
        unstaged.sort_by(|a, b| a.path.cmp(&b.path));
        assert_eq!(
            unstaged,
            vec![
                change("README.md", ChangeKind::Deleted),
                change("frames/m15/frame.meta.json", ChangeKind::Untracked),
                change("frames/m15/index.ts", ChangeKind::Modified),
            ]
        );
    }

    #[test]
    fn reads_a_branch_with_nothing_upstream() {
        let changes = parse_status("# branch.oid (initial)\0# branch.head (detached)\0");
        assert_eq!(changes.branch, None);
        assert_eq!(changes.upstream, None);
        assert!(changes.staged.is_empty());
    }

    #[test]
    fn drafts_a_message_from_the_frames_changed() {
        assert_eq!(
            suggest_message(&[
                change("frames/showcase/frame.meta.json", ChangeKind::Untracked),
                change("frames/showcase/index.ts", ChangeKind::Untracked),
            ]),
            "Add the showcase frame"
        );
        assert_eq!(
            suggest_message(&[
                change("frames/m15/index.ts", ChangeKind::Modified),
                change("frames/borderless/base/w.png", ChangeKind::Modified),
                change("frames/old/frame.meta.json", ChangeKind::Deleted),
            ]),
            "Remove the old frame; update borderless and m15"
        );
        assert_eq!(
            suggest_message(&[
                change("frames/a/x.ts", ChangeKind::Modified),
                change("frames/b/x.ts", ChangeKind::Modified),
                change("frames/c/x.ts", ChangeKind::Modified),
            ]),
            "Update a, b and c"
        );
        assert_eq!(
            suggest_message(&[change("package.json", ChangeKind::Modified)]),
            "Update the repository"
        );
    }
}

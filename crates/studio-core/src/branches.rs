//! A repository's branches, as the window's branch picker shows them: read from
//! `git for-each-ref`, and what a switch between two of them changed.

use std::collections::BTreeMap;

use serde::Serialize;
use ts_rs::TS;

/// What `git for-each-ref` is asked for: whether it's the branch checked out, then its full name.
pub const BRANCH_FORMAT: &str = "--format=%(HEAD)%00%(refname)";

/// The refs `git for-each-ref` reads: this copy's branches, and GitHub's as last fetched.
pub const BRANCH_REFS: [&str; 2] = ["refs/heads", "refs/remotes/origin"];

/// One branch, here, on GitHub, or both.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Branch {
    pub name: String,
    /// The branch this copy is on.
    pub current: bool,
    /// Whether this copy has it. One only on GitHub is made here, following GitHub's, when it's
    /// switched to.
    pub local: bool,
    /// Whether GitHub has it, as of the last fetch.
    pub on_github: bool,
}

/// Reads `git for-each-ref` with [`BRANCH_FORMAT`] over [`BRANCH_REFS`]: one entry a name, the
/// current branch first, then the rest by name. GitHub's `HEAD`, which only points at its default
/// branch, isn't one.
pub fn parse_branches(output: &str) -> Vec<Branch> {
    let mut branches: BTreeMap<String, Branch> = BTreeMap::new();
    for line in output.lines() {
        let Some((head, refname)) = line.split_once('\0') else {
            continue;
        };
        let (name, local) = if let Some(name) = refname.strip_prefix("refs/heads/") {
            (name, true)
        } else if let Some(name) = refname.strip_prefix("refs/remotes/origin/") {
            if name == "HEAD" {
                continue;
            }
            (name, false)
        } else {
            continue;
        };
        let branch = branches.entry(name.to_owned()).or_insert_with(|| Branch {
            name: name.to_owned(),
            current: false,
            local: false,
            on_github: false,
        });
        if local {
            branch.local = true;
            branch.current |= head.trim() == "*";
        } else {
            branch.on_github = true;
        }
    }
    let mut list: Vec<Branch> = branches.into_values().collect();
    list.sort_by_key(|branch| !branch.current);
    list
}

/// What switching branches did, for the window to reload what it must.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SwitchedBranch {
    pub name: String,
    /// Whether the branches' dependencies differ, so they must be installed again before the
    /// repository's frame-kit runs.
    pub dependencies_changed: bool,
}

/// The files whose change means the repository's packages must be installed again.
const DEPENDENCY_FILES: [&str; 4] = ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", ".npmrc"];

/// Whether `git diff --name-only` between two commits names a file that decides what's installed:
/// any `package.json`, since a frames repository may be a workspace, and the root's lockfile,
/// workspace and npm settings.
pub fn touches_dependencies(changed: &str) -> bool {
    changed.lines().map(str::trim).any(|path| {
        let file = path.rsplit('/').next().unwrap_or(path);
        file == "package.json" || (path == file && DEPENDENCY_FILES.contains(&file))
    })
}

/// Git's refusal to switch, said for someone who may not know Git; anything else as Git said it.
pub fn switch_error(branch: &str, error: &str) -> String {
    if error.contains("would be overwritten") {
        format!(
            "Your changes to some files would be lost on {branch}, which changes them too. \
             Commit them first, then switch."
        )
    } else if error.contains("is not a commit") || error.contains("invalid reference") {
        format!("There's no branch called {branch}. Look again: it may have been deleted on GitHub.")
    } else if error.contains("unmerged") || error.contains("resolve your current index") {
        "Some files still need sorting out from a pull. Sort them out, commit, then switch.".to_owned()
    } else {
        error.to_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn branch(name: &str, current: bool, local: bool, on_github: bool) -> Branch {
        Branch {
            name: name.to_owned(),
            current,
            local,
            on_github,
        }
    }

    #[test]
    fn reads_branches_here_and_on_github() {
        let output = [
            " \0refs/heads/border-tweaks",
            "*\0refs/heads/main",
            " \0refs/remotes/origin/HEAD",
            " \0refs/remotes/origin/main",
            " \0refs/remotes/origin/new-layouts",
        ]
        .join("\n");
        assert_eq!(
            parse_branches(&output),
            vec![
                branch("main", true, true, true),
                branch("border-tweaks", false, true, false),
                branch("new-layouts", false, false, true),
            ]
        );
    }

    #[test]
    fn reads_no_current_branch_on_a_bare_commit() {
        let branches = parse_branches(" \0refs/heads/main\n");
        assert_eq!(branches, vec![branch("main", false, true, false)]);
    }

    #[test]
    fn knows_which_changes_need_an_install() {
        assert!(touches_dependencies("frames/m15/index.ts\npnpm-lock.yaml\n"));
        assert!(touches_dependencies("package.json"));
        assert!(touches_dependencies("frames/m15/package.json"));
        assert!(!touches_dependencies("frames/m15/index.ts\nREADME.md\n"));
        // Only the root's lockfile decides what's installed.
        assert!(!touches_dependencies("docs/pnpm-lock.yaml"));
        assert!(!touches_dependencies(""));
    }

    #[test]
    fn says_why_a_switch_was_refused() {
        let error =
            "error: Your local changes to the following files would be overwritten by checkout:\n\tframes/m15/index.ts";
        assert!(switch_error("main", error).starts_with("Your changes to some files would be lost on main"));
        assert_eq!(switch_error("main", "fatal: something else"), "fatal: something else");
    }

    #[test]
    fn reads_what_git_writes() {
        use std::process::Command;
        let base = std::env::temp_dir().join(format!("studio-core-branches-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let (origin, dir) = (base.join("origin.git"), base.join("copy"));
        std::fs::create_dir_all(&dir).unwrap();
        let git = |at: &std::path::Path, args: &[&str]| {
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
                .current_dir(at)
                .output()
                .expect("git runs");
            assert!(
                output.status.success(),
                "git {args:?}: {}",
                String::from_utf8_lossy(&output.stderr)
            );
            String::from_utf8_lossy(&output.stdout).into_owned()
        };
        git(
            &base,
            &["init", "--quiet", "--bare", "--initial-branch=main", "origin.git"],
        );
        git(&dir, &["init", "--quiet", "--initial-branch=main"]);
        git(&dir, &["remote", "add", "origin", origin.to_str().unwrap()]);
        std::fs::write(dir.join("README.md"), "frames\n").unwrap();
        git(&dir, &["add", "."]);
        git(&dir, &["commit", "--quiet", "-m", "first"]);
        git(&dir, &["switch", "--quiet", "--create", "on-github"]);
        std::fs::write(dir.join("package.json"), "{}\n").unwrap();
        git(&dir, &["add", "."]);
        git(&dir, &["commit", "--quiet", "-m", "dependencies"]);
        git(&dir, &["push", "--quiet", "origin", "main", "on-github"]);
        git(&dir, &["switch", "--quiet", "main"]);
        git(&dir, &["branch", "--quiet", "-D", "on-github"]);
        git(&dir, &["branch", "--quiet", "here-only"]);

        let mut args = vec!["for-each-ref", BRANCH_FORMAT];
        args.extend(BRANCH_REFS);
        assert_eq!(
            parse_branches(&git(&dir, &args)),
            vec![
                branch("main", true, true, true),
                branch("here-only", false, true, false),
                branch("on-github", false, false, true),
            ]
        );

        let changed = git(&dir, &["diff", "--name-only", "main", "origin/on-github"]);
        assert!(touches_dependencies(&changed));

        // What the switch command runs. A change Git can carry comes along, and a branch only on
        // GitHub is made here, following it.
        std::fs::write(dir.join("notes.txt"), "uncommitted\n").unwrap();
        git(&dir, &["switch", "--guess", "on-github"]);
        assert_eq!(std::fs::read_to_string(dir.join("notes.txt")).unwrap(), "uncommitted\n");
        assert_eq!(
            git(&dir, &["rev-parse", "--abbrev-ref", "@{upstream}"]).trim(),
            "origin/on-github"
        );

        // A change the other branch would overwrite: Git refuses, in the words switch_error reads.
        git(&dir, &["switch", "--quiet", "main"]);
        std::fs::write(dir.join("package.json"), "{\"mine\": true}\n").unwrap();
        let refused = Command::new("git")
            .args(["switch", "on-github"])
            .current_dir(&dir)
            .output()
            .expect("git runs");
        assert!(!refused.status.success());
        let said = switch_error("on-github", &String::from_utf8_lossy(&refused.stderr));
        assert!(said.starts_with("Your changes to some files would be lost"), "{said}");
        let _ = std::fs::remove_dir_all(&base);
    }
}

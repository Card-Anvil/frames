//! The open repository's changes, and getting them to GitHub: status, diff, stage, commit, pull
//! and push. Git runs with the sidecar's shims first on the path, for the repository's hooks, and
//! with the saved token in its environment when it talks to GitHub.

use std::collections::HashSet;
use std::path::Path;
use std::sync::Arc;

use frame_studio_core::branches::{
    BRANCH_FORMAT, BRANCH_REFS, Branch, SwitchedBranch, parse_branches, switch_error, touches_dependencies,
};
use frame_studio_core::changes::{
    FileChange, Pulled, RepoChanges, parse_status, pull_blockers, pull_error, suggest_message,
};
use frame_studio_core::publish::{git_auth_env, noreply_email};
use tauri::State;

use crate::git::git;
use crate::github::{saved_token, user_for};
use crate::publish::{identity_env, run_git, token};
use crate::sidecar::Sidecar;

/// The most of a diff the window is sent: past this it is cut, and says so.
const DIFF_LIMIT: usize = 256 * 1024;

/// The folder the sidecar writes its `node` and `pnpm` shims to.
pub(crate) async fn bin_dir(sidecar: &Arc<Sidecar>) -> Result<String, String> {
    let sidecar = Arc::clone(sidecar);
    Ok(tauri::async_runtime::spawn_blocking(move || sidecar.wait_ready())
        .await
        .map_err(|error| error.to_string())??
        .bin_dir)
}

/// Runs `work` off the main thread.
async fn blocking<T: Send + 'static>(work: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| error.to_string())?
}

/// The saved token's Git environment, or none: a public repository's fetch needs no sign-in.
async fn auth_env() -> Result<Vec<(String, String)>, String> {
    Ok(saved_token()
        .await?
        .map(|token| git_auth_env(&token))
        .unwrap_or_default())
}

fn has_origin(dir: &Path, bin_dir: &str) -> bool {
    run_git(dir, bin_dir, &["remote", "get-url", "origin"], &[]).is_ok()
}

/// The repository's branch and changes. With `fetch`, it first asks GitHub what's new, so how far
/// behind it is is current; offline, it says what it last knew.
#[tauri::command]
pub async fn git_changes(dir: String, fetch: bool, sidecar: State<'_, Arc<Sidecar>>) -> Result<RepoChanges, String> {
    let bin_dir = bin_dir(&sidecar).await?;
    let env = if fetch { auth_env().await? } else { vec![] };
    blocking(move || {
        let dir = Path::new(&dir);
        if fetch && has_origin(dir, &bin_dir) {
            // Offline or signed out: the status below still says what's here.
            let _ = run_git(dir, &bin_dir, &["fetch", "--quiet", "origin"], &env);
        }
        let output = run_git(
            dir,
            &bin_dir,
            &["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"],
            &[],
        )?;
        Ok(parse_status(&String::from_utf8_lossy(&output.stdout)))
    })
    .await
}

/// A commit message drafted from `files`: which frames were added, removed or changed.
#[tauri::command]
pub fn git_suggest_message(files: Vec<FileChange>) -> String {
    suggest_message(&files)
}

/// One file's diff: staged against the last commit, or the working copy against what is staged.
/// A file Git doesn't track yet is shown whole.
#[tauri::command]
pub async fn git_diff(dir: String, path: String, staged: bool, untracked: bool) -> Result<String, String> {
    blocking(move || {
        let mut command = git();
        command
            .current_dir(&dir)
            .args(["-c", "core.quotepath=off", "diff", "--no-color"]);
        if untracked {
            command.args(["--no-index", "--", "/dev/null", &path]);
        } else if staged {
            command.args(["--cached", "--", &path]);
        } else {
            command.args(["--", &path]);
        }
        let output = command.output().map_err(|error| format!("couldn't run Git: {error}"))?;
        // `--no-index` exits 1 when the files differ, which is the point.
        if !matches!(output.status.code(), Some(0 | 1)) {
            return Err(format!(
                "git diff failed: {}",
                String::from_utf8_lossy(&output.stderr).trim()
            ));
        }
        let mut text = String::from_utf8_lossy(&output.stdout).into_owned();
        if text.len() > DIFF_LIMIT {
            let mut end = DIFF_LIMIT;
            while !text.is_char_boundary(end) {
                end -= 1;
            }
            text.truncate(end);
            text.push_str("\n… (the rest of this diff is too long to show)\n");
        }
        Ok(text)
    })
    .await
}

/// Stages `paths` for the next commit, deletions included.
#[tauri::command]
pub async fn git_stage(dir: String, paths: Vec<String>, sidecar: State<'_, Arc<Sidecar>>) -> Result<(), String> {
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let mut args = vec!["add", "--all", "--"];
        args.extend(paths.iter().map(String::as_str));
        run_git(Path::new(&dir), &bin_dir, &args, &[]).map(|_| ())
    })
    .await
}

/// Takes `paths` out of the next commit, leaving the files as they are.
#[tauri::command]
pub async fn git_unstage(dir: String, paths: Vec<String>, sidecar: State<'_, Arc<Sidecar>>) -> Result<(), String> {
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let dir = Path::new(&dir);
        let mut args = vec!["restore", "--staged", "--"];
        args.extend(paths.iter().map(String::as_str));
        if run_git(dir, &bin_dir, &args, &[]).is_ok() {
            return Ok(());
        }
        // Before the first commit there's nothing to restore from: untrack them instead.
        let mut args = vec!["rm", "--cached", "-r", "--quiet", "--"];
        args.extend(paths.iter().map(String::as_str));
        run_git(dir, &bin_dir, &args, &[]).map(|_| ())
    })
    .await
}

/// Throws away the changes to `paths` that aren't in the next commit: a changed or deleted file
/// goes back to what's staged, or to the last commit when nothing is, and a file Git doesn't track
/// yet is deleted. What's staged stays, and so do ignored files.
#[tauri::command]
pub async fn git_discard(dir: String, paths: Vec<String>, sidecar: State<'_, Arc<Sidecar>>) -> Result<(), String> {
    if paths.is_empty() {
        return Ok(());
    }
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let dir = Path::new(&dir);
        // The paths are file names, never patterns: `*.png` must not reach every PNG.
        let literal = [("GIT_LITERAL_PATHSPECS".to_owned(), "1".to_owned())];
        let mut args = vec!["ls-files", "-z", "--others", "--exclude-standard", "--"];
        args.extend(paths.iter().map(String::as_str));
        let output = run_git(dir, &bin_dir, &args, &literal)?;
        let listed = String::from_utf8_lossy(&output.stdout);
        let untracked: HashSet<&str> = listed.split('\0').filter(|path| !path.is_empty()).collect();
        let (new, tracked): (Vec<&str>, Vec<&str>) = paths
            .iter()
            .map(String::as_str)
            .partition(|path| untracked.contains(path));
        if !tracked.is_empty() {
            let mut args = vec!["restore", "--worktree", "--"];
            args.extend(&tracked);
            run_git(dir, &bin_dir, &args, &literal)?;
        }
        if !new.is_empty() {
            let mut args = vec!["clean", "--force", "--quiet", "--"];
            args.extend(&new);
            run_git(dir, &bin_dir, &args, &literal)?;
        }
        Ok(())
    })
    .await
}

/// Commits what is staged. The repository's pre-commit hook runs, and if it refuses, says why.
#[tauri::command]
pub async fn git_commit(dir: String, message: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<(), String> {
    let message = message.trim().to_owned();
    if message.is_empty() {
        return Err("Say what this commit changes.".into());
    }
    let bin_dir = bin_dir(&sidecar).await?;
    // Someone who never set up Git commits as their GitHub account, if they're signed in.
    let account = match saved_token().await? {
        Some(token) => user_for(&token).await.ok().flatten(),
        None => None,
    };
    blocking(move || {
        let dir = Path::new(&dir);
        let identity = match &account {
            Some(user) => {
                let name = user
                    .name
                    .clone()
                    .filter(|name| !name.is_empty())
                    .unwrap_or(user.login.clone());
                identity_env(dir, &bin_dir, &name, &noreply_email(user.id, &user.login))
            }
            None => vec![],
        };
        run_git(dir, &bin_dir, &["commit", "--message", &message], &identity).map(|_| ())
    })
    .await
}

/// Whether Git is partway through a rebase it stopped.
fn rebasing(dir: &Path, bin_dir: &str) -> bool {
    ["rebase-merge", "rebase-apply"].iter().any(|name| {
        run_git(dir, bin_dir, &["rev-parse", "--git-path", name], &[])
            .is_ok_and(|output| dir.join(String::from_utf8_lossy(&output.stdout).trim()).exists())
    })
}

/// Brings in what's new on GitHub. Commits made here that GitHub hasn't got are put after GitHub's
/// (a rebase), so a branch with commits on both sides can still pull, then push, and never lands
/// in a merge. Uncommitted changes are set aside and put back; when GitHub's commits change the
/// same files, or the two sides' commits change the same lines, it changes nothing and says so.
/// Says how many commits are left to push, and how many it dropped because GitHub already had
/// their changes. It never pushes.
#[tauri::command]
pub async fn git_pull(dir: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<Pulled, String> {
    let bin_dir = bin_dir(&sidecar).await?;
    let env = auth_env().await?;
    // Putting commits after GitHub's makes them again, as whoever commits here.
    let account = match saved_token().await? {
        Some(token) => user_for(&token).await.ok().flatten(),
        None => None,
    };
    blocking(move || {
        let dir = Path::new(&dir);
        run_git(dir, &bin_dir, &["fetch", "--quiet", "origin"], &env)?;
        let status = run_git(
            dir,
            &bin_dir,
            &["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"],
            &[],
        )?;
        let changes = parse_status(&String::from_utf8_lossy(&status.stdout));
        if changes.upstream.is_none() {
            return Err("This branch isn't on GitHub yet: push it first.".into());
        }
        if !changes.conflicted.is_empty() {
            return Err(pull_error("unmerged"));
        }
        let incoming = run_git(dir, &bin_dir, &["diff", "--name-only", "-z", "HEAD...@{upstream}"], &[])?;
        let blockers = pull_blockers(&changes, &String::from_utf8_lossy(&incoming.stdout));
        if !blockers.is_empty() {
            return Err(format!(
                "GitHub's commits change files you've changed and not committed: {}. Commit or \
                 discard those changes, then pull.",
                blockers.join(", ")
            ));
        }
        let mut identity = match &account {
            Some(user) => {
                let name = user
                    .name
                    .clone()
                    .filter(|name| !name.is_empty())
                    .unwrap_or(user.login.clone());
                identity_env(dir, &bin_dir, &name, &noreply_email(user.id, &user.login))
            }
            None => vec![],
        };
        // A rebase opens no editor here: there's no one at a terminal to close it.
        identity.push(("GIT_EDITOR".to_owned(), "true".to_owned()));
        run_git(
            dir,
            &bin_dir,
            &["rebase", "--autostash", "--quiet", "@{upstream}"],
            &identity,
        )
        .map_err(|error| {
            // Back to where it started, uncommitted changes and all.
            if rebasing(dir, &bin_dir) {
                let _ = run_git(dir, &bin_dir, &["rebase", "--abort"], &[]);
            }
            pull_error(&error)
        })?;
        let left = run_git(dir, &bin_dir, &["rev-list", "--count", "@{upstream}..HEAD"], &[])?;
        let to_push = String::from_utf8_lossy(&left.stdout).trim().parse().unwrap_or(0);
        Ok(Pulled::from_counts(changes.ahead, to_push))
    })
    .await
}

/// Sends this branch's commits to GitHub, setting where it pushes to the first time.
#[tauri::command]
pub async fn git_push(dir: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<(), String> {
    let bin_dir = bin_dir(&sidecar).await?;
    let env = git_auth_env(&token().await?);
    blocking(move || {
        let dir = Path::new(&dir);
        if !has_origin(dir, &bin_dir) {
            return Err("This repository isn't on GitHub yet: publish it first.".into());
        }
        let tracked = run_git(dir, &bin_dir, &["rev-parse", "--abbrev-ref", "@{upstream}"], &[]).is_ok();
        let args: &[&str] = if tracked {
            &["push", "--quiet"]
        } else {
            &["push", "--quiet", "--set-upstream", "origin", "HEAD"]
        };
        run_git(dir, &bin_dir, args, &env).map(|_| ()).map_err(|error| {
            if error.contains("rejected") || error.contains("fetch first") {
                "GitHub has commits this copy doesn't: pull first, then push.".to_owned()
            } else {
                error
            }
        })
    })
    .await
}

/// The repository's branches, and GitHub's it hasn't got, as of the last fetch: the Changes
/// drawer fetches when it opens.
#[tauri::command]
pub async fn git_branches(dir: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<Vec<Branch>, String> {
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let mut args = vec!["for-each-ref", BRANCH_FORMAT];
        args.extend(BRANCH_REFS);
        let output = run_git(Path::new(&dir), &bin_dir, &args, &[])?;
        Ok(parse_branches(&String::from_utf8_lossy(&output.stdout)))
    })
    .await
}

/// The commit the repository is on; none before its first.
fn head(dir: &Path, bin_dir: &str) -> Option<String> {
    run_git(dir, bin_dir, &["rev-parse", "--verify", "--quiet", "HEAD"], &[])
        .ok()
        .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

/// Switches to `name`: one of this copy's branches, or one only on GitHub, which is then made
/// here following GitHub's. Uncommitted changes come along when Git can carry them; when they'd
/// be lost, it refuses and says so. Says whether the dependencies differ, so the window installs
/// them before the repository's frame-kit runs again.
#[tauri::command]
pub async fn git_switch_branch(
    dir: String,
    name: String,
    sidecar: State<'_, Arc<Sidecar>>,
) -> Result<SwitchedBranch, String> {
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let dir = Path::new(&dir);
        let before = head(dir, &bin_dir)
            .ok_or_else(|| "Commit something first: there's nothing to switch from yet.".to_owned())?;
        // A branch can't start with a dash, so one that does could only be read as an option.
        if name.starts_with('-') {
            return Err(switch_error(&name, "invalid reference"));
        }
        // Git's guess makes a branch only on GitHub here, following it.
        run_git(dir, &bin_dir, &["switch", "--guess", &name], &[]).map_err(|error| switch_error(&name, &error))?;
        let after = head(dir, &bin_dir).unwrap_or_default();
        let changed = run_git(dir, &bin_dir, &["diff", "--name-only", &before, &after], &[])?;
        Ok(SwitchedBranch {
            name,
            dependencies_changed: touches_dependencies(&String::from_utf8_lossy(&changed.stdout)),
        })
    })
    .await
}

/// Starts a branch `name` from where the repository is and switches to it, uncommitted changes
/// and all. The first push puts it on GitHub.
#[tauri::command]
pub async fn git_create_branch(dir: String, name: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<(), String> {
    let name = name.trim().to_owned();
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let dir = Path::new(&dir);
        if name.is_empty() || run_git(dir, &bin_dir, &["check-ref-format", "--branch", &name], &[]).is_err() {
            return Err(format!(
                "\"{name}\" can't be a branch's name: use letters, numbers, dashes and slashes, with no spaces."
            ));
        }
        let taken = run_git(
            dir,
            &bin_dir,
            &["rev-parse", "--verify", "--quiet", &format!("refs/heads/{name}")],
            &[],
        )
        .is_ok();
        if taken {
            return Err(format!("There's already a branch called {name}: switch to it instead."));
        }
        run_git(dir, &bin_dir, &["switch", "--create", &name], &[]).map(|_| ())
    })
    .await
}

/// The branch the repository is on, for coming back to it.
fn current_branch(dir: &Path, bin_dir: &str) -> Result<String, String> {
    let output = run_git(dir, bin_dir, &["rev-parse", "--abbrev-ref", "HEAD"], &[])?;
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

/// Starts a branch `name` from where the repository is, and switches to it; resolves to the
/// branch it was on. Refuses with changes not yet committed, so an undo has nothing of the
/// user's to lose.
#[tauri::command]
pub async fn git_start_branch(dir: String, name: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<String, String> {
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let dir = Path::new(&dir);
        let status = run_git(dir, &bin_dir, &["status", "--porcelain"], &[])?;
        if !status.stdout.is_empty() {
            return Err("Commit or set aside your changes first: an update starts from a clean copy.".into());
        }
        let from = current_branch(dir, &bin_dir)?;
        run_git(dir, &bin_dir, &["switch", "--create", &name], &[])?;
        Ok(from)
    })
    .await
}

/// Undoes an update made on `branch`: throws away everything it changed, goes back to `to`, and
/// deletes the branch. Only for a branch `git_start_branch` made from a clean copy.
#[tauri::command]
pub async fn git_abandon_branch(
    dir: String,
    branch: String,
    to: String,
    sidecar: State<'_, Arc<Sidecar>>,
) -> Result<(), String> {
    let bin_dir = bin_dir(&sidecar).await?;
    blocking(move || {
        let dir = Path::new(&dir);
        if current_branch(dir, &bin_dir)? != branch {
            return Err(format!(
                "The repository isn't on {branch} any more, so there's nothing to undo here."
            ));
        }
        run_git(dir, &bin_dir, &["reset", "--hard", "--quiet"], &[])?;
        // Untracked files the update wrote; ignored ones, such as node_modules, stay.
        run_git(dir, &bin_dir, &["clean", "-d", "--force", "--quiet"], &[])?;
        run_git(dir, &bin_dir, &["switch", &to], &[])?;
        run_git(dir, &bin_dir, &["branch", "-D", &branch], &[]).map(|_| ())
    })
    .await
}

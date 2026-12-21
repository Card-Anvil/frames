//! Putting the open folder on GitHub, and cloning a repository from it. GitHub's API is asked over
//! HTTPS with the saved token; Git is given the same token in its environment
//! (`frame_studio_core::publish::git_auth_env`), never on its command line.

use std::path::{Path, PathBuf};
use std::process::Output;
use std::sync::Arc;

use frame_studio_core::github::is_granted;
use frame_studio_core::publish::{
    NewGitHubRepo, PublishedRepo, git_auth_env, new_repo_url, noreply_email, parse_github_repo, repo_name_problem,
};
use tauri::State;

use crate::git::git;
use crate::github::{granted_repos, saved_token, user_for};
use crate::sidecar::Sidecar;

/// The saved token, or the sentence that says to sign in.
pub(crate) async fn token() -> Result<String, String> {
    saved_token()
        .await?
        .ok_or_else(|| "Sign in to GitHub first, from the setup.".into())
}

/// Runs `git args` in `dir`, with the sidecar's `node` and `pnpm` first on the path for the
/// repository's hooks, and `env` besides. Fails with Git's own words.
pub(crate) fn run_git(dir: &Path, bin_dir: &str, args: &[&str], env: &[(String, String)]) -> Result<Output, String> {
    let path = std::env::var_os("PATH").unwrap_or_default();
    let mut paths = vec![PathBuf::from(bin_dir)];
    paths.extend(std::env::split_paths(&path));
    let joined = std::env::join_paths(paths).map_err(|error| error.to_string())?;
    let output = git()
        .args(args)
        .current_dir(dir)
        .env("PATH", joined)
        .envs(env.iter().map(|(key, value)| (key.as_str(), value.as_str())))
        .output()
        .map_err(|error| format!("couldn't run Git: {error}"))?;
    if output.status.success() {
        Ok(output)
    } else {
        // A hook's complaint may be on either stream: lint-staged writes to both.
        let said = [&output.stderr, &output.stdout]
            .iter()
            .map(|stream| String::from_utf8_lossy(stream).trim().to_owned())
            .filter(|text| !text.is_empty())
            .collect::<Vec<_>>()
            .join("\n");
        Err(format!("git {} failed: {said}", args[0]))
    }
}

/// Someone who never set up Git commits as their GitHub account, with its private address: the
/// variables that say so, or none when Git already knows who they are.
pub(crate) fn identity_env(dir: &Path, bin_dir: &str, name: &str, email: &str) -> Vec<(String, String)> {
    if run_git(dir, bin_dir, &["config", "user.email"], &[]).is_ok() {
        return vec![];
    }
    vec![
        ("GIT_AUTHOR_NAME".to_owned(), name.to_owned()),
        ("GIT_AUTHOR_EMAIL".to_owned(), email.to_owned()),
        ("GIT_COMMITTER_NAME".to_owned(), name.to_owned()),
        ("GIT_COMMITTER_EMAIL".to_owned(), email.to_owned()),
    ]
}

/// The URL of `dir`'s `origin`, if it has one: a folder already on GitHub has nothing to publish.
#[tauri::command]
pub async fn git_remote(dir: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let output = git()
            .args(["remote", "get-url", "origin"])
            .current_dir(&dir)
            .output()
            .map_err(|error| format!("couldn't run Git: {error}"))?;
        Ok(output
            .status
            .success()
            .then(|| String::from_utf8_lossy(&output.stdout).trim().to_owned())
            .filter(|url| !url.is_empty()))
    })
    .await
    .map_err(|error| error.to_string())?
}

/// GitHub's page for making `repo`, filled in: Frame Studio can't make one itself.
#[tauri::command]
pub fn github_new_repo_url(repo: NewGitHubRepo) -> Result<String, String> {
    if let Some(problem) = repo_name_problem(&repo.name) {
        return Err(problem);
    }
    Ok(new_repo_url(&repo))
}

/// Commits everything in `dir` as the first commit, and pushes it to `main` of `repo`, which the
/// user made on GitHub (`github_new_repo_url`) and gave Frame Studio.
#[tauri::command]
pub async fn github_publish(
    dir: String,
    repo: NewGitHubRepo,
    sidecar: State<'_, Arc<Sidecar>>,
) -> Result<PublishedRepo, String> {
    if let Some(problem) = repo_name_problem(&repo.name) {
        return Err(problem);
    }
    if git_remote(dir.clone()).await?.is_some() {
        return Err("This repository is already on GitHub.".into());
    }
    let token = token().await?;
    let user = user_for(&token)
        .await?
        .ok_or("GitHub no longer accepts your sign-in. Sign in again, from the setup.")?;
    if !is_granted(&granted_repos(&token).await?, &user.login, &repo.name) {
        return Err(format!(
            "Frame Studio can't reach {}/{} yet. Make it on GitHub, then give Frame Studio access to it.",
            user.login, repo.name
        ));
    }
    let published = PublishedRepo {
        owner: user.login.clone(),
        name: repo.name.clone(),
        html_url: format!("https://github.com/{}/{}", user.login, repo.name),
    };
    let clone_url = format!("{}.git", published.html_url);

    let bin_dir = {
        let sidecar = Arc::clone(&sidecar);
        tauri::async_runtime::spawn_blocking(move || sidecar.wait_ready())
            .await
            .map_err(|error| error.to_string())??
            .bin_dir
    };
    let email = noreply_email(user.id, &user.login);
    let name = user
        .name
        .clone()
        .filter(|name| !name.is_empty())
        .unwrap_or(user.login.clone());
    tauri::async_runtime::spawn_blocking(move || {
        let dir = Path::new(&dir);
        if run_git(dir, &bin_dir, &["rev-parse", "--git-dir"], &[]).is_err() {
            run_git(dir, &bin_dir, &["init", "--initial-branch=main"], &[])?;
        }
        let identity = identity_env(dir, &bin_dir, &name, &email);
        run_git(dir, &bin_dir, &["add", "--all"], &[])?;
        run_git(
            dir,
            &bin_dir,
            &["commit", "--message", "Create the frames repository"],
            &identity,
        )?;
        run_git(dir, &bin_dir, &["branch", "--move", "main"], &[])?;
        run_git(dir, &bin_dir, &["remote", "add", "origin", &clone_url], &[])?;
        run_git(
            dir,
            &bin_dir,
            &["push", "--set-upstream", "origin", "main"],
            &git_auth_env(&token),
        )?;
        Ok::<_, String>(())
    })
    .await
    .map_err(|error| error.to_string())??;
    Ok(published)
}

/// Clones `source` (a GitHub URL, or `owner/name`) into a new folder under `parent`, named for
/// the repository, and says where.
#[tauri::command]
pub async fn github_clone(source: String, parent: String, sidecar: State<'_, Arc<Sidecar>>) -> Result<String, String> {
    let (owner, name) = parse_github_repo(&source)
        .ok_or("That isn't a GitHub repository: paste its address, like github.com/you/frames.")?;
    let target = Path::new(&parent).join(&name);
    if target.exists() {
        return Err(format!("There's already a folder at {}.", target.display()));
    }
    // A private repository needs the token; a public one doesn't, so signing in is optional.
    let env = saved_token()
        .await?
        .map(|token| git_auth_env(&token))
        .unwrap_or_default();
    let bin_dir = {
        let sidecar = Arc::clone(&sidecar);
        tauri::async_runtime::spawn_blocking(move || sidecar.wait_ready())
            .await
            .map_err(|error| error.to_string())??
            .bin_dir
    };
    let url = format!("https://github.com/{owner}/{name}.git");
    let target_text = target.to_string_lossy().into_owned();
    tauri::async_runtime::spawn_blocking(move || {
        run_git(Path::new(&parent), &bin_dir, &["clone", &url, &target_text], &env)
    })
    .await
    .map_err(|error| error.to_string())??;
    Ok(target.to_string_lossy().into_owned())
}

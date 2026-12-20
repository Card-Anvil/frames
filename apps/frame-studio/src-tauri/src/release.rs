//! Releasing the open repository: what its latest release holds, running its `release.yml`, and
//! following that run. GitHub's API is asked with the saved token.

use frame_studio_core::publish::parse_github_repo;
use frame_studio_core::release::{
    Bump, GitHubPull, GitHubRelease, PullRequest, ReleaseRun, ReleaseStatus, ReleaseSummary, WorkflowRuns,
    dependabot_pulls, gallery_issue_url, index_frames,
};
use reqwest::header::{ACCEPT, AUTHORIZATION};
use reqwest::{RequestBuilder, StatusCode};
use serde::Deserialize;

use crate::github::client;
use crate::publish::{git_remote, token};

const API: &str = "https://api.github.com";
const WORKFLOW: &str = "release.yml";

/// The repository `dir` pushes to on GitHub.
async fn github_repo(dir: &str) -> Result<(String, String), String> {
    let remote = git_remote(dir.to_owned())
        .await?
        .ok_or("This repository isn't on GitHub yet: publish it first.")?;
    parse_github_repo(&remote).ok_or_else(|| format!("{remote} isn't a GitHub repository."))
}

fn authed(request: RequestBuilder, token: &str) -> RequestBuilder {
    request
        .header(ACCEPT, "application/vnd.github+json")
        .header(AUTHORIZATION, format!("Bearer {token}"))
}

/// GETs `path` from GitHub's API: its answer, or None when there's nothing there.
async fn get_json<T: for<'de> Deserialize<'de>>(path: &str, token: &str) -> Result<Option<T>, String> {
    let response = authed(client()?.get(format!("{API}{path}")), token)
        .send()
        .await
        .map_err(|error| format!("couldn't reach GitHub: {error}"))?;
    if response.status() == StatusCode::NOT_FOUND {
        return Ok(None);
    }
    let response = response.error_for_status().map_err(|error| error.to_string())?;
    response.json().await.map(Some).map_err(|error| error.to_string())
}

#[derive(Deserialize)]
struct Repository {
    html_url: String,
    default_branch: String,
}

/// Downloads a release asset's text through the API, which works for a private repository too.
async fn asset_text(url: &str, token: &str) -> Result<String, String> {
    client()?
        .get(url)
        .header(ACCEPT, "application/octet-stream")
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|error| error.to_string())?
        .text()
        .await
        .map_err(|error| error.to_string())
}

/// The open repository on GitHub: its latest release and what that lists, and the newest run of
/// its `release.yml`.
#[tauri::command]
pub async fn github_release_status(dir: String) -> Result<ReleaseStatus, String> {
    let (owner, name) = github_repo(&dir).await?;
    let token = token().await?;
    let base = format!("/repos/{owner}/{name}");
    let repository: Repository = get_json(&base, &token)
        .await?
        .ok_or("GitHub can't find this repository, or your sign-in can't see it.")?;

    let latest = match get_json::<GitHubRelease>(&format!("{base}/releases/latest"), &token).await? {
        Some(release) => {
            let index = release.assets.iter().find(|asset| asset.name == "frame-index.json");
            let frames = match index {
                // An index that won't download only costs the suggested bump its evidence.
                Some(asset) => asset_text(&asset.url, &token)
                    .await
                    .map(|text| index_frames(&text))
                    .unwrap_or_default(),
                None => vec![],
            };
            Some(ReleaseSummary {
                tag: release.tag_name,
                html_url: release.html_url,
                published_at: release.published_at,
                has_index: index.is_some(),
                frames,
            })
        }
        None => None,
    };

    let workflow = format!("{base}/actions/workflows/{WORKFLOW}");
    let has_workflow = get_json::<serde_json::Value>(&workflow, &token).await?.is_some();
    let run = if has_workflow {
        get_json::<WorkflowRuns>(&format!("{workflow}/runs?event=workflow_dispatch&per_page=1"), &token)
            .await?
            .and_then(|runs| runs.workflow_runs.into_iter().next())
            .map(ReleaseRun::from)
    } else {
        None
    };

    Ok(ReleaseStatus {
        owner,
        name,
        html_url: repository.html_url,
        default_branch: repository.default_branch,
        latest,
        run,
        has_workflow,
    })
}

/// Runs the repository's `release.yml` on its default branch, raising the version by `bump`, with
/// `notes` at the top of the release. GitHub starts the run a moment later.
#[tauri::command]
pub async fn github_release(dir: String, bump: Bump, notes: String) -> Result<(), String> {
    let (owner, name) = github_repo(&dir).await?;
    let token = token().await?;
    let repository: Repository = get_json(&format!("/repos/{owner}/{name}"), &token)
        .await?
        .ok_or("GitHub can't find this repository, or your sign-in can't see it.")?;
    let response = authed(
        client()?.post(format!(
            "{API}/repos/{owner}/{name}/actions/workflows/{WORKFLOW}/dispatches"
        )),
        &token,
    )
    .json(&serde_json::json!({
        "ref": repository.default_branch,
        "inputs": { "bump": bump.as_str(), "notes": notes.trim() },
    }))
    .send()
    .await
    .map_err(|error| format!("couldn't reach GitHub: {error}"))?;
    match response.status() {
        status if status.is_success() => Ok(()),
        StatusCode::NOT_FOUND => Err(format!(
            "{owner}/{name} has no {WORKFLOW}, or your sign-in can't run it. Update the repository from the Updates panel."
        )),
        StatusCode::FORBIDDEN => Err("Your sign-in isn't allowed to run this repository's workflows.".into()),
        status => {
            let said = response.text().await.unwrap_or_default();
            Err(format!("GitHub refused to start the release ({status}): {said}"))
        }
    }
}

/// The gallery's "List my frames" form, filled in for the open repository.
#[tauri::command]
pub async fn gallery_listing_url(dir: String) -> Result<String, String> {
    let (owner, name) = github_repo(&dir).await?;
    Ok(gallery_issue_url(&owner, &name))
}

/// Dependabot's open pull requests on the repository: updates GitHub proposes on its own.
#[tauri::command]
pub async fn github_dependabot_pulls(dir: String) -> Result<Vec<PullRequest>, String> {
    let (owner, name) = github_repo(&dir).await?;
    let token = token().await?;
    let pulls: Vec<GitHubPull> = get_json(&format!("/repos/{owner}/{name}/pulls?state=open&per_page=100"), &token)
        .await?
        .unwrap_or_default();
    Ok(dependabot_pulls(pulls))
}

/// Opens a pull request from `branch` into the repository's default branch; resolves to its page.
#[tauri::command]
pub async fn github_open_pull(dir: String, branch: String, title: String, body: String) -> Result<String, String> {
    let (owner, name) = github_repo(&dir).await?;
    let token = token().await?;
    let repository: Repository = get_json(&format!("/repos/{owner}/{name}"), &token)
        .await?
        .ok_or("GitHub can't find this repository, or your sign-in can't see it.")?;
    #[derive(Deserialize)]
    struct Created {
        html_url: String,
    }
    let response = authed(client()?.post(format!("{API}/repos/{owner}/{name}/pulls")), &token)
        .json(&serde_json::json!({
            "title": title,
            "head": branch,
            "base": repository.default_branch,
            "body": body,
        }))
        .send()
        .await
        .map_err(|error| format!("couldn't reach GitHub: {error}"))?;
    if !response.status().is_success() {
        let status = response.status();
        let said = response.text().await.unwrap_or_default();
        return Err(format!("GitHub refused the pull request ({status}): {said}"));
    }
    let created: Created = response.json().await.map_err(|error| error.to_string())?;
    Ok(created.html_url)
}

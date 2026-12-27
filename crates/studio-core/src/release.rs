//! Releasing a frames repository: its `release.yml` run on GitHub, what its latest release holds,
//! and listing it in the gallery.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How much a release raises the version, as `release.yml`'s `bump` input takes it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Bump {
    Patch,
    Minor,
    Major,
}

impl Bump {
    pub fn as_str(self) -> &'static str {
        match self {
            Bump::Patch => "patch",
            Bump::Minor => "minor",
            Bump::Major => "major",
        }
    }
}

/// A frame as a release's `frame-index.json` lists it: the parts a bump is suggested from.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReleasedFrame {
    pub id: String,
    pub layouts: Vec<String>,
    /// The other frames in its bundle. Left out by an index from before there were any.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[ts(as = "Option<Vec<ReleasedVariant>>", optional)]
    pub variants: Vec<ReleasedVariant>,
}

/// A frame listed as one of its own that comes in another's bundle.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReleasedVariant {
    pub key: String,
    pub layouts: Vec<String>,
}

/// A release on GitHub.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReleaseSummary {
    pub tag: String,
    pub html_url: String,
    pub published_at: Option<String>,
    /// Whether it carries `frame-index.json`, which is what Card Anvil and the gallery read.
    pub has_index: bool,
    /// The frames its index lists; empty when it has none, or it couldn't be read.
    pub frames: Vec<ReleasedFrame>,
}

/// A run of `release.yml`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReleaseRun {
    // Serialized as a JSON number; run ids are far below 2^53.
    #[ts(type = "number")]
    pub id: u64,
    /// `queued`, `in_progress` or `completed`, among others GitHub may add.
    pub status: String,
    /// When completed: `success`, `failure`, `cancelled` and the like.
    pub conclusion: Option<String>,
    pub html_url: String,
    pub created_at: String,
}

/// The open repository on GitHub, as the release panel sees it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReleaseStatus {
    pub owner: String,
    pub name: String,
    pub html_url: String,
    pub default_branch: String,
    /// None before its first release.
    pub latest: Option<ReleaseSummary>,
    /// The newest run of `release.yml` someone started, if any.
    pub run: Option<ReleaseRun>,
    /// Whether the repository has `release.yml` at all; one made by Frame Studio does.
    pub has_workflow: bool,
}

/// An open pull request, as the Updates panel lists it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequest {
    pub number: u32,
    pub title: String,
    pub html_url: String,
    pub author: String,
}

/// A pull request as GitHub writes it.
#[derive(Debug, Clone, Deserialize)]
pub struct GitHubPull {
    pub number: u32,
    pub title: String,
    pub html_url: String,
    pub user: GitHubLogin,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GitHubLogin {
    pub login: String,
}

impl From<GitHubPull> for PullRequest {
    fn from(pull: GitHubPull) -> Self {
        PullRequest {
            number: pull.number,
            title: pull.title,
            html_url: pull.html_url,
            author: pull.user.login,
        }
    }
}

/// Dependabot's pull requests among `pulls`: the updates GitHub proposes for the repository.
pub fn dependabot_pulls(pulls: Vec<GitHubPull>) -> Vec<PullRequest> {
    pulls
        .into_iter()
        .filter(|pull| pull.user.login == "dependabot[bot]")
        .map(PullRequest::from)
        .collect()
}

/// A branch name for an update made on `date` (`YYYY-MM-DD`).
pub fn update_branch(date: &str) -> String {
    format!("update/{date}")
}

/// GitHub's release, the parts the app uses.
#[derive(Debug, Clone, Deserialize)]
pub struct GitHubRelease {
    pub tag_name: String,
    pub html_url: String,
    pub published_at: Option<String>,
    #[serde(default)]
    pub assets: Vec<GitHubAsset>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GitHubAsset {
    pub name: String,
    /// The API's address for it, which downloads it from a private repository too.
    pub url: String,
}

/// GitHub's list of a workflow's runs.
#[derive(Debug, Clone, Deserialize)]
pub struct WorkflowRuns {
    pub workflow_runs: Vec<GitHubRun>,
}

/// A run as GitHub writes it.
#[derive(Debug, Clone, Deserialize)]
pub struct GitHubRun {
    pub id: u64,
    pub status: String,
    pub conclusion: Option<String>,
    pub html_url: String,
    pub created_at: String,
}

impl From<GitHubRun> for ReleaseRun {
    fn from(run: GitHubRun) -> Self {
        ReleaseRun {
            id: run.id,
            status: run.status,
            conclusion: run.conclusion,
            html_url: run.html_url,
            created_at: run.created_at,
        }
    }
}

/// The frames a `frame-index.json` lists, or none when it isn't one.
pub fn index_frames(index: &str) -> Vec<ReleasedFrame> {
    #[derive(Deserialize)]
    struct Index {
        frames: Vec<ReleasedFrame>,
    }
    serde_json::from_str::<Index>(index)
        .map(|index| index.frames)
        .unwrap_or_default()
}

/// The gallery's "List my frames" form, with the repository filled in.
pub fn gallery_issue_url(owner: &str, name: &str) -> String {
    let repository = format!("https://github.com/{owner}/{name}");
    format!(
        "https://github.com/Card-Anvil/frame-gallery/issues/new?template=list-my-frames.yml&title={}&repository={}",
        encode(&format!("List: {owner}/{name}")),
        encode(&repository)
    )
}

/// Percent-encodes everything but unreserved characters.
fn encode(text: &str) -> String {
    text.bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => (byte as char).to_string(),
            _ => format!("%{byte:02X}"),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_frames_an_index_lists() {
        let index = r#"{"version":"1.2.0","frames":[{"id":"ada/m15","name":"M15","layouts":["normal","saga"],"canvas":{"width":1,"height":1}}]}"#;
        assert_eq!(
            index_frames(index),
            vec![ReleasedFrame {
                id: "ada/m15".into(),
                layouts: vec!["normal".into(), "saga".into()],
                variants: vec![],
            }]
        );
        let index = r#"{"frames":[{"id":"ada/m15","layouts":["normal"],"variants":[{"key":"extended","name":"M15 Extended","layouts":["normal"]}]}]}"#;
        assert_eq!(
            index_frames(index)[0].variants,
            vec![ReleasedVariant {
                key: "extended".into(),
                layouts: vec!["normal".into()],
            }]
        );
        assert!(index_frames("not json").is_empty());
    }

    #[test]
    fn keeps_dependabots_pulls() {
        let pulls: Vec<GitHubPull> = serde_json::from_str(
            r#"[{"number":3,"title":"Bump actions/checkout from 6 to 7","html_url":"https://github.com/a/b/pull/3","user":{"login":"dependabot[bot]"}},{"number":4,"title":"Mine","html_url":"https://github.com/a/b/pull/4","user":{"login":"ada"}}]"#,
        )
        .unwrap();
        let kept = dependabot_pulls(pulls);
        assert_eq!(kept.len(), 1);
        assert_eq!(kept[0].number, 3);
        assert_eq!(kept[0].author, "dependabot[bot]");
        assert_eq!(update_branch("2026-12-20"), "update/2026-12-20");
    }

    #[test]
    fn fills_in_the_gallery_form() {
        assert_eq!(
            gallery_issue_url("ada", "my-frames"),
            "https://github.com/Card-Anvil/frame-gallery/issues/new?template=list-my-frames.yml&title=List%3A%20ada%2Fmy-frames&repository=https%3A%2F%2Fgithub.com%2Fada%2Fmy-frames"
        );
    }

    #[test]
    fn reads_a_run() {
        let runs: WorkflowRuns = serde_json::from_str(
            r#"{"total_count":1,"workflow_runs":[{"id":7,"status":"completed","conclusion":"success","html_url":"https://github.com/a/b/actions/runs/7","created_at":"2026-12-20T10:00:00Z","name":"Release frames"}]}"#,
        )
        .unwrap();
        let run = ReleaseRun::from(runs.workflow_runs[0].clone());
        assert_eq!(run.conclusion.as_deref(), Some("success"));
        assert_eq!(run.html_url, "https://github.com/a/b/actions/runs/7");
        assert_eq!(Bump::Minor.as_str(), "minor");
    }
}

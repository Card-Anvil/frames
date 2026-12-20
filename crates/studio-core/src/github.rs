//! Signing in to GitHub with its device flow: the app shows a short code, the user enters it on
//! github.com, and the app polls until GitHub hands it a token. No secret ships in the app; the
//! client id of Frame Studio's GitHub App is public. What is here is the protocol's reading,
//! without the network, so it can be tested.
//!
//! Frame Studio is a GitHub App, not an OAuth app, so that it reaches only the repositories a user
//! picks when they install it, with only the permissions the app's settings list (contents,
//! workflows, actions and pull requests). Its token is the user's, narrowed to both. It expires
//! after eight hours, and is renewed with a refresh token that lasts six months; a token from the
//! device flow is refreshed without a client secret.
//!
//! <https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app>
//! <https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens>

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Renew a token this many seconds before GitHub says it expires, so a request made with it
/// doesn't land just after.
const REFRESH_EARLY: u64 = 300;

/// GitHub's answer to asking for a device code.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct DeviceCode {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    /// Seconds until the code stops working.
    pub expires_in: u64,
    /// Seconds to wait between polls.
    pub interval: u64,
}

/// The code the user enters, and where: what the window shows while it waits.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SignInCode {
    pub user_code: String,
    pub verification_uri: String,
    /// Seconds until the code stops working.
    pub expires_in: u64,
}

impl From<&DeviceCode> for SignInCode {
    fn from(code: &DeviceCode) -> Self {
        Self {
            user_code: code.user_code.clone(),
            verification_uri: code.verification_uri.clone(),
            expires_in: code.expires_in,
        }
    }
}

/// The token GitHub hands over, and the refresh token that renews it. An app whose tokens don't
/// expire gets neither the refresh token nor the times.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Tokens {
    pub access: String,
    pub refresh: Option<String>,
    /// Seconds until `access` expires.
    pub expires_in: Option<u64>,
    /// Seconds until `refresh` expires.
    pub refresh_expires_in: Option<u64>,
}

/// The tokens as the keychain keeps them, with when each expires as Unix seconds.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SavedTokens {
    pub access: String,
    #[serde(default)]
    pub refresh: Option<String>,
    #[serde(default)]
    pub expires_at: Option<u64>,
    #[serde(default)]
    pub refresh_expires_at: Option<u64>,
}

impl SavedTokens {
    /// `tokens`, received at `now` (Unix seconds).
    pub fn new(tokens: Tokens, now: u64) -> Self {
        Self {
            access: tokens.access,
            refresh: tokens.refresh,
            expires_at: tokens.expires_in.map(|seconds| now + seconds),
            refresh_expires_at: tokens.refresh_expires_in.map(|seconds| now + seconds),
        }
    }

    /// What the keychain holds. Before Frame Studio was a GitHub App it held the bare token, which
    /// never expired: read as that, and GitHub says whether it still works.
    pub fn parse(text: &str) -> Self {
        serde_json::from_str(text).unwrap_or_else(|_| Self {
            access: text.to_owned(),
            refresh: None,
            expires_at: None,
            refresh_expires_at: None,
        })
    }

    pub fn to_text(&self) -> String {
        serde_json::to_string(self).expect("tokens serialize")
    }

    /// Whether to renew the token before using it at `now`.
    pub fn needs_refresh(&self, now: u64) -> bool {
        self.expires_at.is_some_and(|at| now + REFRESH_EARLY >= at)
    }

    /// Whether the refresh token can still renew it at `now`.
    pub fn can_refresh(&self, now: u64) -> bool {
        self.refresh.is_some() && self.refresh_expires_at.is_none_or(|at| now < at)
    }
}

/// What one poll for the token came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Poll {
    Token(Tokens),
    /// Not yet approved: poll again after the interval.
    Pending,
    /// Polled too often: poll again after this many seconds.
    SlowDown(u64),
    /// The code ran out before it was approved.
    Expired,
    /// The user said no on github.com.
    Denied,
    /// Anything else, in GitHub's words.
    Failed(String),
}

#[derive(Deserialize)]
struct TokenAnswer {
    access_token: Option<String>,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    refresh_token_expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
    interval: Option<u64>,
}

/// Reads GitHub's answer to a poll. GitHub answers 200 with an `error` while it waits.
pub fn read_poll(body: &str) -> Poll {
    let Ok(answer) = serde_json::from_str::<TokenAnswer>(body) else {
        return Poll::Failed(format!("GitHub answered something unexpected: {body}"));
    };
    if let Some(access) = answer.access_token.filter(|token| !token.is_empty()) {
        return Poll::Token(Tokens {
            access,
            refresh: answer.refresh_token.filter(|token| !token.is_empty()),
            expires_in: answer.expires_in,
            refresh_expires_in: answer.refresh_token_expires_in,
        });
    }
    match answer.error.as_deref() {
        Some("authorization_pending") => Poll::Pending,
        // GitHub says how long to wait now; five seconds more, if it doesn't.
        Some("slow_down") => Poll::SlowDown(answer.interval.unwrap_or(10)),
        Some("expired_token") => Poll::Expired,
        Some("access_denied") => Poll::Denied,
        Some(error) => Poll::Failed(answer.error_description.unwrap_or_else(|| error.to_owned())),
        None => Poll::Failed("GitHub sent no token".into()),
    }
}

/// Reads GitHub's answer to renewing a token: the new pair, or why not. The old refresh token is
/// spent either way.
pub fn read_refresh(body: &str) -> Result<Tokens, String> {
    match read_poll(body) {
        Poll::Token(tokens) => Ok(tokens),
        Poll::Failed(message) => Err(message),
        _ => Err(format!("GitHub answered something unexpected: {body}")),
    }
}

/// Where a user installs Frame Studio, or changes which repositories it reaches: the app's own
/// page when the build knows its name, else their list of installed apps.
pub fn install_url(app_slug: Option<&str>) -> String {
    match app_slug {
        Some(slug) => format!("https://github.com/apps/{slug}/installations/new"),
        None => "https://github.com/settings/installations".to_owned(),
    }
}

/// GitHub's `GET /user/installations`: where the user has installed Frame Studio.
#[derive(Debug, Clone, Deserialize)]
pub struct Installations {
    pub installations: Vec<Installation>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Installation {
    pub id: u64,
}

/// GitHub's `GET /user/installations/{id}/repositories`, one page of it.
#[derive(Debug, Clone, Deserialize)]
pub struct InstallationRepositories {
    pub total_count: u64,
    pub repositories: Vec<InstalledRepository>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct InstalledRepository {
    pub name: String,
    pub owner: RepositoryOwner,
    pub private: bool,
    pub html_url: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RepositoryOwner {
    pub login: String,
}

/// A repository Frame Studio was given, as the window lists it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AccessibleRepo {
    pub owner: String,
    pub name: String,
    pub private: bool,
    pub html_url: String,
}

impl From<InstalledRepository> for AccessibleRepo {
    fn from(repo: InstalledRepository) -> Self {
        Self {
            owner: repo.owner.login,
            name: repo.name,
            private: repo.private,
            html_url: repo.html_url,
        }
    }
}

/// Whether Frame Studio can work on the open repository's GitHub copy.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RepoAccess {
    /// `owner/name`; none when the repository isn't on GitHub.
    pub repo: Option<String>,
    /// False when no one is signed in: then nothing is known.
    pub signed_in: bool,
    /// Whether the user gave Frame Studio this repository when they installed it.
    pub granted: bool,
    /// Where to give it.
    pub install_url: String,
}

/// Whether `owner/name` is among `repos`, as GitHub compares names: without case.
pub fn is_granted(repos: &[AccessibleRepo], owner: &str, name: &str) -> bool {
    repos
        .iter()
        .any(|repo| repo.owner.eq_ignore_ascii_case(owner) && repo.name.eq_ignore_ascii_case(name))
}

/// GitHub's `GET /user`, the parts the app keeps.
#[derive(Debug, Clone, Deserialize)]
pub struct GitHubUser {
    pub id: u64,
    pub login: String,
    #[serde(default)]
    pub name: Option<String>,
    pub avatar_url: String,
}

/// The signed-in GitHub account, as the window shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitHubAccount {
    pub login: String,
    pub name: Option<String>,
    pub avatar_url: String,
}

impl From<GitHubUser> for GitHubAccount {
    fn from(user: GitHubUser) -> Self {
        Self {
            login: user.login,
            name: user.name.filter(|name| !name.is_empty()),
            avatar_url: user.avatar_url,
        }
    }
}

/// Whether this build can sign in to GitHub, and who is signed in.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitHubStatus {
    /// False in a build made without the GitHub App's client id, such as a development build.
    pub available: bool,
    pub account: Option<GitHubAccount>,
    /// Where to choose the repositories Frame Studio reaches.
    pub install_url: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_device_code() {
        let code: DeviceCode = serde_json::from_str(
            r#"{"device_code":"d","user_code":"WDJB-MJHT","verification_uri":"https://github.com/login/device","expires_in":899,"interval":5}"#,
        )
        .unwrap();
        assert_eq!(
            SignInCode::from(&code),
            SignInCode {
                user_code: "WDJB-MJHT".into(),
                verification_uri: "https://github.com/login/device".into(),
                expires_in: 899,
            }
        );
        assert_eq!(code.interval, 5);
    }

    #[test]
    fn reads_each_poll_answer() {
        assert_eq!(
            read_poll(r#"{"access_token":"gho_x","token_type":"bearer","scope":"repo,workflow"}"#),
            Poll::Token(Tokens {
                access: "gho_x".into(),
                refresh: None,
                expires_in: None,
                refresh_expires_in: None,
            })
        );
        assert_eq!(
            read_poll(
                r#"{"access_token":"ghu_x","expires_in":28800,"refresh_token":"ghr_y","refresh_token_expires_in":15897600,"token_type":"bearer","scope":""}"#
            ),
            Poll::Token(Tokens {
                access: "ghu_x".into(),
                refresh: Some("ghr_y".into()),
                expires_in: Some(28800),
                refresh_expires_in: Some(15_897_600),
            })
        );
        assert_eq!(read_poll(r#"{"error":"authorization_pending"}"#), Poll::Pending);
        assert_eq!(read_poll(r#"{"error":"slow_down","interval":10}"#), Poll::SlowDown(10));
        assert_eq!(read_poll(r#"{"error":"expired_token"}"#), Poll::Expired);
        assert_eq!(read_poll(r#"{"error":"access_denied"}"#), Poll::Denied);
        assert_eq!(
            read_poll(r#"{"error":"incorrect_client_credentials","error_description":"The client_id is not valid."}"#),
            Poll::Failed("The client_id is not valid.".into())
        );
        assert!(matches!(read_poll("<html>"), Poll::Failed(_)));
    }

    #[test]
    fn keeps_and_renews_tokens() {
        let saved = SavedTokens::new(
            Tokens {
                access: "ghu_x".into(),
                refresh: Some("ghr_y".into()),
                expires_in: Some(28800),
                refresh_expires_in: Some(15_897_600),
            },
            1_000,
        );
        assert_eq!(saved.expires_at, Some(29_800));
        assert_eq!(SavedTokens::parse(&saved.to_text()), saved);
        assert!(!saved.needs_refresh(1_000));
        assert!(saved.needs_refresh(29_800 - REFRESH_EARLY));
        assert!(saved.can_refresh(29_800));
        assert!(!saved.can_refresh(1_000 + 15_897_600));
    }

    #[test]
    fn reads_a_token_saved_before_frame_studio_was_a_github_app() {
        let saved = SavedTokens::parse("gho_old");
        assert_eq!(saved.access, "gho_old");
        assert!(!saved.needs_refresh(u64::MAX - REFRESH_EARLY));
        assert!(!saved.can_refresh(0));
    }

    #[test]
    fn reads_a_refusal_to_renew() {
        assert_eq!(
            read_refresh(
                r#"{"error":"bad_refresh_token","error_description":"The refresh token passed is incorrect or expired."}"#
            ),
            Err("The refresh token passed is incorrect or expired.".into())
        );
        assert!(read_refresh(r#"{"access_token":"ghu_z","refresh_token":"ghr_z"}"#).is_ok());
    }

    #[test]
    fn reads_the_repositories_an_installation_reaches() {
        let page: InstallationRepositories = serde_json::from_str(
            r#"{"total_count":1,"repositories":[{"id":1,"name":"Frames","full_name":"Ada/Frames","owner":{"login":"Ada","id":2},"private":true,"html_url":"https://github.com/Ada/Frames"}]}"#,
        )
        .unwrap();
        let repos: Vec<AccessibleRepo> = page.repositories.into_iter().map(AccessibleRepo::from).collect();
        assert!(is_granted(&repos, "ada", "frames"));
        assert!(!is_granted(&repos, "ada", "other"));
        assert!(repos[0].private);
    }

    #[test]
    fn links_to_the_install_page() {
        assert_eq!(
            install_url(Some("frame-studio")),
            "https://github.com/apps/frame-studio/installations/new"
        );
        assert_eq!(install_url(None), "https://github.com/settings/installations");
    }

    #[test]
    fn reads_an_account_without_a_name() {
        let user: GitHubUser = serde_json::from_str(
            r#"{"id":1,"login":"ada","name":null,"avatar_url":"https://avatars.githubusercontent.com/u/1"}"#,
        )
        .unwrap();
        assert_eq!(
            GitHubAccount::from(user),
            GitHubAccount {
                login: "ada".into(),
                name: None,
                avatar_url: "https://avatars.githubusercontent.com/u/1".into(),
            }
        );
    }
}

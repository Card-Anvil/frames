//! Signing in to GitHub with its device flow: the app shows a short code, the user enters it on
//! github.com, and the app polls until GitHub hands it a token. No secret ships in the app; the
//! client id of Frame Studio's OAuth app is public. What is here is the protocol's reading, without
//! the network, so it can be tested.
//!
//! <https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#device-flow>

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// What the token may do: push to the user's repositories, public or private, and change their
/// workflows — a frames repository's release workflow is updated from the app.
pub const SCOPES: &str = "repo workflow";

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

/// What one poll for the token came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Poll {
    Token(String),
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
    error: Option<String>,
    error_description: Option<String>,
    interval: Option<u64>,
}

/// Reads GitHub's answer to a poll. GitHub answers 200 with an `error` while it waits.
pub fn read_poll(body: &str) -> Poll {
    let Ok(answer) = serde_json::from_str::<TokenAnswer>(body) else {
        return Poll::Failed(format!("GitHub answered something unexpected: {body}"));
    };
    if let Some(token) = answer.access_token.filter(|token| !token.is_empty()) {
        return Poll::Token(token);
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
    /// False in a build made without an OAuth app's client id, such as a development build.
    pub available: bool,
    pub account: Option<GitHubAccount>,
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
            Poll::Token("gho_x".into())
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

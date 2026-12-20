//! Signing in to GitHub (the device flow, read in `frame_studio_core::github`), with the token
//! kept in the operating system's keychain: Windows' Credential Manager, macOS's Keychain, or the
//! Secret Service on Linux. The token never reaches the window; what GitHub work the app does
//! with it is done here.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use frame_studio_core::github::{self, DeviceCode, GitHubAccount, GitHubStatus, GitHubUser, Poll, SignInCode};
use reqwest::header::{ACCEPT, AUTHORIZATION};
use tauri::State;

/// Frame Studio's OAuth app, set when a release is built (`FRAME_STUDIO_GITHUB_CLIENT_ID`). A
/// client id is public: the device flow has no secret. An unset Actions variable arrives empty.
const CLIENT_ID: Option<&str> = match option_env!("FRAME_STUDIO_GITHUB_CLIENT_ID") {
    Some(id) if !id.is_empty() => Some(id),
    _ => None,
};
const KEYCHAIN_SERVICE: &str = "io.github.card-anvil.frames.frame-studio";
const KEYCHAIN_USER: &str = "github";
const USER_AGENT: &str = concat!(env!("CARGO_PKG_NAME"), "/", env!("CARGO_PKG_VERSION"));

/// A sign-in under way: its device code, and which attempt it is, so cancelling or starting
/// again stops the poll of the one before.
#[derive(Default)]
pub struct SignIn {
    pending: Mutex<Option<(u64, DeviceCode)>>,
    attempts: Mutex<u64>,
}

pub fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| error.to_string())
}

fn keychain() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_USER).map_err(|error| error.to_string())
}

/// The saved token, if there is one.
pub fn saved_token() -> Result<Option<String>, String> {
    match keychain()?.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(format!("couldn't read the keychain: {error}")),
    }
}

fn forget_token() -> Result<(), String> {
    match keychain()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("couldn't change the keychain: {error}")),
    }
}

/// GitHub's `GET /user` for `token`; `None` if GitHub no longer accepts it (revoked, or expired).
pub async fn user_for(token: &str) -> Result<Option<GitHubUser>, String> {
    let response = client()?
        .get("https://api.github.com/user")
        .header(ACCEPT, "application/vnd.github+json")
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .map_err(|error| format!("couldn't reach GitHub: {error}"))?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Ok(None);
    }
    let response = response.error_for_status().map_err(|error| error.to_string())?;
    response.json().await.map(Some).map_err(|error| error.to_string())
}

/// Who `token` belongs to; `None` if GitHub no longer accepts it.
async fn account_for(token: &str) -> Result<Option<GitHubAccount>, String> {
    Ok(user_for(token).await?.map(GitHubAccount::from))
}

/// Whether this build can sign in, and who is signed in. A token GitHub no longer accepts is
/// forgotten.
#[tauri::command]
pub async fn github_status() -> Result<GitHubStatus, String> {
    let available = CLIENT_ID.is_some();
    let Some(token) = saved_token()? else {
        return Ok(GitHubStatus {
            available,
            account: None,
        });
    };
    let account = account_for(&token).await?;
    if account.is_none() {
        forget_token()?;
    }
    Ok(GitHubStatus { available, account })
}

/// Asks GitHub for a code for the user to enter. `github_sign_in_finish` then waits for them.
#[tauri::command]
pub async fn github_sign_in_start(sign_in: State<'_, SignIn>) -> Result<SignInCode, String> {
    let client_id = CLIENT_ID.ok_or("This build of Frame Studio can't sign in to GitHub.")?;
    let code: DeviceCode = client()?
        .post("https://github.com/login/device/code")
        .header(ACCEPT, "application/json")
        .json(&serde_json::json!({ "client_id": client_id, "scope": github::SCOPES }))
        .send()
        .await
        .map_err(|error| format!("couldn't reach GitHub: {error}"))?
        .error_for_status()
        .map_err(|error| error.to_string())?
        .json()
        .await
        .map_err(|error| error.to_string())?;
    let answer = SignInCode::from(&code);
    let mut attempts = sign_in.attempts.lock().map_err(|error| error.to_string())?;
    *attempts += 1;
    *sign_in.pending.lock().map_err(|error| error.to_string())? = Some((*attempts, code));
    Ok(answer)
}

/// The attempt under way and its code, if it is still `attempt`.
fn current(sign_in: &SignIn, attempt: Option<u64>) -> Result<Option<(u64, DeviceCode)>, String> {
    let pending = sign_in.pending.lock().map_err(|error| error.to_string())?;
    Ok(pending
        .as_ref()
        .filter(|(id, _)| attempt.is_none_or(|attempt| *id == attempt))
        .cloned())
}

/// Waits for the user to approve the code `github_sign_in_start` gave, then saves the token and
/// says who signed in. Fails if they refuse, the code runs out, or the sign-in is cancelled.
#[tauri::command]
pub async fn github_sign_in_finish(sign_in: State<'_, SignIn>) -> Result<GitHubAccount, String> {
    let client_id = CLIENT_ID.ok_or("This build of Frame Studio can't sign in to GitHub.")?;
    let (attempt, code) = current(&sign_in, None)?.ok_or("No sign-in is under way.")?;
    let deadline = Instant::now() + Duration::from_secs(code.expires_in);
    let mut interval = Duration::from_secs(code.interval.max(1));
    let client = client()?;
    loop {
        tokio::time::sleep(interval).await;
        if current(&sign_in, Some(attempt))?.is_none() {
            return Err("The sign-in was cancelled.".into());
        }
        if Instant::now() > deadline {
            return Err("The code ran out before it was entered. Try again.".into());
        }
        let body = client
            .post("https://github.com/login/oauth/access_token")
            .header(ACCEPT, "application/json")
            .json(&serde_json::json!({
                "client_id": client_id,
                "device_code": code.device_code,
                "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
            }))
            .send()
            .await
            .map_err(|error| format!("couldn't reach GitHub: {error}"))?
            .text()
            .await
            .map_err(|error| error.to_string())?;
        match github::read_poll(&body) {
            Poll::Pending => {}
            Poll::SlowDown(seconds) => interval = Duration::from_secs(seconds),
            Poll::Token(token) => {
                *sign_in.pending.lock().map_err(|error| error.to_string())? = None;
                keychain()?
                    .set_password(&token)
                    .map_err(|error| format!("couldn't save to the keychain: {error}"))?;
                return account_for(&token)
                    .await?
                    .ok_or_else(|| "GitHub didn't accept the token it gave.".into());
            }
            Poll::Expired => return Err("The code ran out before it was entered. Try again.".into()),
            Poll::Denied => return Err("The sign-in was declined on GitHub.".into()),
            Poll::Failed(message) => return Err(message),
        }
    }
}

/// Stops waiting for a sign-in.
#[tauri::command]
pub fn github_sign_in_cancel(sign_in: State<'_, SignIn>) -> Result<(), String> {
    *sign_in.pending.lock().map_err(|error| error.to_string())? = None;
    Ok(())
}

/// Forgets the saved token. It stays valid on GitHub until revoked there, under Settings →
/// Applications.
#[tauri::command]
pub fn github_sign_out() -> Result<(), String> {
    forget_token()
}

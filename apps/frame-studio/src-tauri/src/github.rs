//! Signing in to GitHub (the device flow, read in `frame_studio_core::github`), with the token
//! kept in the operating system's keychain: Windows' Credential Manager, macOS's Keychain, or the
//! Secret Service on Linux. The token never reaches the window; what GitHub work the app does
//! with it is done here.

use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use frame_studio_core::github::{
    self, AccessibleRepo, DeviceCode, GitHubAccount, GitHubStatus, GitHubUser, InstallationRepositories, Installations,
    Poll, RepoAccess, SavedTokens, SignInCode,
};
use frame_studio_core::publish::parse_github_repo;
use reqwest::header::{ACCEPT, AUTHORIZATION};
use tauri::State;

/// Frame Studio's GitHub App, set when a release is built (`FRAME_STUDIO_GITHUB_CLIENT_ID`). A
/// client id is public: the device flow has no secret. An unset Actions variable arrives empty.
const CLIENT_ID: Option<&str> = match option_env!("FRAME_STUDIO_GITHUB_CLIENT_ID") {
    Some(id) if !id.is_empty() => Some(id),
    _ => None,
};
/// The app's name in its github.com/apps address (`FRAME_STUDIO_GITHUB_APP_SLUG`), for its
/// install page.
const APP_SLUG: Option<&str> = match option_env!("FRAME_STUDIO_GITHUB_APP_SLUG") {
    Some(slug) if !slug.is_empty() => Some(slug),
    _ => None,
};
/// A refresh token works once: one renewal at a time, so two requests don't both spend it.
static RENEWING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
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

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or_default()
}

fn read_saved() -> Result<Option<SavedTokens>, String> {
    match keychain()?.get_password() {
        Ok(text) => Ok(Some(SavedTokens::parse(&text))),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(format!("couldn't read the keychain: {error}")),
    }
}

fn save(tokens: &SavedTokens) -> Result<(), String> {
    keychain()?
        .set_password(&tokens.to_text())
        .map_err(|error| format!("couldn't save to the keychain: {error}"))
}

/// The saved token, renewed first when it is about to expire. `None` when no one is signed in, or
/// when it can't be renewed: the user signs in again.
pub async fn saved_token() -> Result<Option<String>, String> {
    let Some(saved) = read_saved()? else {
        return Ok(None);
    };
    if !saved.needs_refresh(now()) {
        return Ok(Some(saved.access));
    }
    let _renewing = RENEWING.lock().await;
    // Another request may have renewed it while this one waited.
    let Some(saved) = read_saved()? else {
        return Ok(None);
    };
    if !saved.needs_refresh(now()) {
        return Ok(Some(saved.access));
    }
    let (Some(client_id), Some(refresh)) = (CLIENT_ID, saved.refresh.as_deref().filter(|_| saved.can_refresh(now())))
    else {
        forget_token()?;
        return Ok(None);
    };
    let body = client()?
        .post("https://github.com/login/oauth/access_token")
        .header(ACCEPT, "application/json")
        .json(&serde_json::json!({
            "client_id": client_id,
            "grant_type": "refresh_token",
            "refresh_token": refresh,
        }))
        .send()
        .await
        .map_err(|error| format!("couldn't reach GitHub: {error}"))?
        .text()
        .await
        .map_err(|error| error.to_string())?;
    match github::read_refresh(&body) {
        Ok(tokens) => {
            let renewed = SavedTokens::new(tokens, now());
            save(&renewed)?;
            Ok(Some(renewed.access))
        }
        // Spent, revoked or expired: only signing in again helps.
        Err(_) => {
            forget_token()?;
            Ok(None)
        }
    }
}

/// GET `path` on GitHub's API with `token`.
async fn api_get<T: serde::de::DeserializeOwned>(path: &str, token: &str) -> Result<T, String> {
    client()?
        .get(format!("https://api.github.com{path}"))
        .header(ACCEPT, "application/vnd.github+json")
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .map_err(|error| format!("couldn't reach GitHub: {error}"))?
        .error_for_status()
        .map_err(|error| error.to_string())?
        .json()
        .await
        .map_err(|error| error.to_string())
}

/// Every repository the user gave Frame Studio, across the accounts they installed it on.
pub async fn granted_repos(token: &str) -> Result<Vec<AccessibleRepo>, String> {
    let installations: Installations = api_get("/user/installations?per_page=100", token).await?;
    let mut repos = Vec::new();
    for installation in installations.installations {
        for page in 1.. {
            let found: InstallationRepositories = api_get(
                &format!(
                    "/user/installations/{}/repositories?per_page=100&page={page}",
                    installation.id
                ),
                token,
            )
            .await?;
            let count = found.repositories.len();
            repos.extend(found.repositories.into_iter().map(AccessibleRepo::from));
            if count < 100 || repos.len() as u64 >= found.total_count {
                break;
            }
        }
    }
    repos.sort_by(|a, b| {
        (a.owner.to_lowercase(), a.name.to_lowercase()).cmp(&(b.owner.to_lowercase(), b.name.to_lowercase()))
    });
    Ok(repos)
}

/// The repositories Frame Studio can work on, for the clone dialog.
#[tauri::command]
pub async fn github_repositories() -> Result<Vec<AccessibleRepo>, String> {
    match saved_token().await? {
        Some(token) => granted_repos(&token).await,
        None => Ok(Vec::new()),
    }
}

/// Whether Frame Studio can work on the GitHub copy of the repository in `dir`.
#[tauri::command]
pub async fn github_repo_access(dir: String) -> Result<RepoAccess, String> {
    let install_url = github::install_url(APP_SLUG);
    let remote = crate::publish::git_remote(dir).await?;
    let Some((owner, name)) = remote.as_deref().and_then(parse_github_repo) else {
        return Ok(RepoAccess {
            repo: None,
            signed_in: false,
            granted: false,
            install_url,
        });
    };
    let repo = Some(format!("{owner}/{name}"));
    let Some(token) = saved_token().await? else {
        return Ok(RepoAccess {
            repo,
            signed_in: false,
            granted: false,
            install_url,
        });
    };
    let granted = github::is_granted(&granted_repos(&token).await?, &owner, &name);
    Ok(RepoAccess {
        repo,
        signed_in: true,
        granted,
        install_url,
    })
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
    let install_url = github::install_url(APP_SLUG);
    let Some(token) = saved_token().await? else {
        return Ok(GitHubStatus {
            available,
            account: None,
            install_url,
        });
    };
    let account = account_for(&token).await?;
    if account.is_none() {
        forget_token()?;
    }
    Ok(GitHubStatus {
        available,
        account,
        install_url,
    })
}

/// Asks GitHub for a code for the user to enter. `github_sign_in_finish` then waits for them.
#[tauri::command]
pub async fn github_sign_in_start(sign_in: State<'_, SignIn>) -> Result<SignInCode, String> {
    let client_id = CLIENT_ID.ok_or("This build of Frame Studio can't sign in to GitHub.")?;
    let code: DeviceCode = client()?
        .post("https://github.com/login/device/code")
        .header(ACCEPT, "application/json")
        // A GitHub App takes no scopes: what it may do is set in its settings.
        .json(&serde_json::json!({ "client_id": client_id }))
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
            Poll::Token(tokens) => {
                *sign_in.pending.lock().map_err(|error| error.to_string())? = None;
                let saved = SavedTokens::new(tokens, now());
                save(&saved)?;
                return account_for(&saved.access)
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

/// Forgets the saved token. It stays valid on GitHub until it expires, or is revoked there under
/// Settings → Applications.
#[tauri::command]
pub fn github_sign_out() -> Result<(), String> {
    forget_token()
}

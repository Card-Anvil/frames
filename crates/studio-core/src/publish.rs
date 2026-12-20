//! Putting a frames repository on GitHub, and cloning one: what GitHub is asked, and how Git is
//! given the token, without the network or a process.

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// A repository to make on GitHub for the open folder.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NewGitHubRepo {
    pub name: String,
    pub description: String,
    pub private: bool,
}

/// A repository on GitHub, as the window links to it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PublishedRepo {
    pub owner: String,
    pub name: String,
    pub html_url: String,
}

/// GitHub's answer to making a repository, the parts the app uses.
#[derive(Debug, Clone, Deserialize)]
pub struct CreatedRepo {
    pub name: String,
    pub html_url: String,
    pub clone_url: String,
    pub owner: Owner,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Owner {
    pub login: String,
}

impl From<&CreatedRepo> for PublishedRepo {
    fn from(repo: &CreatedRepo) -> Self {
        Self {
            owner: repo.owner.login.clone(),
            name: repo.name.clone(),
            html_url: repo.html_url.clone(),
        }
    }
}

/// Why GitHub would refuse `name` for a repository, in a sentence for its form; `None` if it
/// wouldn't. GitHub allows letters, digits, `.`, `-` and `_`, up to 100 of them.
pub fn repo_name_problem(name: &str) -> Option<String> {
    if name.is_empty() {
        return Some("Give the repository a name.".into());
    }
    if name.len() > 100 {
        return Some("A repository's name can be 100 characters at most.".into());
    }
    if name == "." || name == ".." {
        return Some(format!("GitHub doesn't allow a repository called {name}."));
    }
    if !name
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
    {
        return Some("Use only letters, digits, dots, dashes and underscores in the name.".into());
    }
    None
}

/// The `owner/name` a clone URL or `owner/name` names, for a GitHub repository; `None` for
/// anything else.
pub fn parse_github_repo(input: &str) -> Option<(String, String)> {
    let trimmed = input.trim().trim_end_matches('/');
    let path = trimmed
        .strip_prefix("https://github.com/")
        .or_else(|| trimmed.strip_prefix("http://github.com/"))
        .or_else(|| trimmed.strip_prefix("git@github.com:"))
        .or_else(|| trimmed.strip_prefix("github.com/"))
        .unwrap_or(trimmed);
    let mut parts = path.split('/');
    let owner = parts.next()?;
    let name = parts.next()?.trim_end_matches(".git");
    if parts.next().is_some() || owner.is_empty() || repo_name_problem(name).is_some() {
        return None;
    }
    Some((owner.to_owned(), name.to_owned()))
}

/// The environment that gives Git `token` for github.com, as an extra header, rather than on its
/// command line where any process could read it. Git reads `GIT_CONFIG_*` from 2.31 on.
pub fn git_auth_env(token: &str) -> Vec<(String, String)> {
    let basic = STANDARD.encode(format!("x-access-token:{token}"));
    vec![
        ("GIT_CONFIG_COUNT".into(), "1".into()),
        ("GIT_CONFIG_KEY_0".into(), "http.https://github.com/.extraheader".into()),
        ("GIT_CONFIG_VALUE_0".into(), format!("AUTHORIZATION: basic {basic}")),
        // A failure to authenticate fails, rather than waiting on a prompt no one sees.
        ("GIT_TERMINAL_PROMPT".into(), "0".into()),
    ]
}

/// The address GitHub keeps private for `login`, for commits made by someone who never set one.
pub fn noreply_email(id: u64, login: &str) -> String {
    format!("{id}+{login}@users.noreply.github.com")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_names_as_github_does() {
        assert_eq!(repo_name_problem("my-card-frames"), None);
        assert_eq!(repo_name_problem("frames.v2_ok"), None);
        assert!(repo_name_problem("").is_some());
        assert!(repo_name_problem("..").is_some());
        assert!(repo_name_problem("my frames").is_some());
        assert!(repo_name_problem(&"a".repeat(101)).is_some());
    }

    #[test]
    fn reads_a_repository_however_it_is_written() {
        let ada = Some(("ada".to_owned(), "frames".to_owned()));
        assert_eq!(parse_github_repo("https://github.com/ada/frames"), ada);
        assert_eq!(parse_github_repo("https://github.com/ada/frames.git"), ada);
        assert_eq!(parse_github_repo("git@github.com:ada/frames.git"), ada);
        assert_eq!(parse_github_repo("ada/frames"), ada);
        assert_eq!(parse_github_repo(" github.com/ada/frames/ "), ada);
        assert_eq!(parse_github_repo("https://github.com/ada"), None);
        assert_eq!(parse_github_repo("https://github.com/ada/frames/tree/main"), None);
    }

    #[test]
    fn hands_git_the_token_in_its_environment() {
        let env = git_auth_env("gho_x");
        assert!(env.contains(&("GIT_CONFIG_COUNT".into(), "1".into())));
        assert!(env.contains(&(
            "GIT_CONFIG_VALUE_0".into(),
            format!("AUTHORIZATION: basic {}", STANDARD.encode("x-access-token:gho_x"))
        )));
    }

    #[test]
    fn makes_the_noreply_address() {
        assert_eq!(noreply_email(42, "ada"), "42+ada@users.noreply.github.com");
    }
}

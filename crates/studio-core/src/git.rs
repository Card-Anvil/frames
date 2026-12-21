//! Git, which Frame Studio runs to clone, commit and push a frames repository. It is the one tool
//! the app doesn't carry: the setup asks for it.

use serde::Serialize;
use ts_rs::TS;

/// Whether Git is installed, and which version.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitStatus {
    /// The version `git --version` gave, such as "2.47.1"; null when there's no Git to run.
    pub version: Option<String>,
}

/// The version in `git --version`'s output: "git version 2.47.1.windows.1" is "2.47.1".
pub fn read_version(output: &str) -> Option<String> {
    let rest = output.trim().strip_prefix("git version ")?;
    let version: Vec<&str> = rest
        .split(['.', ' '])
        .take_while(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_digit()))
        .take(3)
        .collect();
    (!version.is_empty()).then(|| version.join("."))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_version_on_each_platform() {
        assert_eq!(read_version("git version 2.47.1.windows.1\n"), Some("2.47.1".into()));
        assert_eq!(
            read_version("git version 2.39.5 (Apple Git-154)"),
            Some("2.39.5".into())
        );
        assert_eq!(read_version("git version 2.43.0"), Some("2.43.0".into()));
        assert_eq!(read_version("'git' is not recognized"), None);
    }
}

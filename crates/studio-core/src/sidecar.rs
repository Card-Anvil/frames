//! The sidecar: the Node process beside the window that hosts frame-kit's studio and the
//! preview build (`apps/frame-studio/sidecar`). It says where it listens in one line on stdout.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// What starts the sidecar's ready line. Kept in step with `READY_PREFIX` in `sidecar/main.ts`.
pub const READY_PREFIX: &str = "frame-studio-sidecar ready ";

/// Where the sidecar listens, and the token it wants: what the window needs to talk to it.
/// ts-rs writes it to TypeScript for the front end (`pnpm bindings`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SidecarInfo {
    /// On 127.0.0.1.
    pub port: u16,
    /// Sent with every request; without it the sidecar answers 401.
    pub token: String,
    /// The folder the preview build writes to, for Card Anvil's linked folder.
    pub preview_dir: String,
    /// Where the sidecar wrote `node` and `pnpm` shims, for the Git commands the app runs: a
    /// repository's hooks call them.
    pub bin_dir: String,
}

/// The sidecar's address, if `line` is its ready line; `None` for any other output.
pub fn parse_ready_line(line: &str) -> Option<SidecarInfo> {
    let json = line.trim_end().strip_prefix(READY_PREFIX)?;
    serde_json::from_str(json).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_ready_line() {
        let line = "frame-studio-sidecar ready {\"port\":4620,\"token\":\"abc\",\"previewDir\":\"C:/p\",\"binDir\":\"C:/bin\"}\r\n";
        assert_eq!(
            parse_ready_line(line),
            Some(SidecarInfo {
                port: 4620,
                token: "abc".into(),
                preview_dir: "C:/p".into(),
                bin_dir: "C:/bin".into()
            })
        );
    }

    #[test]
    fn ignores_other_output() {
        assert_eq!(parse_ready_line("Watching for changes."), None);
        assert_eq!(parse_ready_line("frame-studio-sidecar ready {not json"), None);
    }

    #[test]
    fn serializes_as_the_front_end_reads_it() {
        let info = SidecarInfo {
            port: 1,
            token: "t".into(),
            preview_dir: "d".into(),
            bin_dir: "b".into(),
        };
        let json = serde_json::to_value(info).unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "port": 1, "token": "t", "previewDir": "d", "binDir": "b" })
        );
    }
}

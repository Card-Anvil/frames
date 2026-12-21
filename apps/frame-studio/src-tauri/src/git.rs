//! Running Git, which the app doesn't carry: the setup checks that it is installed.

use std::process::Command;

use frame_studio_core::git::{GitStatus, read_version};

/// `git` with no console window of its own on Windows.
pub fn git() -> Command {
    // Only Windows has anything to change.
    #[cfg_attr(not(windows), allow(unused_mut))]
    let mut command = Command::new("git");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    command
}

/// Whether Git is installed, and which version.
#[tauri::command]
pub async fn git_status() -> Result<GitStatus, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let version = git()
            .arg("--version")
            .output()
            .ok()
            .filter(|output| output.status.success())
            .and_then(|output| read_version(&String::from_utf8_lossy(&output.stdout)));
        GitStatus { version }
    })
    .await
    .map_err(|error| error.to_string())
}

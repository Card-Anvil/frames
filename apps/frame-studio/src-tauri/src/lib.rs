//! The desktop app: Tauri commands over `frame-studio-core`, and the sidecar that hosts frame-kit.
//! The window only shows what these answer; the work happens in the core and the sidecar.

mod changes;
mod front;
mod git;
mod github;
mod publish;
mod release;
mod sidecar;

use std::sync::Arc;

use sidecar::Sidecar;
use tauri::Manager;

/// Opens the main window from its entry in `tauri.conf.json`, which leaves that to this
/// (`"create": false`), so the window can be shaped in code as it opens.
fn open_main_window(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == "main")
        .ok_or("tauri.conf.json has no main window")?;
    let window = tauri::WebviewWindowBuilder::from_config(app.handle(), config)?;
    // On Windows and Linux the app's header is the title bar; macOS keeps its own, under the
    // header, with the traffic lights over its start. The page learns which before it loads
    // (`appWindow.ts`), rather than guessing from the user agent.
    let frame = if cfg!(target_os = "macos") { "mac" } else { "custom" };
    let window = window
        .decorations(cfg!(target_os = "macos"))
        .initialization_script(format!(
            "Object.defineProperty(window, \"__appWindowFrame\", {{ value: \"{frame}\" }});"
        ));
    #[cfg(target_os = "macos")]
    let window = window.title_bar_style(tauri::TitleBarStyle::Overlay).hidden_title(true);
    window.build()?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());
    #[cfg(desktop)]
    let builder = {
        // Its requests to GitHub name the app and its version, not the plugin.
        const USER_AGENT: &str = concat!(env!("CARGO_PKG_NAME"), "/", env!("CARGO_PKG_VERSION"));
        let updater = tauri_plugin_updater::Builder::new()
            .header("User-Agent", USER_AGENT)
            .expect("the User-Agent is a valid header")
            .build();
        builder.plugin(tauri_plugin_process::init()).plugin(updater)
    };
    // reqwest and the updater both use rustls, and leave choosing its crypto to the app. ring, as
    // the updater picks when none is installed: deprecated in favour of aws-lc-rs, which would
    // need CMake and NASM to build.
    #[allow(deprecated)]
    let _ = rustls::crypto::ring::default_provider().install_default();
    builder
        .manage(Arc::new(Sidecar::new()))
        .manage(github::SignIn::default())
        .setup(|app| {
            // A sidecar that won't start is reported by `sidecar_info`, in the window.
            if let Err(error) = sidecar::start(app.handle()) {
                eprintln!("{error}");
            }
            open_main_window(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            sidecar::sidecar_info,
            front::bring_to_front,
            git::git_status,
            github::github_status,
            github::github_repositories,
            github::github_repo_access,
            github::github_sign_in_start,
            github::github_sign_in_finish,
            github::github_sign_in_cancel,
            github::github_sign_out,
            publish::git_remote,
            publish::github_publish,
            publish::github_new_repo_url,
            publish::github_clone,
            changes::git_changes,
            changes::git_suggest_message,
            changes::git_diff,
            changes::git_stage,
            changes::git_unstage,
            changes::git_discard,
            changes::git_commit,
            changes::git_pull,
            changes::git_push,
            changes::git_branches,
            changes::git_switch_branch,
            changes::git_create_branch,
            changes::git_start_branch,
            changes::git_abandon_branch,
            release::github_release_status,
            release::github_release,
            release::gallery_listing_url,
            release::github_dependabot_pulls,
            release::github_open_pull,
        ])
        .build(tauri::generate_context!())
        .expect("the app failed to start")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                app.state::<Arc<Sidecar>>().stop();
            }
        });
}

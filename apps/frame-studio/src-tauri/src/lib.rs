//! The desktop app: Tauri commands over `frame-studio-core`. The window only shows what these answer; the
//! work happens in the core.

use frame_studio_core::Greeting;

/// Greets `name`. A command converts between the core and the front end, and does nothing else.
#[tauri::command]
fn greet(name: &str) -> Greeting {
    frame_studio_core::greet(name)
}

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
    builder
        .setup(|app| {
            open_main_window(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("the app failed to start");
}

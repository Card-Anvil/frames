//! Bringing the window back once something the user went to their browser for is done: a sign-in
//! approved, or a repository given to Frame Studio on GitHub. Without it they are left in the
//! browser, with nothing to say the app is ready for them.

use tauri::{UserAttentionType, WebviewWindow};

/// Brings `window` to the front, restored if it was minimized. An operating system may refuse to
/// let an app take the focus (Windows can, when another app is in use); the window then asks for
/// attention instead, flashing its taskbar button or bouncing its Dock icon. A window already in
/// front is left as it is: neither call does anything to it.
#[tauri::command]
pub fn bring_to_front(window: WebviewWindow) -> Result<(), String> {
    if window.is_minimized().map_err(|error| error.to_string())? {
        window.unminimize().map_err(|error| error.to_string())?;
    }
    window.set_focus().map_err(|error| error.to_string())?;
    // Ignored by a window that did come to the front.
    window
        .request_user_attention(Some(UserAttentionType::Informational))
        .map_err(|error| error.to_string())
}

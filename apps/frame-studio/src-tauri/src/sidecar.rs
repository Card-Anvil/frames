//! Starts the sidecar (`apps/frame-studio/sidecar`) beside the window, waits for its ready line,
//! and stops it when the app quits. The window asks `sidecar_info` where it listens.

use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;

use frame_studio_core::sidecar::{SidecarInfo, parse_ready_line};
use tauri::{AppHandle, Manager, State};

/// How long the window waits for the sidecar before it says it didn't start.
const READY_TIMEOUT: Duration = Duration::from_secs(60);

enum Status {
    Starting,
    Ready(SidecarInfo),
    Failed(String),
}

/// The running sidecar, kept in Tauri's state.
pub struct Sidecar {
    status: Mutex<Status>,
    changed: Condvar,
    child: Mutex<Option<Child>>,
}

impl Sidecar {
    pub fn new() -> Self {
        Self {
            status: Mutex::new(Status::Starting),
            changed: Condvar::new(),
            child: Mutex::new(None),
        }
    }

    fn settle(&self, status: Status) {
        let mut current = self.status.lock().expect("the sidecar's status lock is poisoned");
        if matches!(*current, Status::Starting) {
            *current = status;
            self.changed.notify_all();
        }
    }

    /// Waits for the sidecar to be ready, up to `READY_TIMEOUT`.
    pub fn wait_ready(&self) -> Result<SidecarInfo, String> {
        let status = self.status.lock().map_err(|error| error.to_string())?;
        let (status, _) = self
            .changed
            .wait_timeout_while(status, READY_TIMEOUT, |status| matches!(status, Status::Starting))
            .map_err(|error| error.to_string())?;
        match &*status {
            Status::Ready(info) => Ok(info.clone()),
            Status::Failed(message) => Err(message.clone()),
            Status::Starting => Err("the sidecar didn't start within a minute".into()),
        }
    }

    /// Stops the sidecar. Closing its stdin is how it is asked; killing it is the fallback.
    pub fn stop(&self) {
        if let Some(mut child) = self.child.lock().expect("the sidecar's child lock is poisoned").take() {
            drop(child.stdin.take());
            if child.wait_timeout_ms(2000).is_none() {
                let _ = child.kill();
            }
        }
    }
}

trait WaitTimeout {
    fn wait_timeout_ms(&mut self, ms: u64) -> Option<std::process::ExitStatus>;
}

impl WaitTimeout for Child {
    fn wait_timeout_ms(&mut self, ms: u64) -> Option<std::process::ExitStatus> {
        let step = Duration::from_millis(50);
        let mut waited = Duration::ZERO;
        while waited < Duration::from_millis(ms) {
            if let Ok(Some(status)) = self.try_wait() {
                return Some(status);
            }
            std::thread::sleep(step);
            waited += step;
        }
        None
    }
}

/// Node and the sidecar's script. In development, the `node` on PATH runs the bundle
/// `pnpm sidecar:build` writes; an installed app carries both as resources.
fn command_for(app: &AppHandle) -> Result<(PathBuf, PathBuf), String> {
    if cfg!(debug_assertions) {
        let script = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../sidecar/dist/main.js");
        return Ok((PathBuf::from("node"), script));
    }
    // On Windows the resource folder comes as a verbatim path (`\\?\C:\…`), and Node fails to
    // run a script named that way.
    let resources = dunce::simplified(&app.path().resource_dir().map_err(|error| error.to_string())?).join("sidecar");
    let node = resources.join(if cfg!(windows) { "node.exe" } else { "node" });
    Ok((node, resources.join("main.js")))
}

/// Starts the sidecar and reads its output on a thread of its own.
pub fn start(app: &AppHandle) -> Result<(), String> {
    let sidecar = app.state::<Arc<Sidecar>>();
    let preview_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("preview");
    std::fs::create_dir_all(&preview_dir).map_err(|error| error.to_string())?;
    let (node, script) = command_for(app)?;

    let mut command = Command::new(&node);
    command
        .arg(&script)
        .arg("--preview-dir")
        .arg(&preview_dir)
        .arg("--bin-dir")
        .arg(preview_dir.with_file_name("bin"))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // No console window of its own.
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = command.spawn().map_err(|error| {
        let message = format!("couldn't start {} {}: {error}", node.display(), script.display());
        sidecar.settle(Status::Failed(message.clone()));
        message
    })?;
    let stdout = child.stdout.take().ok_or("the sidecar has no stdout")?;
    *sidecar.child.lock().expect("the sidecar's child lock is poisoned") = Some(child);

    let app = app.clone();
    std::thread::spawn(move || {
        let sidecar = app.state::<Arc<Sidecar>>();
        for line in BufReader::new(stdout).lines() {
            let Ok(line) = line else { break };
            match parse_ready_line(&line) {
                Some(info) => sidecar.settle(Status::Ready(info)),
                None => eprintln!("[sidecar] {line}"),
            }
        }
        sidecar.settle(Status::Failed("the sidecar stopped before it was ready".into()));
    });
    Ok(())
}

/// Where the sidecar listens, once it does. Waits for it to start, up to a minute, on a thread
/// that may block.
#[tauri::command]
pub async fn sidecar_info(sidecar: State<'_, Arc<Sidecar>>) -> Result<SidecarInfo, String> {
    let sidecar = Arc::clone(&sidecar);
    tauri::async_runtime::spawn_blocking(move || sidecar.wait_ready())
        .await
        .map_err(|error| error.to_string())?
}

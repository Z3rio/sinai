//! The desktop shell: opens the bundled modules and serves the one being read to the web view.

#[cfg(desktop)]
mod adding;
#[cfg(target_os = "android")]
mod android;
#[cfg(desktop)]
mod own_windows;
#[cfg(windows)]
mod snap;
mod sync;
mod updates;
mod voices;
use std::path::{Path, PathBuf};

use bible_service::{NOTEBOOK_FILE, Notes, Service};
use tauri::Manager;
use tauri::ipc::{Invoke, InvokeBody};
use tauri::path::BaseDirectory;

/// The folder of bundled modules, one translation a file.
const MODULES_PATH: &str = "resources/modules";
/// The folder of Bibles the reader added, in the app's own data folder.
const ADDED_MODULES: &str = "modules";

/// The app's identifier before it ran on phones. Its data folder, next to the current one,
/// held the notes of desktop installs from that time.
#[cfg(desktop)]
const EARLIER_IDENTIFIER: &str = "dev.sinai.desktop";

/// Copies the notebook from the data folder of the app's earlier identifier into `folder`, once:
/// only when `folder` has no notebook yet. The earlier folder is left as it was, so nothing is
/// lost if the copy fails half-way; it is then tried again at the next start.
#[cfg(desktop)]
fn carry_over_notes(folder: &Path) {
    let Some(earlier) = folder
        .parent()
        .map(|parent| parent.join(EARLIER_IDENTIFIER))
    else {
        return;
    };
    let notebook = folder.join(NOTEBOOK_FILE);
    if earlier == folder || notebook.exists() || !earlier.join(NOTEBOOK_FILE).is_file() {
        return;
    }
    // The write-ahead log holds the latest changes until SQLite folds them into the file.
    let log = format!("{NOTEBOOK_FILE}-wal");
    let copied = std::fs::create_dir_all(folder)
        .and_then(|()| std::fs::copy(earlier.join(NOTEBOOK_FILE), &notebook))
        .and_then(|_| {
            let earlier_log = earlier.join(&log);
            if earlier_log.is_file() {
                std::fs::copy(earlier_log, folder.join(&log)).map(|_| ())
            } else {
                Ok(())
            }
        });
    if copied.is_err() {
        std::fs::remove_file(&notebook).ok();
        std::fs::remove_file(folder.join(&log)).ok();
    }
}

/// Milliseconds since the Unix epoch, as the notebook records times.
fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| {
            i64::try_from(since.as_millis()).unwrap_or(i64::MAX)
        })
}

/// The notebook file in `folder`, if the notebook opened.
fn notebook_path(folder: &Path, opened: &Notes) -> Option<PathBuf> {
    opened.0.is_ok().then(|| folder.join(NOTEBOOK_FILE))
}

/// Starting a sync and syncing go over the network, which the shell does: the service answers
/// the rest of the commands about sync.
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state to commands by value"
)]
mod commands {
    use bible_core::sync::{Report, Setup, SyncKey};
    use bible_service::Service;
    use bible_service::answers::{SyncStatus, status};
    use serde::Serialize;
    use tauri::State;

    use super::now;
    use super::sync::{Http, Syncing, address, check};

    /// Starts syncing with a server: with a new key, or with the key of another device.
    #[tauri::command(async)]
    pub fn start_sync(
        service: State<'_, Service>,
        server: &str,
        key: Option<&str>,
    ) -> Result<SyncStatus, String> {
        let server = address(server)?;
        let key = match key {
            Some(key) => SyncKey::parse(key).map_err(|_| {
                "That is not a sync key. It has 32 letters and digits, in groups of four."
                    .to_owned()
            })?,
            None => SyncKey::generate().map_err(|error| error.to_string())?,
        };
        check(&server)?;
        service
            .notes
            .notebook()?
            .set_sync_setup(Some(&Setup { server, key }))
            .map_err(|error| error.to_string())?;
        status(&service.notes)
    }

    /// What a sync did, and how things stand after it.
    #[derive(Serialize)]
    pub struct Synced {
        report: Report,
        status: SyncStatus,
    }

    /// Syncs now. Runs away from the main thread, on a connection of its own.
    #[tauri::command(async)]
    pub fn sync_now(
        service: State<'_, Service>,
        syncing: State<'_, Syncing>,
    ) -> Result<Synced, String> {
        let report = {
            let mut guard = syncing.notebook()?;
            let notebook = guard.as_mut().ok_or("Your notes could not be opened.")?;
            let setup = notebook
                .sync_setup()
                .map_err(|error| error.to_string())?
                .ok_or("Sync is off.")?;
            let keys = setup.key.keys();
            let mut http = Http::new(&setup.server, &keys);
            bible_core::sync::sync(notebook, &keys, &mut http, now()).map_err(|error| {
                let text = error.to_string();
                let text = text.strip_prefix("sync failed: ").unwrap_or(&text);
                let mut chars = text.chars();
                chars.next().map_or_else(String::new, |first| {
                    format!(
                        "{}{}.",
                        first.to_uppercase(),
                        chars.as_str().trim_end_matches('.')
                    )
                })
            })?
        };
        Ok(Synced {
            report,
            status: status(&service.notes)?,
        })
    }
}

/// Builds the search index of the module being read on a thread of its own, so it is ready by
/// the first search.
fn warm_index(app: &tauri::AppHandle) {
    let handle = app.clone();
    std::thread::spawn(move || {
        if let Ok(open) = handle.state::<Service>().library.active() {
            let _ready = open.index();
        }
    });
}

/// Answers a command of the service's (`bible-service`) with it, on a thread away from the
/// window's.
fn answer(invoke: Invoke) {
    let command = invoke.message.command().to_owned();
    let args = match invoke.message.payload() {
        InvokeBody::Json(args) => args.clone(),
        InvokeBody::Raw(_) => {
            invoke
                .resolver
                .reject(format!("{command} takes its arguments as JSON."));
            return;
        }
    };
    let app = invoke.message.webview().app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let answer = app.state::<Service>().call(&command, &args, now());
        // A new translation being read wants its search index ready by the first search.
        if command == "use_module" && matches!(answer, Some(Ok(_))) {
            warm_index(&app);
        }
        match answer {
            Some(Ok(value)) => invoke.resolver.resolve(value),
            Some(Err(error)) => invoke.resolver.reject(error),
            None => invoke
                .resolver
                .reject(format!("{command} is not a command.")),
        }
    });
}

/// On a computer, the file picker for adding a Bible, and updates; on Android, reading the
/// bundled modules out of the app package.
fn with_plugins(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_fs::init());
    builder
}

/// The shell's own commands: what needs the network, threads, the reader's files or windows.
fn shell(invoke: Invoke) -> bool {
    let handler: fn(Invoke) -> bool = tauri::generate_handler![
        commands::start_sync,
        commands::sync_now,
        voices::commands::natural_voices,
        voices::commands::download_voice,
        voices::commands::cancel_voice_download,
        voices::commands::remove_voice,
        voices::commands::synthesize,
        updates::updates_here,
        #[cfg(desktop)]
        updates::check_update,
        #[cfg(desktop)]
        updates::install_update,
        #[cfg(desktop)]
        adding::add_bible,
        #[cfg(desktop)]
        own_windows::open_window,
        #[cfg(windows)]
        snap::place_maximise_button,
        #[cfg(desktop)]
        adding::remove_bible
    ];
    handler(invoke)
}

/// Starts the app.
///
/// # Panics
///
/// Panics if Tauri cannot create the app, for example when the web view is missing.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    with_plugins(tauri::Builder::default())
        .setup(|app| {
            let data = app.path().app_data_dir();
            let added = data.as_ref().ok().map(|folder| folder.join(ADDED_MODULES));
            let folder = app.path().resolve(MODULES_PATH, BaseDirectory::Resource);
            #[cfg(target_os = "android")]
            let folder = folder.and_then(|assets| android::unpack(app, &assets));
            let (notes, path) = match data {
                Ok(folder) => {
                    #[cfg(desktop)]
                    carry_over_notes(&folder);
                    let notes = Notes::open(&folder);
                    let path = notebook_path(&folder, &notes);
                    (notes, path)
                }
                Err(error) => (
                    Notes(Err(format!(
                        "The folder for your notes could not be found: {error}."
                    ))),
                    None,
                ),
            };
            app.manage(Service::open(
                folder.as_deref().map_err(ToString::to_string),
                added.as_deref(),
                notes,
            ));
            app.manage(sync::Syncing::new(path));
            app.manage(voices::Voices::new(
                app.path().app_data_dir().ok().as_deref(),
            ));
            warm_index(app.handle());
            Ok(())
        })
        // The service answers most commands; the shell's own go to their handlers.
        .invoke_handler(move |invoke| {
            if bible_service::answers(invoke.message.command()) {
                answer(invoke);
                true
            } else {
                shell(invoke)
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running the app");
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    #[cfg(desktop)]
    #[test]
    fn notes_are_carried_over_from_the_earlier_identifier_once() {
        let dir = std::env::temp_dir().join(format!("sinai-carry-test-{}", now()));
        let earlier = dir.join(EARLIER_IDENTIFIER);
        let current = dir.join("dev.sinai.bible");
        std::fs::create_dir_all(&earlier).ok();
        {
            let notes = Notes::open(&earlier);
            let draft = bible_core::notes::NoteDraft {
                id: None,
                title: Some("A study note".to_owned()),
                body: "Written before the app ran on phones.".to_owned(),
                passage: None,
            };
            notes.notebook().unwrap().save_note(draft, now()).unwrap();
        }

        carry_over_notes(&current);
        let carried = Notes::open(&current);
        assert_eq!(carried.notebook().unwrap().list_notes("").unwrap().len(), 1);

        // A notebook that is already there is never replaced.
        drop(carried);
        std::fs::write(earlier.join(NOTEBOOK_FILE), "not a database at all").ok();
        carry_over_notes(&current);
        assert!(Notes::open(&current).notebook().is_ok());
        std::fs::remove_dir_all(&dir).ok();
    }
}

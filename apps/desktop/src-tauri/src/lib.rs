//! The desktop shell: opens the bundled modules and serves the one being read to the web view.

#[cfg(desktop)]
mod adding;
#[cfg(target_os = "android")]
mod android;
mod download;
mod films;
#[cfg(target_os = "ios")]
mod notices;
#[cfg(desktop)]
mod own_windows;
#[cfg(desktop)]
mod pictures;
#[cfg(windows)]
mod snap;
mod sync;
mod updates;
mod voices;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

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

/// Starting a sync, syncing and deleting what was synced go over the network, which the shell
/// does: the service answers the rest of the commands about sync.
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state to commands by value"
)]
mod commands {
    use bible_service::Service;
    use bible_service::answers::{SyncStatus, status};
    use bible_service::sync::{Synced, delete_synced as delete, start_sync as start, sync};
    use tauri::State;

    use super::now;
    use super::sync::{Https, Syncing};

    /// Starts syncing with a server: with a new key, or with the key of another device.
    #[tauri::command(async)]
    pub fn start_sync(
        service: State<'_, Service>,
        server: &str,
        key: Option<&str>,
    ) -> Result<SyncStatus, String> {
        start(&service.notes, Https::new(), server, key)
    }

    /// Deletes what the server keeps, and stops syncing.
    #[tauri::command(async)]
    pub fn delete_synced(service: State<'_, Service>) -> Result<SyncStatus, String> {
        delete(&service.notes, Https::new())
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
            sync(notebook, Https::new(), now())?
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

/// Set when the setup is done and all that a command needs is in place. The page is up and asking
/// before that on a phone, where Android copies the Bibles out of the app package first.
static READY: OnceLock<()> = OnceLock::new();

/// Does `work` with what the app keeps of kind `S` (the voices, the films) on a thread of its own,
/// once the setup is done: the page can ask before that on a phone. The threads of
/// `command(async)` are shared with whatever waits for the network, such as the look for an
/// update, and a download would hold that up.
async fn apart<S, T, E>(
    app: tauri::AppHandle,
    work: impl FnOnce(&S) -> Result<T, E> + Send + 'static,
) -> Result<T, E>
where
    S: Send + Sync + 'static,
    T: Send + 'static,
    E: From<String> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(move || {
        READY.wait();
        work(&app.state::<S>())
    })
    .await
    .map_err(|error| E::from(error.to_string()))?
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
        READY.wait();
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

/// Everywhere, opening a link in the reader's own browser; on a computer, the file picker for
/// adding a Bible, and updates; on a phone, the address a widget opened the app at; on Android,
/// reading the bundled modules out of the app package.
fn with_plugins(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    let builder = builder.plugin(tauri_plugin_opener::init());
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build());
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_deep_link::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_fs::init());
    builder
}

/// The shell's own commands: what needs the network, threads, the reader's files or windows.
fn shell(invoke: Invoke) -> bool {
    let handler: fn(Invoke) -> bool = tauri::generate_handler![
        commands::start_sync,
        commands::sync_now,
        commands::delete_synced,
        voices::commands::natural_voices,
        voices::commands::download_voice,
        voices::commands::cancel_voice_download,
        voices::commands::remove_voice,
        voices::commands::synthesize,
        films::commands::kept_films,
        films::commands::fetch_film,
        films::commands::cancel_film_fetch,
        films::commands::remove_films,
        films::commands::film_drawing,
        updates::updates_here,
        #[cfg(target_os = "android")]
        android::share,
        #[cfg(target_os = "android")]
        android::share_picture,
        #[cfg(target_os = "ios")]
        notices::reminder_allowed,
        #[cfg(target_os = "ios")]
        notices::ask_reminder,
        #[cfg(target_os = "ios")]
        notices::set_reminder,
        #[cfg(desktop)]
        updates::check_update,
        #[cfg(desktop)]
        updates::install_update,
        #[cfg(desktop)]
        adding::add_bible,
        #[cfg(desktop)]
        own_windows::open_window,
        #[cfg(desktop)]
        pictures::save_picture,
        #[cfg(windows)]
        snap::place_maximise_button,
        #[cfg(desktop)]
        adding::remove_bible
    ];
    handler(invoke)
}

/// The folder what Sinai fetches is kept under: the natural voices and the films. A phone's backup
/// takes the app's own folder, and they can be fetched again, so there they go where a backup does
/// not look.
fn fetched_home(app: &tauri::App) -> tauri::Result<PathBuf> {
    if cfg!(target_os = "ios") {
        return app.path().app_cache_dir();
    }
    let data = app.path().app_data_dir()?;
    Ok(if cfg!(target_os = "android") {
        data.join("no_backup")
    } else {
        data
    })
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
            #[cfg(target_os = "ios")]
            notices::watch(app.handle());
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
            let fetched = fetched_home(app).ok();
            app.manage(voices::Voices::new(fetched.as_deref()));
            app.manage(films::Films::new(fetched.as_deref()));
            READY.set(()).ok();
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

//! Sinai in a browser: the service (`bible-service`) compiled to WebAssembly, for a worker to
//! run (`apps/desktop/src/web/engine.worker.ts`). The worker fetches the module files and hands
//! them in, keeps the reader's notebook between visits, and sends the interface's commands.
//!
//! Every file is kept in memory here: the modules as they were fetched, and the notebook,
//! which the worker saves after each command that writes it.
#![cfg(all(target_arch = "wasm32", target_os = "unknown"))]

use std::path::{Path, PathBuf};

use bible_service::{
    ChapterGuides, Commentaries, Links, Notes, PEOPLE_PLACES_FILE, PeoplePlaces, Service, Themes,
    Words,
};
use sqlite_wasm_rs::vfs::memvfs::MemVfsUtil;
use sqlite_wasm_rs::vfs::transfer::DbTransfer;
use wasm_bindgen::prelude::*;

/// Where the modules sit among SQLite's files in memory.
const FOLDER: &str = "modules";
/// The reader's notebook among them.
const NOTEBOOK: &str = "notes.sqlite";

/// SQLite's files in memory.
fn files() -> Result<MemVfsUtil, String> {
    // SAFETY: a worker is one thread, and SQLite is only ever used on it.
    unsafe {
        sqlite_wasm_rs::sqlite3_initialize();
        MemVfsUtil::get().map_err(|error| error.to_string())
    }
}

fn module_path(name: &str) -> PathBuf {
    Path::new(FOLDER).join(name)
}

/// Takes a module file, as fetched, into memory under its file name.
///
/// # Errors
///
/// When it is not an SQLite file, or one of that name is there already.
#[wasm_bindgen(js_name = importModule)]
pub fn import_module(name: &str, bytes: &[u8]) -> Result<(), String> {
    files()?
        .import_db(&module_path(name).to_string_lossy(), bytes)
        .map_err(|error| format!("{name} could not be read: {error}"))
}

/// Whether `command` writes the notebook, so it should be saved after it.
#[wasm_bindgen]
#[must_use]
pub fn writes(command: &str) -> bool {
    bible_service::WRITES.contains(&command)
}

/// The app, as the browser runs it.
#[wasm_bindgen]
pub struct Engine {
    service: Service,
}

#[wasm_bindgen]
impl Engine {
    /// Opens the translations among the modules named, and the notebook saved on an earlier
    /// visit (empty on the first). A saved notebook that cannot be read is not replaced by a
    /// new one: notes are then unavailable, and nothing is written over it.
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new(modules: Vec<String>, notebook: &[u8]) -> Self {
        let imported = if notebook.is_empty() {
            Ok(())
        } else {
            files().and_then(|files| {
                files
                    .import_db(NOTEBOOK, notebook)
                    .map_err(|error| error.to_string())
            })
        };
        let notes = match imported {
            Ok(()) => Notes::open_file(Path::new(NOTEBOOK)),
            Err(error) => Notes(Err(format!("Your notes could not be read: {error}."))),
        };
        let paths: Vec<(PathBuf, bool)> = modules
            .iter()
            .map(|name| (module_path(name), false))
            .collect();
        Self {
            service: Service::open_files(&paths, Path::new(FOLDER), notes),
        }
    }

    /// Opens the study modules among those named: they come after the translations, so
    /// reading can start before they are fetched.
    #[wasm_bindgen(js_name = openStudy)]
    pub fn open_study(&mut self, modules: Vec<String>) {
        let paths: Vec<PathBuf> = modules.iter().map(|name| module_path(name)).collect();
        let service = &mut self.service;
        service.people = PeoplePlaces::open(&module_path(PEOPLE_PLACES_FILE));
        service.commentaries = Commentaries::open_files(&paths);
        service.links = Links::open_files(&paths);
        service.themes = Themes::open_files(&paths);
        service.words = Words::open_files(&paths);
        service.guides = ChapterGuides::open_files(&paths);
    }

    /// The answer to one of the interface's commands, with its arguments as JSON, at `now`
    /// (milliseconds since the Unix epoch), as JSON.
    ///
    /// # Errors
    ///
    /// The command's own error, or that it is not one the browser can answer.
    pub fn call(&self, command: &str, args: &str, now: i64) -> Result<String, String> {
        let args: serde_json::Value =
            serde_json::from_str(args).map_err(|error| format!("{command}: {error}"))?;
        match self.service.call(command, &args, now) {
            Some(answer) => answer.map(|value| value.to_string()),
            None => Err(format!("{command} is not in Sinai on the web.")),
        }
    }

    /// The notebook as a file, to keep until the next visit.
    ///
    /// # Errors
    ///
    /// When there is no notebook in memory.
    pub fn notebook(&self) -> Result<Vec<u8>, String> {
        files()?
            .export_db(NOTEBOOK)
            .map_err(|error| format!("Your notes could not be saved: {error}."))
    }
}

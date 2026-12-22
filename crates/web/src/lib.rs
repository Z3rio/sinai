//! Sinai in a browser: the service (`bible-service`) compiled to WebAssembly, for a worker to
//! run (`apps/desktop/src/web/engine.worker.ts`). The worker fetches the module files and hands
//! them in, keeps the reader's notebook between visits, and sends the interface's commands.
//!
//! Every file is kept in memory here: the modules as they were fetched, and the notebook,
//! which the worker saves after each command that writes it.
#![cfg(all(target_arch = "wasm32", target_os = "unknown"))]

use std::path::{Path, PathBuf};

use bible_service::answers::status;
use bible_service::sync::{Request, Requests, Synced, delete_synced, start_sync, sync};
use bible_service::{
    ChapterGuides, Commentaries, Links, Notes, PEOPLE_PLACES_FILE, PeoplePlaces, Service, Themes,
    Words,
};
use serde_json::Value;
use sqlite_wasm_rs::vfs::memvfs::MemVfsUtil;
use sqlite_wasm_rs::vfs::transfer::DbTransfer;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
extern "C" {
    /// Sends one of sync's requests and waits for the answer, `{ status, body }` as JSON:
    /// `sinaiRequest` in engine.worker.ts. Throws why, when no answer came.
    #[wasm_bindgen(js_name = sinaiRequest, catch)]
    fn send_request(
        url: &str,
        headers: &str,
        body: Option<String>,
        method: &str,
    ) -> Result<String, JsValue>;
}

/// Sync's requests, sent by the browser.
struct Browser;

impl Requests for Browser {
    fn send(&mut self, request: Request) -> Result<(u16, String), String> {
        let headers = serde_json::to_string(&request.headers).map_err(|error| error.to_string())?;
        let answer = send_request(&request.url, &headers, request.body, request.method).map_err(
            |error| {
                error
                    .as_string()
                    .unwrap_or_else(|| "the sync server could not be reached".to_owned())
            },
        )?;
        let answer: Value = serde_json::from_str(&answer).map_err(|error| error.to_string())?;
        let status = answer["status"]
            .as_u64()
            .and_then(|status| u16::try_from(status).ok())
            .ok_or("the sync server could not be reached")?;
        Ok((
            status,
            answer["body"].as_str().unwrap_or_default().to_owned(),
        ))
    }
}

/// Where the modules sit among the database's files in memory.
const FOLDER: &str = "modules";
/// The reader's notebook among them.
const NOTEBOOK: &str = "notes.sqlite";

/// The database's files in memory.
#[allow(
    unsafe_code,
    reason = "the files are reached through SQLite's own C interface"
)]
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
/// When it is not a database, or one of that name is there already.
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
        || matches!(command, "start_sync" | "sync_now" | "delete_synced")
}

fn json<T: serde::Serialize>(answer: Result<T, String>) -> Result<Value, String> {
    answer.and_then(|value| serde_json::to_value(value).map_err(|error| error.to_string()))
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
    #[allow(
        clippy::needless_pass_by_value,
        reason = "wasm-bindgen hands a list from JavaScript over by value"
    )]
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

    /// Opens more translations, by name: the engine starts with the one being read, and the
    /// others come in after it.
    ///
    /// # Errors
    ///
    /// When one does not open.
    #[wasm_bindgen(js_name = openBibles)]
    #[allow(
        clippy::needless_pass_by_value,
        reason = "wasm-bindgen hands a list from JavaScript over by value"
    )]
    pub fn open_bibles(&self, modules: Vec<String>) -> Result<(), String> {
        for name in &modules {
            self.service.library.add(&module_path(name), false)?;
        }
        Ok(())
    }

    /// Opens the study modules among those named: they come after the translations, so
    /// reading can start before they are fetched.
    #[wasm_bindgen(js_name = openStudy)]
    #[allow(
        clippy::needless_pass_by_value,
        reason = "wasm-bindgen hands a list from JavaScript over by value"
    )]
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
        let args: Value =
            serde_json::from_str(args).map_err(|error| format!("{command}: {error}"))?;
        let notes = &self.service.notes;
        // Sync goes over the network, which the browser does; the service answers the rest.
        let answer = match command {
            "start_sync" => {
                let server = args["server"].as_str().ok_or("server: missing")?;
                json(start_sync(notes, Browser, server, args["key"].as_str()))
            }
            "delete_synced" => json(delete_synced(notes, Browser)),
            "sync_now" => {
                // The notebook is let go before its status is read, which takes it again.
                let report = {
                    let mut notebook = notes.notebook()?;
                    sync(&mut notebook, Browser, now)?
                };
                json(Ok(Synced {
                    report,
                    status: status(notes)?,
                }))
            }
            _ => self
                .service
                .call(command, &args, now)
                .ok_or_else(|| format!("{command} is not in Sinai on the web."))?,
        };
        answer.map(|value| value.to_string())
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

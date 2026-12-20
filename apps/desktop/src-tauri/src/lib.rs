//! The desktop shell: opens the bundled module and serves it to the web view.

use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, OnceLock};

use bible_core::module::Module;
use bible_core::notes::Notebook;
use bible_core::search::SearchIndex;
use tauri::Manager;
use tauri::path::BaseDirectory;

const MODULE_PATH: &str = "resources/modules/kjv.sqlite";
/// The reader's notes and highlights, in the app's own data folder.
const NOTEBOOK_FILE: &str = "notes.sqlite";

/// The reader's notebook, or the reason it could not be opened. Reading goes on without it.
struct Notes(Result<Mutex<Notebook>, String>);

impl Notes {
    fn open(folder: &Path) -> Self {
        let opened = std::fs::create_dir_all(folder)
            .map_err(bible_core::Error::from)
            .and_then(|()| Notebook::open(&folder.join(NOTEBOOK_FILE)))
            .map(Mutex::new)
            .map_err(|error| format!("Your notes could not be opened: {error}."));
        Self(opened)
    }

    fn notebook(&self) -> Result<MutexGuard<'_, Notebook>, String> {
        let notebook = self.0.as_ref().map_err(Clone::clone)?;
        Ok(notebook
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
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

/// The module the app reads from, or the reason it could not be opened.
///
/// A missing or broken module must not stop the window from opening, so the failure is kept
/// and reported by every command instead.
struct Library(Result<Open, String>);

/// A module that opened, and its search index once that has been built.
struct Open {
    path: PathBuf,
    module: Mutex<Module>,
    index: OnceLock<Result<SearchIndex, String>>,
}

impl Library {
    fn open(path: &Path) -> Self {
        if !path.exists() {
            return Self(Err(format!(
                "The Bible module was not found at {}.",
                path.display()
            )));
        }
        Self(
            Module::open(path)
                .map(|module| Open {
                    path: path.to_owned(),
                    module: Mutex::new(module),
                    index: OnceLock::new(),
                })
                .map_err(|error| format!("The Bible module could not be opened: {error}.")),
        )
    }

    fn module(&self) -> Result<MutexGuard<'_, Module>, String> {
        let open = self.0.as_ref().map_err(Clone::clone)?;
        // A poisoned lock only means an earlier command panicked; the connection is still usable.
        Ok(open
            .module
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }

    /// The search index, built on first use. A caller that arrives while another thread is
    /// building it waits for that build instead of starting a second one.
    ///
    /// The build reads through a connection of its own, so chapters keep opening meanwhile.
    fn index(&self) -> Result<&SearchIndex, String> {
        let open = self.0.as_ref().map_err(Clone::clone)?;
        open.index
            .get_or_init(|| {
                Module::open(&open.path)
                    .and_then(|module| SearchIndex::build(&module))
                    .map_err(|error| format!("The search index could not be built: {error}."))
            })
            .as_ref()
            .map_err(Clone::clone)
    }
}

#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state to commands by value"
)]
mod commands {
    use bible_core::module::{Book, Chapter, ModuleInfo};
    use bible_core::notes::{Colour, Highlight, Note, NoteDraft};
    use bible_core::search::SearchResults;
    use serde::Serialize;
    use tauri::State;

    use super::{Library, Notes, now};

    /// What the reader has written in and on a chapter.
    #[derive(Serialize)]
    pub struct ChapterNotes {
        notes: Vec<Note>,
        highlights: Vec<Highlight>,
    }

    #[tauri::command]
    pub fn chapter_notes(
        notes: State<'_, Notes>,
        book: &str,
        chapter: u16,
    ) -> Result<ChapterNotes, String> {
        let notebook = notes.notebook()?;
        let found = |error: bible_core::Error| error.to_string();
        Ok(ChapterNotes {
            notes: notebook.notes_in_chapter(book, chapter).map_err(found)?,
            highlights: notebook.highlights(book, chapter).map_err(found)?,
        })
    }

    #[tauri::command]
    pub fn list_notes(notes: State<'_, Notes>, filter: &str) -> Result<Vec<Note>, String> {
        notes
            .notebook()?
            .list_notes(filter)
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn save_note(notes: State<'_, Notes>, draft: NoteDraft) -> Result<Note, String> {
        notes
            .notebook()?
            .save_note(draft, now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn delete_note(notes: State<'_, Notes>, id: &str) -> Result<(), String> {
        notes
            .notebook()?
            .delete_note(id, now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn set_highlight(
        notes: State<'_, Notes>,
        book: &str,
        chapter: u16,
        from: u16,
        to: u16,
        colour: Option<Colour>,
    ) -> Result<(), String> {
        notes
            .notebook()?
            .set_highlight(book, chapter, from.min(to)..=from.max(to), colour, now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn module_info(library: State<'_, Library>) -> Result<ModuleInfo, String> {
        Ok(library.module()?.info().clone())
    }

    #[tauri::command]
    pub fn list_books(library: State<'_, Library>) -> Result<Vec<Book>, String> {
        library.module()?.books().map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn get_chapter(
        library: State<'_, Library>,
        book: &str,
        chapter: u16,
    ) -> Result<Chapter, String> {
        library
            .module()?
            .chapter(book, chapter)
            .map_err(|error| error.to_string())
    }

    /// The most verses one search hands over at a time.
    const PAGE_LIMIT: usize = 500;

    /// Searches the text. Runs away from the main thread, so a first search that has to wait
    /// for the index never holds up the window.
    #[tauri::command(async)]
    pub fn search(
        library: State<'_, Library>,
        query: String,
        offset: usize,
        limit: usize,
    ) -> Result<SearchResults, String> {
        let index = library.index()?;
        let module = library.module()?;
        index
            .search(&module, &query, offset, limit.min(PAGE_LIMIT))
            .map_err(|error| error.to_string())
    }
}

/// Starts the app.
///
/// # Panics
///
/// Panics if Tauri cannot create the app, for example when the web view is missing.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let library = match app.path().resolve(MODULE_PATH, BaseDirectory::Resource) {
                Ok(path) => Library::open(&path),
                Err(error) => Library(Err(format!(
                    "The Bible module location could not be found: {error}."
                ))),
            };
            app.manage(library);
            let notes = match app.path().app_data_dir() {
                Ok(folder) => Notes::open(&folder),
                Err(error) => Notes(Err(format!(
                    "The folder for your notes could not be found: {error}."
                ))),
            };
            app.manage(notes);
            // Build the search index straight away, so it is ready by the first search.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let _ready = handle.state::<Library>().index();
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::module_info,
            commands::list_books,
            commands::get_chapter,
            commands::search,
            commands::chapter_notes,
            commands::list_notes,
            commands::save_note,
            commands::delete_note,
            commands::set_highlight
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_module_becomes_an_error_for_every_command() {
        let library = Library::open(Path::new("does/not/exist.sqlite"));
        let error = library.module().err();
        assert!(error.is_some_and(|message| message.contains("was not found")));
    }

    #[test]
    fn notes_open_in_a_new_folder_and_a_broken_notebook_is_reported() {
        let dir = std::env::temp_dir().join(format!("sinai-notes-test-{}", now()));
        let notes = Notes::open(&dir.join("nested"));
        assert!(notes.notebook().is_ok());
        std::fs::create_dir_all(dir.join("broken")).ok();
        std::fs::write(
            dir.join("broken").join(NOTEBOOK_FILE),
            "not a database at all",
        )
        .ok();
        let broken = Notes::open(&dir.join("broken"));
        assert!(
            broken
                .notebook()
                .err()
                .is_some_and(|message| message.contains("could not be opened"))
        );
        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_file_that_is_not_a_module_becomes_an_error() {
        let library = Library::open(&Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml"));
        let error = library.module().err();
        assert!(error.is_some_and(|message| message.contains("could not be opened")));
    }
}

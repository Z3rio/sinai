//! The desktop shell: opens the bundled module and serves it to the web view.

use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use bible_core::module::Module;
use tauri::Manager;
use tauri::path::BaseDirectory;

const MODULE_PATH: &str = "resources/modules/kjv.sqlite";

/// The module the app reads from, or the reason it could not be opened.
///
/// A missing or broken module must not stop the window from opening, so the failure is kept
/// and reported by every command instead.
struct Library(Result<Mutex<Module>, String>);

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
                .map(Mutex::new)
                .map_err(|error| format!("The Bible module could not be opened: {error}.")),
        )
    }

    fn module(&self) -> Result<MutexGuard<'_, Module>, String> {
        let module = self.0.as_ref().map_err(Clone::clone)?;
        // A poisoned lock only means an earlier command panicked; the connection is still usable.
        Ok(module
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }
}

#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state to commands by value"
)]
mod commands {
    use bible_core::module::{Book, Chapter, ModuleInfo};
    use tauri::State;

    use super::Library;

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
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::module_info,
            commands::list_books,
            commands::get_chapter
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
    fn a_file_that_is_not_a_module_becomes_an_error() {
        let library = Library::open(&Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml"));
        let error = library.module().err();
        assert!(error.is_some_and(|message| message.contains("could not be opened")));
    }
}

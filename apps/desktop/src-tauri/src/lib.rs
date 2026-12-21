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
use std::sync::{Arc, Mutex, MutexGuard, OnceLock, RwLock};

use bible_core::module::{
    Chapter, Commentary, CrossReferences, Guide, Guides, Kind, Lexicon, Module, ModuleInfo, Topics,
    kind_of,
};
use bible_core::notes::Notebook;
use bible_core::search::SearchIndex;
use bible_core::study::Study;
use bible_core::study::names::TextNames;
use tauri::Manager;
use tauri::path::BaseDirectory;

/// The folder of bundled modules, one translation a file.
const MODULES_PATH: &str = "resources/modules";
/// The folder of Bibles the reader added, in the app's own data folder.
const ADDED_MODULES: &str = "modules";
/// The reader's notes and highlights, in the app's own data folder.
const NOTEBOOK_FILE: &str = "notes.sqlite";
/// The people and places the text names, among the bundled modules.
const PEOPLE_PLACES_FILE: &str = "people-places.sqlite";

/// The people and places, or the reason they could not be opened. Reading goes on without them.
struct PeoplePlaces(Result<Mutex<Study>, String>);

impl PeoplePlaces {
    fn open(path: &Path) -> Self {
        Self(
            Study::open(path)
                .map(Mutex::new)
                .map_err(|error| format!("The people and places could not be opened: {error}.")),
        )
    }

    fn study(&self) -> Result<MutexGuard<'_, Study>, String> {
        let study = self.0.as_ref().map_err(Clone::clone)?;
        Ok(study
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }
}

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

    /// The notebook file, if it opened.
    fn path(folder: &Path, opened: &Self) -> Option<PathBuf> {
        opened.0.is_ok().then(|| folder.join(NOTEBOOK_FILE))
    }

    fn notebook(&self) -> Result<MutexGuard<'_, Notebook>, String> {
        let notebook = self.0.as_ref().map_err(Clone::clone)?;
        Ok(notebook
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }
}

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

/// The modules the app reads from, or the reason none could be opened. One of them is the one
/// being read.
///
/// A missing or broken module must not stop the window from opening, so the failure is kept
/// and reported by every command instead.
struct Library(Result<Shelf, String>);

/// The modules, which grow and shrink as the reader adds and removes Bibles. Each is shared, so
/// a search can go on with a module while the list changes.
struct Shelf {
    modules: RwLock<Vec<Arc<Open>>>,
    active: Mutex<Arc<Open>>,
}

/// A module that opened, and its search index and the names in its text once those have been
/// built.
struct Open {
    path: PathBuf,
    info: ModuleInfo,
    /// The reader added it from a file; it can be removed again.
    added: bool,
    module: Mutex<Module>,
    index: OnceLock<Result<SearchIndex, String>>,
    names: OnceLock<Result<TextNames, String>>,
}

impl Open {
    fn read(path: &Path, added: bool) -> Result<Self, bible_core::Error> {
        let module = Module::open(path)?;
        Ok(Self {
            path: path.to_owned(),
            info: module.info().clone(),
            added,
            module: Mutex::new(module),
            index: OnceLock::new(),
            names: OnceLock::new(),
        })
    }

    fn module(&self) -> MutexGuard<'_, Module> {
        // A poisoned lock only means an earlier command panicked; the connection is still usable.
        self.module
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// The search index, built on first use. A caller that arrives while another thread is
    /// building it waits for that build instead of starting a second.
    ///
    /// The build reads through a connection of its own, so chapters keep opening meanwhile.
    fn index(&self) -> Result<&SearchIndex, String> {
        self.index
            .get_or_init(|| {
                Module::open(&self.path)
                    .and_then(|module| SearchIndex::build(&module))
                    .map_err(|error| format!("The search index could not be built: {error}."))
            })
            .as_ref()
            .map_err(Clone::clone)
    }

    /// The people and places its words name, for a translation without Strong's numbers:
    /// found for the whole text on first use (a fifth of a second for Svenska 1917), through a
    /// connection of its own, as the index is.
    fn names(&self, people: &PeoplePlaces) -> Result<&TextNames, String> {
        self.names
            .get_or_init(|| {
                let study = people.study()?;
                Module::open(&self.path)
                    .and_then(|module| TextNames::find(&study, &module))
                    .map_err(|error| {
                        format!("The people and places in the text could not be found: {error}.")
                    })
            })
            .as_ref()
            .map_err(Clone::clone)
    }
}

/// Opens the modules beside the translations, from the folder of bundled modules: the
/// commentaries, cross-references, guides, and people and places. Without the folder there are
/// none, and the text can still be read.
fn manage_study_modules(app: &tauri::App, folder: Result<&Path, String>) {
    match folder {
        Ok(folder) => {
            app.manage(Commentaries::open(folder));
            app.manage(Links::open(folder));
            app.manage(Words::open(folder));
            app.manage(Themes::open(folder));
            app.manage(ChapterGuides::open(folder));
            app.manage(PeoplePlaces::open(&folder.join(PEOPLE_PLACES_FILE)));
        }
        Err(error) => {
            app.manage(Commentaries(Vec::new()));
            app.manage(Links(None));
            app.manage(Words(None));
            app.manage(Themes(None));
            app.manage(ChapterGuides(Vec::new()));
            app.manage(PeoplePlaces(Err(error)));
        }
    }
}

/// The module files in a folder, in the order of their names.
fn module_files(folder: &Path) -> Vec<PathBuf> {
    let mut paths: Vec<PathBuf> = std::fs::read_dir(folder)
        .map(|entries| {
            entries
                .filter_map(|entry| entry.ok().map(|entry| entry.path()))
                .filter(|path| path.extension().is_some_and(|e| e == "sqlite"))
                .collect()
        })
        .unwrap_or_default();
    paths.sort();
    paths
}

impl Library {
    /// Opens every module in `folder`, then those the reader added in `added`, each in the
    /// order of their file names. Files that do not open are left out, and so is a module whose
    /// id an earlier one already has; with none left, the library is the reason.
    fn open(folder: &Path, added: Option<&Path>) -> Self {
        let mut paths: Vec<(PathBuf, bool)> = module_files(folder)
            .into_iter()
            .map(|path| (path, false))
            .collect();
        if let Some(added) = added {
            paths.extend(module_files(added).into_iter().map(|path| (path, true)));
        }
        Self::open_files(&paths, folder)
    }

    fn open_files(paths: &[(PathBuf, bool)], folder: &Path) -> Self {
        let mut modules: Vec<Arc<Open>> = Vec::new();
        let mut first_problem = None;
        for (path, added) in paths {
            // Commentaries and study modules sit in the same folder; they are not translations.
            if matches!(kind_of(path), Ok(kind) if kind != Kind::Bible) {
                continue;
            }
            match Open::read(path, *added) {
                Ok(open) if modules.iter().any(|known| known.info.id == open.info.id) => {}
                Ok(open) => modules.push(Arc::new(open)),
                Err(error) => {
                    first_problem.get_or_insert_with(|| {
                        format!("The Bible module could not be opened: {error}.")
                    });
                }
            }
        }
        // A new reader starts in the KJV, though other texts sort before it by file name (bsb).
        let first = modules.iter().find(|open| open.info.id == "kjv");
        let Some(first) = first.or(modules.first()).cloned() else {
            return Self(Err(first_problem.unwrap_or_else(|| {
                format!("No Bible module was found in {}.", folder.display())
            })));
        };
        Self(Ok(Shelf {
            modules: RwLock::new(modules),
            active: Mutex::new(first),
        }))
    }

    fn shelf(&self) -> Result<&Shelf, String> {
        self.0.as_ref().map_err(Clone::clone)
    }

    /// Every module, in the order to offer them.
    fn modules(&self) -> Result<Vec<Arc<Open>>, String> {
        Ok(self
            .shelf()?
            .modules
            .read()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone())
    }

    /// The module being read.
    fn active(&self) -> Result<Arc<Open>, String> {
        Ok(self
            .shelf()?
            .active
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone())
    }

    /// Makes the module with this id the one being read.
    fn choose(&self, id: &str) -> Result<(), String> {
        let found = self
            .modules()?
            .into_iter()
            .find(|open| open.info.id == id)
            .ok_or_else(|| format!("There is no module {id}."))?;
        *self
            .shelf()?
            .active
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner) = found;
        Ok(())
    }

    /// Opens a module the reader has just added and puts it at the end of the list.
    #[cfg_attr(
        mobile,
        allow(dead_code, reason = "Bibles are added on the desktop only")
    )]
    fn add(&self, path: &Path) -> Result<ModuleInfo, String> {
        let open = Open::read(path, true)
            .map_err(|error| format!("The new Bible could not be opened: {error}."))?;
        let info = open.info.clone();
        let mut modules = self
            .shelf()?
            .modules
            .write()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if modules.iter().any(|known| known.info.id == info.id) {
            return Err(format!("There is already a Bible with the id {}.", info.id));
        }
        modules.push(Arc::new(open));
        Ok(info)
    }

    /// A chapter of a translation: `module`, or the one being read. An English translation
    /// without section headings in it (the KJV) takes the Berean Standard Bible's; the reader
    /// may hide them (the Headings choice in `appearance.ts`).
    fn chapter(&self, book: &str, chapter: u16, module: Option<&str>) -> Result<Chapter, String> {
        let open = self.open_or_active(module)?;
        let mut found = open
            .module()
            .chapter(book, chapter)
            .map_err(|error| error.to_string())?;
        let english = open.info.language == "en" || open.info.language.starts_with("en-");
        if english
            && open.info.id != HEADINGS_FROM
            && !found.has_section_headings()
            && let Ok(lender) = self.open_or_active(Some(HEADINGS_FROM))
            && let Ok(from) = lender.module().chapter(book, chapter)
        {
            found.borrow_headings(&from);
        }
        Ok(found)
    }

    /// The module with this id, or with none the one being read. A pane of the workspace can
    /// show another translation than the one being read.
    fn open_or_active(&self, id: Option<&str>) -> Result<Arc<Open>, String> {
        match id {
            None => self.active(),
            Some(id) => self
                .modules()?
                .into_iter()
                .find(|open| open.info.id == id)
                .ok_or_else(|| format!("There is no module {id}.")),
        }
    }

    /// Takes a Bible the reader added off the list, and gives its file to delete. The one being
    /// read stays: switch to another first.
    #[cfg_attr(
        mobile,
        allow(dead_code, reason = "Bibles are added on the desktop only")
    )]
    fn remove(&self, id: &str) -> Result<PathBuf, String> {
        if self.active()?.info.id == id {
            return Err("The Bible being read cannot be removed. Switch to another first.".into());
        }
        let mut modules = self
            .shelf()?
            .modules
            .write()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let at = modules
            .iter()
            .position(|open| open.info.id == id)
            .ok_or_else(|| format!("There is no module {id}."))?;
        if !modules[at].added {
            return Err("Only Bibles you added can be removed.".into());
        }
        Ok(modules.remove(at).path.clone())
    }
}

/// The translation whose section headings an English one without any takes.
const HEADINGS_FROM: &str = "bsb";

/// The commentaries the app has, in the order of their file names. One that does not open is
/// left out; the text can be read without it.
struct Commentaries(Vec<(ModuleInfo, Mutex<Commentary>)>);

impl Commentaries {
    fn open(folder: &Path) -> Self {
        let mut paths: Vec<PathBuf> = std::fs::read_dir(folder)
            .map(|entries| {
                entries
                    .filter_map(|entry| entry.ok().map(|entry| entry.path()))
                    .filter(|path| path.extension().is_some_and(|e| e == "sqlite"))
                    .filter(|path| matches!(kind_of(path), Ok(Kind::Commentary)))
                    .collect()
            })
            .unwrap_or_default();
        paths.sort();
        let mut opened: Vec<(ModuleInfo, Mutex<Commentary>)> = Vec::new();
        for commentary in paths.iter().filter_map(|path| Commentary::open(path).ok()) {
            if !opened
                .iter()
                .any(|(info, _)| info.id == commentary.info().id)
            {
                opened.push((commentary.info().clone(), Mutex::new(commentary)));
            }
        }
        Self(opened)
    }

    fn get(&self, id: &str) -> Result<MutexGuard<'_, Commentary>, String> {
        let (_, commentary) = self
            .0
            .iter()
            .find(|(info, _)| info.id == id)
            .ok_or_else(|| format!("There is no commentary {id}."))?;
        Ok(commentary
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }
}

/// The cross-references the app has: the first module of the kind among its modules, if any.
struct Links(Option<(ModuleInfo, Mutex<CrossReferences>)>);

impl Links {
    fn open(folder: &Path) -> Self {
        let opened = module_files(folder)
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::CrossReferences)))
            .find_map(|path| CrossReferences::open(path).ok())
            .map(|links| (links.info().clone(), Mutex::new(links)));
        Self(opened)
    }
}

/// The topical index the app has, to lead from a theme to its verses and from a verse to its
/// themes: the first module of the kind among its modules, if any.
struct Themes(Option<(ModuleInfo, Mutex<Topics>)>);

impl Themes {
    fn open(folder: &Path) -> Self {
        let opened = module_files(folder)
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Topics)))
            .find_map(|path| Topics::open(path).ok())
            .map(|topics| (topics.info().clone(), Mutex::new(topics)));
        Self(opened)
    }

    /// The index, if the app has one.
    fn index(&self) -> Option<(&ModuleInfo, std::sync::MutexGuard<'_, Topics>)> {
        self.0.as_ref().map(|(info, topics)| {
            (
                info,
                topics
                    .lock()
                    .unwrap_or_else(std::sync::PoisonError::into_inner),
            )
        })
    }
}

/// The lexicon the app has, to say what the Hebrew and Greek words behind the text mean: the
/// first module of the kind among its modules, if any.
struct Words(Option<(ModuleInfo, Mutex<Lexicon>)>);

impl Words {
    fn open(folder: &Path) -> Self {
        let opened = module_files(folder)
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Lexicon)))
            .find_map(|path| Lexicon::open(path).ok())
            .map(|lexicon| (lexicon.info().clone(), Mutex::new(lexicon)));
        Self(opened)
    }
}

/// The guides to the chapters the app has, one module a language, in the order of their file
/// names. One that does not open is left out.
struct ChapterGuides(Vec<(ModuleInfo, Mutex<Guides>)>);

/// The language every guide falls back to.
const GUIDE_FALLBACK: &str = "en";

impl ChapterGuides {
    fn open(folder: &Path) -> Self {
        let opened = module_files(folder)
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Guide)))
            .filter_map(|path| Guides::open(path).ok())
            .map(|guides| (guides.info().clone(), Mutex::new(guides)))
            .collect();
        Self(opened)
    }

    /// The guide to a chapter in `language` (a BCP 47 tag; only its language counts, so `sv-FI`
    /// is Swedish), or in English when there is none in that language. With it, the guide
    /// module it comes from.
    fn find(
        &self,
        book: &str,
        chapter: u16,
        language: &str,
    ) -> Result<Option<(ModuleInfo, Guide)>, String> {
        let wanted = language
            .split(['-', '_'])
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase();
        for language in [wanted.as_str(), GUIDE_FALLBACK] {
            for (info, guides) in self.0.iter().filter(|(info, _)| info.language == language) {
                let guides = guides
                    .lock()
                    .unwrap_or_else(std::sync::PoisonError::into_inner);
                if let Some(guide) = guides
                    .chapter(book, chapter)
                    .map_err(|error| error.to_string())?
                {
                    return Ok(Some((info.clone(), guide)));
                }
            }
        }
        Ok(None)
    }
}

#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state to commands by value"
)]
mod commands {
    use bible_core::content::Node;
    use bible_core::content::Reference;
    use bible_core::module::{
        Book, Chapter, CrossReference, Entry, LexiconEntry, ModuleInfo, OutlinePart, Topic,
        TopicMention,
    };
    use bible_core::notes::{
        ChapterMarks, Colour, Favourite, FollowedPlan, Highlight, Note, NoteDraft, ReadChapter,
    };
    use bible_core::plans::Plan;
    use bible_core::search::SearchResults;
    use bible_core::study::names::NamedWord;
    use bible_core::study::{Card, MapPlace, Mention};
    use serde::Serialize;
    use tauri::State;

    use bible_core::sync::{Report, Setup, SyncKey};

    use super::sync::{Http, Syncing, address, check};
    use super::{
        ChapterGuides, Commentaries, Library, Links, Notes, PeoplePlaces, Themes, Words, now,
        warm_index,
    };

    /// A translation as the menu lists it.
    #[derive(Serialize)]
    pub struct Listed {
        #[serde(flatten)]
        info: ModuleInfo,
        /// The reader added it from a file, so it can be removed.
        added: bool,
    }

    /// The guide to a chapter, as the reader is shown it.
    #[derive(Serialize)]
    pub struct ChapterGuide {
        /// The language it is written in.
        language: String,
        /// The guide module's name.
        name: String,
        /// Where the guide comes from, such as "Written for Sinai".
        source: Option<String>,
        /// What it says.
        nodes: Vec<Node>,
    }

    /// The cross-references from a chapter's verses, and the module they come from.
    #[derive(Serialize)]
    pub struct ChapterLinks {
        /// The module, to credit it.
        info: ModuleInfo,
        /// Verse by verse, the most useful first.
        links: Vec<CrossReference>,
    }

    /// Words from the lexicon, and the module they come from.
    #[derive(Serialize)]
    pub struct LexiconEntries {
        /// The module, to credit it.
        info: ModuleInfo,
        /// The entries found, in the order asked.
        entries: Vec<LexiconEntry>,
    }

    /// A commentary's outline of a chapter.
    #[derive(Serialize)]
    pub struct ChapterOutline {
        /// The commentary's name, to credit it.
        name: String,
        /// The parts of the chapter.
        parts: Vec<OutlinePart>,
    }

    /// Whether the notebook syncs, and how it stands.
    #[derive(Serialize)]
    pub struct SyncStatus {
        /// The server's address, when sync is on.
        server: Option<String>,
        /// When the last sync finished.
        last: Option<i64>,
        /// Notes and highlights not sent yet.
        unsent: usize,
    }

    fn status(notes: &Notes) -> Result<SyncStatus, String> {
        let notebook = notes.notebook()?;
        let text = |error: bible_core::Error| error.to_string();
        Ok(SyncStatus {
            server: notebook
                .sync_setup()
                .map_err(text)?
                .map(|setup| setup.server),
            last: notebook.last_synced().map_err(text)?,
            unsent: notebook.unsent().map_err(text)?,
        })
    }

    #[tauri::command]
    pub fn sync_status(notes: State<'_, Notes>) -> Result<SyncStatus, String> {
        status(&notes)
    }

    /// The sync key, to show the reader so they can set up another device.
    #[tauri::command]
    pub fn sync_key(notes: State<'_, Notes>) -> Result<Option<String>, String> {
        Ok(notes
            .notebook()?
            .sync_setup()
            .map_err(|error| error.to_string())?
            .map(|setup| setup.key.text()))
    }

    /// Starts syncing with a server: with a new key, or with the key of another device.
    #[tauri::command(async)]
    pub fn start_sync(
        notes: State<'_, Notes>,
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
        notes
            .notebook()?
            .set_sync_setup(Some(&Setup { server, key }))
            .map_err(|error| error.to_string())?;
        status(&notes)
    }

    /// Stops syncing. The notes stay on this device and on the server.
    #[tauri::command]
    pub fn stop_sync(notes: State<'_, Notes>) -> Result<SyncStatus, String> {
        notes
            .notebook()?
            .set_sync_setup(None)
            .map_err(|error| error.to_string())?;
        status(&notes)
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
        notes: State<'_, Notes>,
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
            status: status(&notes)?,
        })
    }

    /// What the reader has written in and on a chapter.
    #[derive(Serialize)]
    pub struct ChapterNotes {
        notes: Vec<Note>,
        highlights: Vec<Highlight>,
        marks: ChapterMarks,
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
            marks: notebook.chapter_marks(book, chapter).map_err(found)?,
        })
    }

    #[tauri::command]
    pub fn set_read(
        notes: State<'_, Notes>,
        book: &str,
        chapter: u16,
        read: bool,
    ) -> Result<(), String> {
        notes
            .notebook()?
            .set_read(book, chapter, read, now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn read_chapters(notes: State<'_, Notes>) -> Result<Vec<ReadChapter>, String> {
        notes
            .notebook()?
            .read_chapters()
            .map_err(|error| error.to_string())
    }

    /// Makes verses `from` to `to` favourites, or with no verses the whole chapter.
    #[tauri::command]
    pub fn set_favourite(
        notes: State<'_, Notes>,
        book: &str,
        chapter: u16,
        from: Option<u16>,
        to: Option<u16>,
        favourite: bool,
    ) -> Result<(), String> {
        let verses = from.map(|from| {
            let to = to.unwrap_or(from);
            from.min(to)..=from.max(to)
        });
        notes
            .notebook()?
            .set_favourite(book, chapter, verses, favourite, now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn favourites(notes: State<'_, Notes>) -> Result<Vec<Favourite>, String> {
        notes
            .notebook()?
            .favourites()
            .map_err(|error| error.to_string())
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

    /// The reading plans, made for the translation being read.
    #[tauri::command]
    pub fn reading_plans(library: State<'_, Library>) -> Result<Vec<Plan>, String> {
        let lengths = library
            .active()?
            .module()
            .chapter_lengths()
            .map_err(|error| error.to_string())?;
        Ok(bible_core::plans::plans(&lengths))
    }

    #[tauri::command]
    pub fn followed_plan(notes: State<'_, Notes>) -> Result<Option<FollowedPlan>, String> {
        notes.notebook()?.plan().map_err(|error| error.to_string())
    }

    /// Follows a plan from `start`, a local date: a new one, or the same one moved.
    #[tauri::command]
    pub fn start_plan(notes: State<'_, Notes>, plan: &str, start: &str) -> Result<(), String> {
        notes
            .notebook()?
            .start_plan(plan, start, now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn stop_plan(notes: State<'_, Notes>) -> Result<(), String> {
        notes
            .notebook()?
            .stop_plan(now())
            .map_err(|error| error.to_string())
    }

    #[tauri::command]
    pub fn module_info(library: State<'_, Library>) -> Result<ModuleInfo, String> {
        Ok(library.active()?.info.clone())
    }

    /// Every translation the app has, in the order to offer them.
    #[tauri::command]
    pub fn list_modules(library: State<'_, Library>) -> Result<Vec<Listed>, String> {
        Ok(library
            .modules()?
            .iter()
            .map(|open| Listed {
                info: open.info.clone(),
                added: open.added,
            })
            .collect())
    }

    /// Switches to another translation, and starts building its search index.
    #[tauri::command]
    pub fn use_module(
        app: tauri::AppHandle,
        library: State<'_, Library>,
        id: &str,
    ) -> Result<ModuleInfo, String> {
        library.choose(id)?;
        warm_index(&app);
        Ok(library.active()?.info.clone())
    }

    /// The books of a translation: `module`, or the one being read.
    #[tauri::command]
    pub fn list_books(
        library: State<'_, Library>,
        module: Option<&str>,
    ) -> Result<Vec<Book>, String> {
        library
            .open_or_active(module)?
            .module()
            .books()
            .map_err(|error| error.to_string())
    }

    /// A chapter of a translation: `module`, or the one being read, with headings borrowed
    /// where it has none ([`Library::chapter`]).
    #[tauri::command]
    pub fn get_chapter(
        library: State<'_, Library>,
        book: &str,
        chapter: u16,
        module: Option<&str>,
    ) -> Result<Chapter, String> {
        library.chapter(book, chapter, module)
    }

    /// Every commentary the app has, in the order to offer them.
    #[tauri::command]
    pub fn list_commentaries(commentaries: State<'_, Commentaries>) -> Vec<ModuleInfo> {
        commentaries
            .0
            .iter()
            .map(|(info, _)| info.clone())
            .collect()
    }

    /// A commentary's entries on a chapter: the introductions, then every entry that reaches
    /// into it. Numbered as the KJV numbers its verses.
    #[tauri::command]
    pub fn commentary_chapter(
        commentaries: State<'_, Commentaries>,
        id: &str,
        book: &str,
        chapter: u16,
    ) -> Result<Vec<Entry>, String> {
        commentaries
            .get(id)?
            .chapter(book, chapter)
            .map_err(|error| error.to_string())
    }

    /// A commentary's short outline of a chapter, from its introduction to the chapter, with the
    /// commentary's name, when it has one. Verses are numbered as the KJV numbers them.
    #[tauri::command]
    pub fn commentary_outline(
        commentaries: State<'_, Commentaries>,
        id: &str,
        book: &str,
        chapter: u16,
    ) -> Result<Option<ChapterOutline>, String> {
        let commentary = commentaries.get(id)?;
        let parts = commentary
            .outline(book, chapter)
            .map_err(|error| error.to_string())?;
        Ok(parts.map(|parts| ChapterOutline {
            name: commentary.info().name.clone(),
            parts,
        }))
    }

    /// The cross-references from the verses of a chapter, verse by verse, the most useful first;
    /// none when the app has no cross-references. Verses are numbered as the KJV numbers them.
    #[tauri::command]
    pub fn cross_references(
        links: State<'_, Links>,
        book: &str,
        chapter: u16,
    ) -> Result<Option<ChapterLinks>, String> {
        let Some((info, module)) = &links.inner().0 else {
            return Ok(None);
        };
        let links = module
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .chapter(book, chapter)
            .map_err(|error| error.to_string())?;
        Ok(Some(ChapterLinks {
            info: info.clone(),
            links,
        }))
    }

    /// The names of the topical index's themes, in its order, and the index to credit.
    #[derive(Serialize)]
    pub struct ThemeNames {
        info: ModuleInfo,
        names: Vec<String>,
    }

    /// Every theme of the topical index by name; none when the app has no index.
    #[tauri::command]
    pub fn theme_names(themes: State<'_, Themes>) -> Result<Option<ThemeNames>, String> {
        let Some((info, topics)) = themes.index() else {
            return Ok(None);
        };
        let names = topics.names().map_err(|error| error.to_string())?;
        Ok(Some(ThemeNames {
            info: info.clone(),
            names,
        }))
    }

    /// A theme of the topical index, with its lines and passages; none when there is no such
    /// theme, or no index.
    #[tauri::command]
    pub fn theme(themes: State<'_, Themes>, name: &str) -> Result<Option<Topic>, String> {
        let Some((_, topics)) = themes.index() else {
            return Ok(None);
        };
        topics.topic(name).map_err(|error| error.to_string())
    }

    /// The themes that name verses of a chapter, as the KJV numbers them: verse by verse, those
    /// that name a verse most narrowly first. None without an index.
    #[tauri::command]
    pub fn chapter_themes(
        themes: State<'_, Themes>,
        book: &str,
        chapter: u16,
    ) -> Result<Vec<TopicMention>, String> {
        let Some((_, topics)) = themes.index() else {
            return Ok(Vec::new());
        };
        topics
            .chapter(book, chapter)
            .map_err(|error| error.to_string())
    }

    /// The lexicon's entries for Strong's numbers, in the order asked and each once, leaving out
    /// any it does not have; none when the app has no lexicon.
    #[tauri::command]
    pub fn lexicon_entries(
        words: State<'_, Words>,
        numbers: Vec<String>,
    ) -> Result<Option<LexiconEntries>, String> {
        let Some((info, lexicon)) = &words.inner().0 else {
            return Ok(None);
        };
        let entries = lexicon
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .entries(numbers.iter().map(String::as_str))
            .map_err(|error| error.to_string())?;
        Ok(Some(LexiconEntries {
            info: info.clone(),
            entries,
        }))
    }

    /// Every verse of a Bible (the one being read, unless another is named) with a word that
    /// carries the Strong's number, in canonical order.
    #[tauri::command]
    pub fn strong_verses(
        library: State<'_, Library>,
        number: &str,
        module: Option<&str>,
    ) -> Result<Vec<Reference>, String> {
        library
            .open_or_active(module)?
            .module()
            .verses_with_strong(number)
            .map_err(|error| error.to_string())
    }

    /// The guide to a chapter in the language of the translation being read, or in English when
    /// there is none in that language; none when no guide has been written to the chapter.
    #[tauri::command]
    pub fn chapter_guide(
        guides: State<'_, ChapterGuides>,
        book: &str,
        chapter: u16,
        language: &str,
    ) -> Result<Option<ChapterGuide>, String> {
        Ok(guides
            .find(book, chapter, language)?
            .map(|(info, guide)| ChapterGuide {
                language: info.language,
                name: info.name,
                source: info.source,
                nodes: guide.nodes,
            }))
    }

    /// The people and places a chapter names, verse by verse, in the King James Version's
    /// numbering.
    #[tauri::command]
    pub fn chapter_names(
        people: State<'_, PeoplePlaces>,
        book: &str,
        chapter: u16,
    ) -> Result<Vec<Mention>, String> {
        people
            .study()?
            .chapter(book, chapter)
            .map_err(|error| error.to_string())
    }

    /// The words of a chapter that name people and places, in a translation without Strong's
    /// numbers: `module`, or the one being read. The first time, the names are found in the
    /// whole translation, which takes a moment, so it runs away from the main thread.
    #[tauri::command(async)]
    pub fn names_in_text(
        library: State<'_, Library>,
        people: State<'_, PeoplePlaces>,
        book: String,
        chapter: u16,
        module: Option<String>,
    ) -> Result<Vec<NamedWord>, String> {
        Ok(library
            .open_or_active(module.as_deref())?
            .names(&people)?
            .chapter(&book, chapter)
            .to_vec())
    }

    /// A commentary's entries that cover one verse.
    #[tauri::command]
    pub fn commentary_verse(
        commentaries: State<'_, Commentaries>,
        id: &str,
        book: &str,
        chapter: u16,
        verse: u16,
    ) -> Result<Vec<Entry>, String> {
        commentaries
            .get(id)?
            .covering(book, chapter, verse)
            .map_err(|error| error.to_string())
    }

    /// Everything a card shows about one person or place.
    #[tauri::command]
    pub fn person_or_place(people: State<'_, PeoplePlaces>, id: &str) -> Result<Card, String> {
        people.study()?.card(id).map_err(|error| error.to_string())
    }

    /// Every place with a point, for the map of the Bible lands: the most often named first.
    #[tauri::command]
    pub fn places_on_map(people: State<'_, PeoplePlaces>) -> Result<Vec<MapPlace>, String> {
        people
            .study()?
            .places_on_map()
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
        let open = library.active()?;
        let index = open.index()?;
        let module = open.module();
        index
            .search(&module, &query, offset, limit.min(PAGE_LIMIT))
            .map_err(|error| error.to_string())
    }
}

/// Builds the search index of the module being read on a thread of its own, so it is ready by
/// the first search.
fn warm_index(app: &tauri::AppHandle) {
    let handle = app.clone();
    std::thread::spawn(move || {
        if let Ok(open) = handle.state::<Library>().active() {
            let _ready = open.index();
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
            let library = match &folder {
                Ok(folder) => Library::open(folder, added.as_deref()),
                Err(error) => Library(Err(format!(
                    "The Bible module location could not be found: {error}."
                ))),
            };
            app.manage(library);
            manage_study_modules(app, folder.as_deref().map_err(ToString::to_string));
            let (notes, path) = match data {
                Ok(folder) => {
                    #[cfg(desktop)]
                    carry_over_notes(&folder);
                    let notes = Notes::open(&folder);
                    let path = Notes::path(&folder, &notes);
                    (notes, path)
                }
                Err(error) => (
                    Notes(Err(format!(
                        "The folder for your notes could not be found: {error}."
                    ))),
                    None,
                ),
            };
            app.manage(notes);
            app.manage(sync::Syncing::new(path));
            app.manage(voices::Voices::new(
                app.path().app_data_dir().ok().as_deref(),
            ));
            warm_index(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::module_info,
            commands::list_modules,
            commands::use_module,
            commands::list_books,
            commands::get_chapter,
            commands::search,
            commands::list_commentaries,
            commands::commentary_chapter,
            commands::commentary_verse,
            commands::commentary_outline,
            commands::cross_references,
            commands::lexicon_entries,
            commands::strong_verses,
            commands::theme_names,
            commands::theme,
            commands::chapter_themes,
            commands::chapter_guide,
            commands::chapter_names,
            commands::names_in_text,
            commands::person_or_place,
            commands::places_on_map,
            commands::chapter_notes,
            commands::list_notes,
            commands::save_note,
            commands::delete_note,
            commands::set_highlight,
            commands::set_read,
            commands::read_chapters,
            commands::set_favourite,
            commands::favourites,
            commands::reading_plans,
            commands::followed_plan,
            commands::start_plan,
            commands::stop_plan,
            commands::sync_status,
            commands::sync_key,
            commands::start_sync,
            commands::stop_sync,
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}

#[cfg(test)]
mod tests {
    use bible_core::content::{HeadingKind, Node};

    use super::*;

    #[test]
    fn a_missing_module_becomes_an_error_for_every_command() {
        let library = Library::open(Path::new("does/not/exist"), None);
        let error = library.active().err();
        assert!(error.is_some_and(|message| message.contains("was found")));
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

    #[test]
    fn the_people_and_places_open_beside_the_translations_and_are_not_one() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let people = PeoplePlaces::open(&folder.join(PEOPLE_PLACES_FILE));
        let study = people.study().unwrap();
        let named = study.chapter("MAT", 1).unwrap();
        assert!(
            named
                .iter()
                .any(|m| m.verse == 16 && m.id == "Joseph@Mat.1.16-Jhn")
        );
        // Every place with a point is on the map, Jerusalem among the most named.
        let places = study.places_on_map().unwrap();
        assert!(places.len() > 900);
        assert!(
            places
                .iter()
                .take(10)
                .any(|place| place.name == "Jerusalem")
        );
        drop(study);

        // Opened as translations, the folder leaves them out.
        let library = Library::open(&folder, None);
        let ids: Vec<String> = library
            .modules()
            .unwrap()
            .iter()
            .map(|open| open.info.id.clone())
            .collect();
        assert!(!ids.iter().any(|id| id == "people-places"));

        let missing = PeoplePlaces::open(Path::new("does/not/exist.sqlite"));
        assert!(missing.study().is_err());
    }

    #[test]
    fn the_names_in_svenska_1917_are_found_by_its_own_words() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let people = PeoplePlaces::open(&folder.join(PEOPLE_PLACES_FILE));
        let open = Open::read(&folder.join("swe1917.sqlite"), false).unwrap();
        let names = open.names(&people).unwrap();
        let john = names.chapter("JHN", 11);
        let at = |verse: u16, word: &str| {
            john.iter()
                .find(|named| named.verse == verse && named.word == word)
                .map(|named| named.id.as_str())
        };
        assert_eq!(at(1, "Lasarus"), Some("Lazarus@Jhn.11.1-"));
        assert_eq!(at(1, "Betania"), Some("Bethany@Mat.21.17-Jhn"));
        assert_eq!(at(5, "Jesus"), Some("Jesus@Isa.7.14-Rev"));
        let (all, found) = names.found();
        assert!(found * 10 > all * 9, "found {found} of {all}");

        let missing = PeoplePlaces::open(Path::new("does/not/exist.sqlite"));
        let open = Open::read(&folder.join("swe1917.sqlite"), false).unwrap();
        assert!(open.names(&missing).is_err());
    }

    #[test]
    fn a_file_that_is_not_a_module_becomes_an_error() {
        let file = Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml");
        let library = Library::open_files(&[(file, false)], Path::new("."));
        let error = library.active().err();
        assert!(error.is_some_and(|message| message.contains("could not be opened")));
    }

    #[test]
    fn the_bundled_translations_have_every_plan() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        for file in ["kjv.sqlite", "bsb.sqlite", "swe1917.sqlite"] {
            let library = Library::open_files(&[(folder.join(file), false)], &folder);
            let lengths = library
                .active()
                .unwrap()
                .module()
                .chapter_lengths()
                .unwrap();
            let plans = bible_core::plans::plans(&lengths);
            let summary: Vec<(&str, usize, usize)> = plans
                .iter()
                .map(|plan| {
                    let chapters = plan.days.iter().map(Vec::len).sum();
                    (plan.id.as_str(), plan.days.len(), chapters)
                })
                .collect();
            assert_eq!(
                summary,
                [
                    ("first-steps-30", 30, 30),
                    ("bible-year", 365, 1189),
                    ("new-testament-90", 90, 260),
                    ("gospels-30", 30, 89),
                    ("psalms-proverbs-31", 31, 181)
                ],
                "{file}"
            );
            for plan in &plans {
                assert!(plan.days.iter().all(|day| !day.is_empty()), "{file}");
            }
        }
    }

    #[test]
    fn commentaries_are_not_offered_as_translations() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let library = Library::open(&folder, None);
        let ids: Vec<String> = library
            .modules()
            .unwrap()
            .iter()
            .map(|open| open.info.id.clone())
            .collect();
        assert_eq!(ids, ["bsb", "kjv", "swe1917"]);
        assert_eq!(library.active().unwrap().info.id, "kjv");

        let commentaries = Commentaries::open(&folder);
        let ids: Vec<&str> = commentaries
            .0
            .iter()
            .map(|(info, _)| info.id.as_str())
            .collect();
        assert_eq!(ids, ["jfb", "mhcc"]);
        let on_genesis = commentaries
            .get("mhcc")
            .unwrap()
            .covering("GEN", 1, 1)
            .unwrap();
        assert_eq!(on_genesis.len(), 1);
        assert!(commentaries.get("kjv").is_err());
    }

    #[test]
    fn the_bundled_cross_references_open_and_point_into_the_kjv() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let Links(Some((info, links))) = Links::open(&folder) else {
            panic!("no cross-references among the bundled modules");
        };
        assert_eq!(info.id, "cross-references");
        let links = links.lock().unwrap();
        let kjv = Module::open(&folder.join("kjv.sqlite")).unwrap();
        let in_genesis = links.chapter("GEN", 1).unwrap();
        assert!(
            in_genesis.len() > 300,
            "{} links from Genesis 1",
            in_genesis.len()
        );
        for link in &in_genesis {
            let to = &link.to;
            assert!(
                kjv.chapter(&to.book, to.chapter)
                    .unwrap()
                    .verses
                    .iter()
                    .any(|verse| verse.number == to.verse),
                "{to} is not in the KJV"
            );
        }
    }

    #[test]
    fn the_kjv_takes_the_bsbs_headings_and_svenska_1917_does_not() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let library = Library::open(&folder, None);
        let sections = |chapter: &Chapter| -> Vec<(u16, String)> {
            chapter
                .verses
                .iter()
                .flat_map(|verse| {
                    verse.nodes.iter().filter_map(move |node| match node {
                        Node::Heading(heading) if heading.heading == HeadingKind::Section => {
                            Some((verse.number, heading.text.clone()))
                        }
                        _ => None,
                    })
                })
                .collect()
        };
        let kjv = library.chapter("MAT", 4, Some("kjv")).unwrap();
        let bsb = library.chapter("MAT", 4, Some("bsb")).unwrap();
        assert!(sections(&kjv).contains(&(18, "The First Disciples".into())));
        assert_eq!(sections(&kjv), sections(&bsb));
        // Psalm 119 keeps the KJV's own headings, its Hebrew letters.
        let psalm = library.chapter("PSA", 119, Some("kjv")).unwrap();
        assert_eq!(sections(&psalm)[0].1, "א ALEPH.");
        let swedish = library.chapter("MAT", 4, Some("swe1917")).unwrap();
        assert!(sections(&swedish).is_empty());
    }

    #[test]
    fn the_bundled_themes_lead_from_a_verse_and_to_it() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let themes = Themes::open(&folder);
        let Some((info, topics)) = themes.index() else {
            panic!("no topical index among the bundled modules");
        };
        assert_eq!(info.id, "nave");
        assert!(topics.names().unwrap().len() > 5000);
        // John 3:16 is on the love of God, and the theme leads back to it.
        let john = topics.chapter("JHN", 3).unwrap();
        let love = john
            .iter()
            .find(|at| at.verse <= 16 && 16 <= at.end_verse && at.topic == "God")
            .unwrap();
        assert_eq!(love.about, "Love of");
        let god = topics.topic("God").unwrap().unwrap();
        assert!(god.lines.iter().any(|line| {
            line.text() == "Love of"
                && line
                    .passages
                    .iter()
                    .any(|at| at.book == "JHN" && at.chapter == 3 && at.verse <= 16)
        }));
    }

    #[test]
    fn the_bundled_lexicon_explains_the_words_of_the_kjv() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let Words(Some((info, lexicon))) = Words::open(&folder) else {
            panic!("no lexicon among the bundled modules");
        };
        assert_eq!(info.id, "strongs");
        let lexicon = lexicon.lock().unwrap();
        let kjv = Module::open(&folder.join("kjv.sqlite")).unwrap();
        // Every word of John 1:1 that carries a number has an entry; "Word" is logos.
        let numbers: Vec<String> = kjv
            .verse("JHN", 1, 1)
            .unwrap()
            .into_iter()
            .filter_map(|node| match node {
                Node::Text(text) => Some(text.strong),
                _ => None,
            })
            .flatten()
            .collect();
        assert!(numbers.len() > 10, "{numbers:?}");
        let entries = lexicon.entries(numbers.iter().map(String::as_str)).unwrap();
        assert!(
            numbers
                .iter()
                .all(|number| entries.iter().any(|entry| &entry.strong == number))
        );
        let word = entries
            .iter()
            .find(|entry| entry.strong == "G3056")
            .unwrap();
        // As Strong's Greek writes it, with the accent of the extended Greek letters.
        assert_eq!(word.lemma, "\u{3bb}\u{1f79}\u{3b3}\u{3bf}\u{3c2}");
        // And Beth-el is found where Jacob named it.
        let bethel = kjv.verses_with_strong("H1008").unwrap();
        assert!(bethel.iter().any(|at| at.to_string() == "GEN 28:19"));
        assert!(bethel.len() > 50, "{} verses", bethel.len());
    }

    #[test]
    fn a_chapter_guide_follows_the_language_and_falls_back_to_english() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let guides = ChapterGuides::open(&folder);
        let languages: Vec<&str> = guides
            .0
            .iter()
            .map(|(info, _)| info.language.as_str())
            .collect();
        assert_eq!(languages, ["en", "sv"]);

        let language = |book: &str, chapter: u16, wanted: &str| {
            guides
                .find(book, chapter, wanted)
                .unwrap()
                .map(|(info, _)| info.language)
        };
        // Every chapter of Mark has a guide, in English and in Swedish.
        for chapter in 1..=16 {
            assert_eq!(language("MRK", chapter, "en").as_deref(), Some("en"));
            assert_eq!(language("MRK", chapter, "sv").as_deref(), Some("sv"));
        }
        assert_eq!(language("MRK", 1, "sv-FI").as_deref(), Some("sv"));
        assert_eq!(language("MRK", 1, "de").as_deref(), Some("en"));
        assert_eq!(language("MRK", 17, "en"), None);
        assert_eq!(language("JHN", 3, "sv").as_deref(), Some("sv"));
        // The Apocrypha has no guides yet.
        assert_eq!(language("TOB", 1, "sv"), None);

        // Guides are not offered as translations or commentaries.
        let library = Library::open(&folder, None);
        assert!(
            library
                .modules()
                .unwrap()
                .iter()
                .all(|open| !open.info.id.starts_with("guide"))
        );
        let commentaries = Commentaries::open(&folder);
        let outline = commentaries.get("mhcc").unwrap().outline("MRK", 5).unwrap();
        assert_eq!(outline.map(|parts| parts.len()), Some(3));
    }

    #[test]
    fn opens_each_translation_once_and_switches_between_them() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let kjv = folder.join("kjv.sqlite");
        let library = Library::open_files(
            &[
                (kjv.clone(), false),
                (folder.join("swe1917.sqlite"), false),
                (kjv, true),
            ],
            &folder,
        );
        let ids: Vec<String> = library
            .modules()
            .unwrap()
            .iter()
            .map(|open| open.info.id.clone())
            .collect();
        assert_eq!(ids, ["kjv", "swe1917"]);

        library.choose("swe1917").unwrap();
        assert_eq!(library.active().unwrap().info.language, "sv");
        assert!(library.choose("nothing").is_err());
        assert_eq!(library.active().unwrap().info.id, "swe1917");

        // Another translation can be read without making it the one being read.
        let books = library
            .open_or_active(Some("kjv"))
            .unwrap()
            .module()
            .books()
            .unwrap();
        assert_eq!(
            books.first().map(|book| book.name.as_str()),
            Some("Genesis")
        );
        assert!(library.open_or_active(Some("nothing")).is_err());
        assert_eq!(library.active().unwrap().info.id, "swe1917");
    }
}

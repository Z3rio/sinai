//! What the app holds open: the translations, the reader's notebook, and the study modules
//! beside the translations. A missing or broken one is kept as the reason, so reading goes on.

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock, RwLock};

use bible_core::module::{
    Chapter, Commentary, CrossReferences, Guide, Guides, Kind, Lexicon, Module, ModuleInfo, Topics,
    kind_of,
};
use bible_core::notes::Notebook;
use bible_core::numbering::Counting;
use bible_core::search::SearchIndex;
use bible_core::study::Study;
use bible_core::study::names::TextNames;

/// The reader's notes and highlights, in the app's own data folder.
pub const NOTEBOOK_FILE: &str = "notes.sqlite";

/// The people and places, or the reason they could not be opened. Reading goes on without them.
pub struct PeoplePlaces(pub Result<Mutex<Study>, String>);

impl PeoplePlaces {
    pub fn open(path: &Path) -> Self {
        Self(
            Study::open(path)
                .map(Mutex::new)
                .map_err(|error| format!("The people and places could not be opened: {error}.")),
        )
    }

    pub fn study(&self) -> Result<MutexGuard<'_, Study>, String> {
        let study = self.0.as_ref().map_err(Clone::clone)?;
        Ok(study
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }
}

/// The reader's notebook, or the reason it could not be opened. Reading goes on without it.
pub struct Notes(pub Result<Mutex<Notebook>, String>);

impl Notes {
    /// Opens the notebook in `folder`, making the folder if it is not there.
    pub fn open(folder: &Path) -> Self {
        match std::fs::create_dir_all(folder) {
            Ok(()) => Self::open_file(&folder.join(NOTEBOOK_FILE)),
            Err(error) => Self(Err(format!("Your notes could not be opened: {error}."))),
        }
    }

    /// Opens the notebook at `path`, wherever the database keeps it (in a browser, in the
    /// browser's own storage).
    pub fn open_file(path: &Path) -> Self {
        Self(
            Notebook::open(path)
                .map(Mutex::new)
                .map_err(|error| format!("Your notes could not be opened: {error}.")),
        )
    }

    /// The notebook file, if it opened.
    pub fn path(folder: &Path, opened: &Self) -> Option<PathBuf> {
        opened.0.is_ok().then(|| folder.join(NOTEBOOK_FILE))
    }

    pub fn notebook(&self) -> Result<MutexGuard<'_, Notebook>, String> {
        let notebook = self.0.as_ref().map_err(Clone::clone)?;
        Ok(notebook
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner))
    }
}

/// The modules the app reads from, or the reason none could be opened. One of them is the one
/// being read.
///
/// A missing or broken module must not stop the window from opening, so the failure is kept
/// and reported by every command instead.
pub struct Library(pub Result<Shelf, String>);

/// The modules, which grow and shrink as the reader adds and removes Bibles. Each is shared, so
/// a search can go on with a module while the list changes.
pub struct Shelf {
    pub modules: RwLock<Vec<Arc<Open>>>,
    pub active: Mutex<Arc<Open>>,
}

/// A module that opened, and its search index, the names in its text, how it counts its verses
/// and the words of its chapters once those have been built.
pub struct Open {
    pub path: PathBuf,
    pub info: ModuleInfo,
    /// The reader added it from a file; it can be removed again.
    pub added: bool,
    pub module: Mutex<Module>,
    pub index: OnceLock<Result<SearchIndex, String>>,
    pub names: OnceLock<Result<TextNames, String>>,
    pub counting: OnceLock<Counting>,
    pub words: OnceLock<Result<Vec<u32>, String>>,
}

impl Open {
    pub fn read(path: &Path, added: bool) -> Result<Self, bible_core::Error> {
        let module = Module::open(path)?;
        Ok(Self {
            path: path.to_owned(),
            info: module.info().clone(),
            added,
            module: Mutex::new(module),
            index: OnceLock::new(),
            names: OnceLock::new(),
            counting: OnceLock::new(),
            words: OnceLock::new(),
        })
    }

    pub fn module(&self) -> MutexGuard<'_, Module> {
        // A poisoned lock only means an earlier command panicked; the connection is still usable.
        self.module
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// The words of each chapter, in the order of the module's chapter lengths: counted on first
    /// use, through a connection of its own as the index is built, and only for a reader who
    /// has said how long a day may take.
    pub fn words(&self) -> Result<&[u32], String> {
        self.words
            .get_or_init(|| {
                Module::open(&self.path)
                    .and_then(|module| module.chapter_words())
                    .map_err(|error| format!("The chapters could not be measured: {error}."))
            })
            .as_ref()
            .map(Vec::as_slice)
            .map_err(Clone::clone)
    }

    /// The search index, built on first use. A caller that arrives while another thread is
    /// building it waits for that build instead of starting a second.
    ///
    /// The build reads through a connection of its own, so chapters keep opening meanwhile.
    pub fn index(&self) -> Result<&SearchIndex, String> {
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
    pub fn names(&self, people: &PeoplePlaces, counting: &Counting) -> Result<&TextNames, String> {
        self.names
            .get_or_init(|| {
                let study = people.study()?;
                Module::open(&self.path)
                    .and_then(|module| TextNames::find(&study, &module, counting))
                    .map_err(|error| {
                        format!("The people and places in the text could not be found: {error}.")
                    })
            })
            .as_ref()
            .map_err(Clone::clone)
    }
}

/// The module files in a folder, in the order of their names.
pub fn module_files(folder: &Path) -> Vec<PathBuf> {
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

/// The module files in `folder`, then those the reader added in `added`, each in the order of
/// their names and with whether the reader added it.
pub fn module_paths(folder: &Path, added: Option<&Path>) -> Vec<(PathBuf, bool)> {
    let mut paths: Vec<(PathBuf, bool)> = module_files(folder)
        .into_iter()
        .map(|path| (path, false))
        .collect();
    if let Some(added) = added {
        paths.extend(module_files(added).into_iter().map(|path| (path, true)));
    }
    paths
}

impl Library {
    /// Opens every module in `folder`, then those the reader added in `added`, each in the
    /// order of their file names. Files that do not open are left out, and so is a module whose
    /// id an earlier one already has; with none left, the library is the reason.
    pub fn open(folder: &Path, added: Option<&Path>) -> Self {
        Self::open_files(&module_paths(folder, added), folder)
    }

    pub fn open_files(paths: &[(PathBuf, bool)], folder: &Path) -> Self {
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

    pub fn shelf(&self) -> Result<&Shelf, String> {
        self.0.as_ref().map_err(Clone::clone)
    }

    /// Every module, in the order to offer them.
    pub fn modules(&self) -> Result<Vec<Arc<Open>>, String> {
        Ok(self
            .shelf()?
            .modules
            .read()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone())
    }

    /// The module being read.
    pub fn active(&self) -> Result<Arc<Open>, String> {
        Ok(self
            .shelf()?
            .active
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone())
    }

    /// Makes the module with this id the one being read.
    pub fn choose(&self, id: &str) -> Result<(), String> {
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

    /// Opens one more module and puts it at the end of the list: one the reader has just added
    /// (`added`), or a bundled one that comes in after the first (the web fetches them).
    pub fn add(&self, path: &Path, added: bool) -> Result<ModuleInfo, String> {
        let open = Open::read(path, added)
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
    pub fn chapter(
        &self,
        book: &str,
        chapter: u16,
        module: Option<&str>,
    ) -> Result<Chapter, String> {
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
    pub fn open_or_active(&self, id: Option<&str>) -> Result<Arc<Open>, String> {
        match id {
            None => self.active(),
            Some(id) => self
                .modules()?
                .into_iter()
                .find(|open| open.info.id == id)
                .ok_or_else(|| format!("There is no module {id}.")),
        }
    }

    /// How a translation counts its verses beside the King James Version. Without that one in the
    /// library, all count alike.
    pub fn counting<'a>(&self, open: &'a Open) -> &'a Counting {
        open.counting
            .get_or_init(|| match self.open_or_active(Some("kjv")) {
                Ok(kjv) if kjv.info.id != open.info.id => {
                    Counting::of(&open.module(), &kjv.module()).unwrap_or_default()
                }
                _ => Counting::default(),
            })
    }

    /// Takes a Bible the reader added off the list, and gives its file to delete. The one being
    /// read stays: switch to another first.
    pub fn remove(&self, id: &str) -> Result<PathBuf, String> {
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
pub const HEADINGS_FROM: &str = "bsb";

/// The commentaries the app has, in the order of their file names. One that does not open is
/// left out; the text can be read without it.
pub struct Commentaries(pub Vec<(ModuleInfo, Mutex<Commentary>)>);

impl Commentaries {
    pub fn open(folder: &Path) -> Self {
        Self::open_files(&module_files(folder))
    }

    /// The commentaries among `paths`, in their order.
    pub fn open_files(paths: &[PathBuf]) -> Self {
        let paths = paths
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Commentary)));
        let mut opened: Vec<(ModuleInfo, Mutex<Commentary>)> = Vec::new();
        for commentary in paths.filter_map(|path| Commentary::open(path).ok()) {
            if !opened
                .iter()
                .any(|(info, _)| info.id == commentary.info().id)
            {
                opened.push((commentary.info().clone(), Mutex::new(commentary)));
            }
        }
        Self(opened)
    }

    pub fn get(&self, id: &str) -> Result<MutexGuard<'_, Commentary>, String> {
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
pub struct Links(pub Option<(ModuleInfo, Mutex<CrossReferences>)>);

impl Links {
    pub fn open(folder: &Path) -> Self {
        Self::open_files(&module_files(folder))
    }

    /// The first module of the kind among `paths` that opens.
    pub fn open_files(paths: &[PathBuf]) -> Self {
        let opened = paths
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::CrossReferences)))
            .find_map(|path| CrossReferences::open(path).ok())
            .map(|links| (links.info().clone(), Mutex::new(links)));
        Self(opened)
    }
}

/// The topical index the app has, to lead from a theme to its verses and from a verse to its
/// themes: the first module of the kind among its modules, if any.
pub struct Themes(pub Option<(ModuleInfo, Mutex<Topics>)>);

impl Themes {
    pub fn open(folder: &Path) -> Self {
        Self::open_files(&module_files(folder))
    }

    /// The first module of the kind among `paths` that opens.
    pub fn open_files(paths: &[PathBuf]) -> Self {
        let opened = paths
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Topics)))
            .find_map(|path| Topics::open(path).ok())
            .map(|topics| (topics.info().clone(), Mutex::new(topics)));
        Self(opened)
    }

    /// The index, if the app has one.
    pub fn index(&self) -> Option<(&ModuleInfo, std::sync::MutexGuard<'_, Topics>)> {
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
pub struct Words(pub Option<(ModuleInfo, Mutex<Lexicon>)>);

impl Words {
    pub fn open(folder: &Path) -> Self {
        Self::open_files(&module_files(folder))
    }

    /// The first module of the kind among `paths` that opens.
    pub fn open_files(paths: &[PathBuf]) -> Self {
        let opened = paths
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Lexicon)))
            .find_map(|path| Lexicon::open(path).ok())
            .map(|lexicon| (lexicon.info().clone(), Mutex::new(lexicon)));
        Self(opened)
    }
}

/// The guides to the chapters the app has, one module a language, in the order of their file
/// names. One that does not open is left out.
pub struct ChapterGuides(pub Vec<(ModuleInfo, Mutex<Guides>)>);

/// The language every guide falls back to.
pub const GUIDE_FALLBACK: &str = "en";

impl ChapterGuides {
    pub fn open(folder: &Path) -> Self {
        Self::open_files(&module_files(folder))
    }

    /// The guides among `paths`, in their order.
    pub fn open_files(paths: &[PathBuf]) -> Self {
        let opened = paths
            .iter()
            .filter(|path| matches!(kind_of(path), Ok(Kind::Guide)))
            .filter_map(|path| Guides::open(path).ok())
            .map(|guides| (guides.info().clone(), Mutex::new(guides)))
            .collect();
        Self(opened)
    }

    /// The guide to a chapter in `language` (a BCP 47 tag; only its language counts, so `sv-FI`
    /// is Swedish), or in English when there are no guides in that language. Where a language has
    /// guides but none to this chapter, there is none: its Bibles may number the verses another
    /// way than the English guide does. With it, the guide module it comes from.
    pub fn find(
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
        let language = if self.0.iter().any(|(info, _)| info.language == wanted) {
            wanted.as_str()
        } else {
            GUIDE_FALLBACK
        };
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
        Ok(None)
    }
}

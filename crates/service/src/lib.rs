//! What the app answers its interface, the same on a computer, a phone and the web: the
//! translations, notes and study modules it holds open, and an answer to each command the
//! interface sends (`apps/desktop/src/api.ts`), by name with its arguments as JSON.
//!
//! The desktop shell (`apps/desktop/src-tauri`) and the web shell (`crates/web`) keep a
//! [`Service`] and hand it the commands; what needs the shell itself (the network, threads,
//! files the reader picks, windows) stays with the shell.

pub mod answers;
mod holders;
pub mod sync;
#[cfg(test)]
mod tests;

use std::path::{Path, PathBuf};

use bible_core::notes::Passage;
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;

pub use holders::{
    ChapterGuides, Commentaries, GUIDE_FALLBACK, HEADINGS_FROM, Library, Links, NOTEBOOK_FILE,
    Notes, Open, PeoplePlaces, Shelf, Themes, Words, module_files, module_paths,
};

/// The people and places the text names, among the bundled modules.
pub const PEOPLE_PLACES_FILE: &str = "people-places.sqlite";

/// The commands the service answers ([`Service::call`]); the shell answers any other.
pub const COMMANDS: &[&str] = &[
    "sync_status",
    "sync_key",
    "stop_sync",
    "chapter_notes",
    "set_read",
    "read_chapters",
    "set_watched",
    "watched_chapters",
    "set_learned",
    "learned_questions",
    "set_favourite",
    "favourites",
    "highlighted",
    "list_notes",
    "save_note",
    "delete_note",
    "set_highlight",
    "reading_plans",
    "followed_plan",
    "start_plan",
    "restart_plan",
    "stop_plan",
    "day_minutes",
    "set_day_minutes",
    "by_heart",
    "add_by_heart",
    "go_over",
    "remove_by_heart",
    "prayers",
    "add_prayer",
    "set_answered",
    "change_prayer",
    "remove_prayer",
    "module_info",
    "list_modules",
    "use_module",
    "list_books",
    "get_chapter",
    "verse_in_translations",
    "list_commentaries",
    "commentary_chapter",
    "commentary_outline",
    "commentary_verse",
    "cross_references",
    "theme_names",
    "theme",
    "chapter_themes",
    "lexicon_entries",
    "word_study",
    "chapter_guide",
    "chapter_names",
    "names_in_text",
    "person_or_place",
    "places_on_map",
    "search",
];

/// The commands that write the reader's notebook. A shell that keeps it as a file of its own (a
/// browser, which holds it in memory) saves it after them.
pub const WRITES: &[&str] = &[
    "set_read",
    "set_watched",
    "set_learned",
    "set_favourite",
    "save_note",
    "delete_note",
    "set_highlight",
    "start_plan",
    "restart_plan",
    "stop_plan",
    "set_day_minutes",
    "add_by_heart",
    "go_over",
    "remove_by_heart",
    "add_prayer",
    "set_answered",
    "change_prayer",
    "remove_prayer",
    "stop_sync",
];

/// Whether the service answers `command`.
pub fn answers(command: &str) -> bool {
    COMMANDS.contains(&command)
}

/// Everything the app holds open.
pub struct Service {
    pub library: Library,
    pub notes: Notes,
    pub people: PeoplePlaces,
    pub commentaries: Commentaries,
    pub links: Links,
    pub themes: Themes,
    pub words: Words,
    pub guides: ChapterGuides,
}

impl Service {
    /// Opens the modules in `folder` (the translations, and the study modules beside them),
    /// those the reader added in `added`, and the notebook `notes`. Without the folder there are
    /// no modules, and every command that needs one says why.
    pub fn open(folder: Result<&Path, String>, added: Option<&Path>, notes: Notes) -> Self {
        match folder {
            Ok(folder) => Self::open_files(&module_paths(folder, added), folder, notes),
            Err(error) => Self {
                library: Library(Err(format!(
                    "The Bible module location could not be found: {error}."
                ))),
                notes,
                people: PeoplePlaces(Err(error)),
                commentaries: Commentaries(Vec::new()),
                links: Links(None),
                themes: Themes(None),
                words: Words(None),
                guides: ChapterGuides(Vec::new()),
            },
        }
    }

    /// Opens the modules at `paths`, each with whether the reader added it, for a shell with no
    /// folder to list (a browser keeps them in memory). The bundled ones sit in `folder`, where the
    /// people and places are looked for; the study modules are only ever bundled.
    pub fn open_files(paths: &[(PathBuf, bool)], folder: &Path, notes: Notes) -> Self {
        let bundled: Vec<PathBuf> = paths
            .iter()
            .filter(|(_, added)| !added)
            .map(|(path, _)| path.clone())
            .collect();
        Self {
            library: Library::open_files(paths, folder),
            notes,
            people: PeoplePlaces::open(&folder.join(PEOPLE_PLACES_FILE)),
            commentaries: Commentaries::open_files(&bundled),
            links: Links::open_files(&bundled),
            themes: Themes::open_files(&bundled),
            words: Words::open_files(&bundled),
            guides: ChapterGuides::open_files(&bundled),
        }
    }

    /// The answer to `command` with `args` (an object of the interface's arguments, by the
    /// names it sends), at `now` (milliseconds since the Unix epoch), as JSON. None when it is
    /// not a command the service answers, but one the shell does itself.
    #[allow(clippy::too_many_lines, reason = "one arm a command, each a few lines")]
    pub fn call(&self, command: &str, args: &Value, now: i64) -> Option<Result<Value, String>> {
        use answers as a;
        let arg = |name: &'static str| Arg { args, name };
        let answer = match command {
            "sync_status" => json(a::sync_status(&self.notes)),
            "sync_key" => json(a::sync_key(&self.notes)),
            "stop_sync" => json(a::stop_sync(&self.notes)),
            "chapter_notes" => (|| {
                json(a::chapter_notes(
                    &self.notes,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                ))
            })(),
            "set_read" => (|| {
                json(a::set_read(
                    &self.notes,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("read").get()?,
                    now,
                ))
            })(),
            "read_chapters" => json(a::read_chapters(&self.notes)),
            "set_watched" => (|| {
                json(a::set_watched(
                    &self.notes,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    now,
                ))
            })(),
            "watched_chapters" => json(a::watched_chapters(&self.notes)),
            "set_learned" => (|| {
                json(a::set_learned(
                    &self.notes,
                    &arg("question").get::<String>()?,
                    arg("learned").get()?,
                    now,
                ))
            })(),
            "learned_questions" => json(a::learned_questions(&self.notes)),
            "set_favourite" => (|| {
                json(a::set_favourite(
                    &self.notes,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("from").get()?,
                    arg("to").get()?,
                    arg("favourite").get()?,
                    now,
                ))
            })(),
            "favourites" => json(a::favourites(&self.notes)),
            "highlighted" => json(a::highlighted(&self.notes)),
            "list_notes" => {
                (|| json(a::list_notes(&self.notes, &arg("filter").get::<String>()?)))()
            }
            "save_note" => (|| json(a::save_note(&self.notes, arg("draft").get()?, now)))(),
            "delete_note" => (|| {
                json(a::delete_note(
                    &self.notes,
                    &arg("id").get::<String>()?,
                    now,
                ))
            })(),
            "set_highlight" => (|| {
                json(a::set_highlight(
                    &self.notes,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("from").get()?,
                    arg("to").get()?,
                    arg("colour").get()?,
                    now,
                ))
            })(),
            "reading_plans" => (|| json(a::reading_plans(&self.library, arg("minutes").get()?)))(),
            "followed_plan" => json(a::followed_plan(&self.notes)),
            "start_plan" => (|| {
                json(a::start_plan(
                    &self.notes,
                    &arg("plan").get::<String>()?,
                    &arg("start").get::<String>()?,
                    now,
                ))
            })(),
            "restart_plan" => (|| {
                json(a::restart_plan(
                    &self.notes,
                    &arg("plan").get::<String>()?,
                    &arg("start").get::<String>()?,
                    now,
                ))
            })(),
            "stop_plan" => json(a::stop_plan(&self.notes, now)),
            "day_minutes" => json(a::day_minutes(&self.notes)),
            "set_day_minutes" => (|| {
                json(a::set_day_minutes(
                    &self.notes,
                    arg("minutes").get()?,
                    arg("start").get::<Option<String>>()?.as_deref(),
                    now,
                ))
            })(),
            "by_heart" => json(a::by_heart(&self.notes)),
            "add_by_heart" => (|| {
                json(a::add_by_heart(
                    &self.notes,
                    &arg("passage").get()?,
                    &arg("today").get::<String>()?,
                    now,
                ))
            })(),
            "go_over" => (|| {
                json(a::go_over(
                    &self.notes,
                    &arg("passage").get()?,
                    arg("how").get()?,
                    &arg("today").get::<String>()?,
                    now,
                ))
            })(),
            "remove_by_heart" => {
                (|| json(a::remove_by_heart(&self.notes, &arg("passage").get()?, now)))()
            }
            "prayers" => json(a::prayers(&self.notes)),
            "add_prayer" => (|| {
                json(a::add_prayer(
                    &self.notes,
                    &arg("body").get::<String>()?,
                    arg("passage").get::<Option<Passage>>()?.as_ref(),
                    now,
                ))
            })(),
            "set_answered" => (|| {
                json(a::set_answered(
                    &self.notes,
                    &arg("id").get::<String>()?,
                    arg("answered").get()?,
                    now,
                ))
            })(),
            "change_prayer" => (|| {
                json(a::change_prayer(
                    &self.notes,
                    &arg("id").get::<String>()?,
                    &arg("body").get::<String>()?,
                    arg("passage").get::<Option<Passage>>()?.as_ref(),
                    arg("answered").get()?,
                    now,
                ))
            })(),
            "remove_prayer" => (|| {
                json(a::remove_prayer(
                    &self.notes,
                    &arg("id").get::<String>()?,
                    now,
                ))
            })(),
            "module_info" => json(a::module_info(&self.library)),
            "list_modules" => json(a::list_modules(&self.library)),
            "use_module" => (|| json(a::use_module(&self.library, &arg("id").get::<String>()?)))(),
            "list_books" => (|| {
                json(a::list_books(
                    &self.library,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "get_chapter" => (|| {
                json(a::get_chapter(
                    &self.library,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                    arg("counted_as").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "verse_in_translations" => (|| {
                json(a::verse_in_translations(
                    &self.library,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("verse").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "list_commentaries" => json(Ok(a::list_commentaries(&self.commentaries))),
            "commentary_chapter" => (|| {
                json(a::commentary_chapter(
                    &self.library,
                    &self.commentaries,
                    &arg("id").get::<String>()?,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "commentary_outline" => (|| {
                json(a::commentary_outline(
                    &self.commentaries,
                    &arg("id").get::<String>()?,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                ))
            })(),
            "commentary_verse" => (|| {
                json(a::commentary_verse(
                    &self.commentaries,
                    &arg("id").get::<String>()?,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("verse").get()?,
                ))
            })(),
            "cross_references" => (|| {
                json(a::cross_references(
                    &self.library,
                    &self.links,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "theme_names" => json(a::theme_names(&self.themes)),
            "theme" => (|| {
                json(a::theme(
                    &self.library,
                    &self.themes,
                    &arg("name").get::<String>()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "chapter_themes" => (|| {
                json(a::chapter_themes(
                    &self.library,
                    &self.themes,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "lexicon_entries" => (|| {
                json(a::lexicon_entries(
                    &self.words,
                    &arg("numbers").get::<Vec<String>>()?,
                ))
            })(),
            "word_study" => (|| {
                json(a::word_study(
                    &self.library,
                    &self.words,
                    &arg("number").get::<String>()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                    arg("counted_as").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "chapter_guide" => (|| {
                json(a::chapter_guide(
                    &self.guides,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    &arg("language").get::<String>()?,
                ))
            })(),
            "chapter_names" => (|| {
                json(a::chapter_names(
                    &self.library,
                    &self.people,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "names_in_text" => (|| {
                json(a::names_in_text(
                    &self.library,
                    &self.people,
                    &arg("book").get::<String>()?,
                    arg("chapter").get()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "person_or_place" => (|| {
                json(a::person_or_place(
                    &self.library,
                    &self.people,
                    &arg("id").get::<String>()?,
                    arg("module").get::<Option<String>>()?.as_deref(),
                ))
            })(),
            "places_on_map" => json(a::places_on_map(&self.people)),
            "search" => (|| {
                json(a::search(
                    &self.library,
                    &arg("query").get::<String>()?,
                    arg("offset").get()?,
                    arg("limit").get()?,
                ))
            })(),
            _ => return None,
        };
        Some(answer)
    }
}

/// One of a command's arguments, by the name the interface sends it with.
struct Arg<'a> {
    args: &'a Value,
    name: &'a str,
}

impl Arg<'_> {
    /// The argument as `T`; one not sent is null, which an `Option` takes as none.
    fn get<T: DeserializeOwned>(&self) -> Result<T, String> {
        let value = self.args.get(self.name).cloned().unwrap_or(Value::Null);
        serde_json::from_value(value).map_err(|error| format!("{}: {error}", self.name))
    }
}

fn json<T: Serialize>(answer: Result<T, String>) -> Result<Value, String> {
    answer.and_then(|value| serde_json::to_value(value).map_err(|error| error.to_string()))
}

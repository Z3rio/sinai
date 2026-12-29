//! The answers to the interface's commands, one function each, over the holders the shell
//! keeps. A function that writes takes the time from the caller, as the core does.
//!
//! The study modules are kept in the King James Version's numbers. What they say is handed over in
//! those of the translation being read (or of `module`), which may count its verses otherwise.

use std::cmp::Reverse;
use std::collections::HashSet;

use bible_core::by_heart::{ByHeart, HowItWent};
use bible_core::content::{Node, plain_text};
use bible_core::module::{
    Book, Chapter, CrossReference, Entry, LexiconEntry, ModuleInfo, OutlinePart, Topic, TopicGroup,
    TopicMention, Verse, WordUse,
};
use bible_core::notes::{
    ChapterMarks, Colour, Favourite, FollowedPlan, Highlight, Highlighted, LearnedQuestion, Note,
    NoteDraft, Passage, ReadChapter, WatchedChapter,
};
use bible_core::numbering::{Numbered, Way, renumber};
use bible_core::plans::Plan;
use bible_core::prayers::Prayer;
use bible_core::search::SearchResults;
use bible_core::study::names::NamedWord;
use bible_core::study::{Card, MapPlace, Mention};
use serde::Serialize;

use crate::{
    ChapterGuides, Commentaries, Library, Links, Notes, Open, PeoplePlaces, Themes, Words,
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

/// All there is on one word of the original.
#[derive(Serialize)]
pub struct WordStudy {
    /// The lexicon, to credit it.
    info: ModuleInfo,
    entry: LexiconEntry,
    /// The words its origin and its meaning name, then those whose origin names it.
    related: Vec<LexiconEntry>,
    /// Where it is used, in canonical order.
    uses: Vec<WordUse>,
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

pub fn status(notes: &Notes) -> Result<SyncStatus, String> {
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
pub fn sync_status(notes: &Notes) -> Result<SyncStatus, String> {
    status(notes)
}

/// The sync key, to show the reader so they can set up another device.
pub fn sync_key(notes: &Notes) -> Result<Option<String>, String> {
    Ok(notes
        .notebook()?
        .sync_setup()
        .map_err(|error| error.to_string())?
        .map(|setup| setup.key.text()))
}

/// Stops syncing. The notes stay on this device and on the server.
pub fn stop_sync(notes: &Notes) -> Result<SyncStatus, String> {
    notes
        .notebook()?
        .set_sync_setup(None)
        .map_err(|error| error.to_string())?;
    status(notes)
}

/// What the reader has written in and on a chapter.
#[derive(Serialize)]
pub struct ChapterNotes {
    notes: Vec<Note>,
    highlights: Vec<Highlight>,
    marks: ChapterMarks,
}
pub fn chapter_notes(notes: &Notes, book: &str, chapter: u16) -> Result<ChapterNotes, String> {
    let notebook = notes.notebook()?;
    let found = |error: bible_core::Error| error.to_string();
    Ok(ChapterNotes {
        notes: notebook.notes_in_chapter(book, chapter).map_err(found)?,
        highlights: notebook.highlights(book, chapter).map_err(found)?,
        marks: notebook.chapter_marks(book, chapter).map_err(found)?,
    })
}
pub fn set_read(
    notes: &Notes,
    book: &str,
    chapter: u16,
    read: bool,
    now: i64,
) -> Result<(), String> {
    notes
        .notebook()?
        .set_read(book, chapter, read, now)
        .map_err(|error| error.to_string())
}
pub fn read_chapters(notes: &Notes) -> Result<Vec<ReadChapter>, String> {
    notes
        .notebook()?
        .read_chapters()
        .map_err(|error| error.to_string())
}
pub fn set_watched(notes: &Notes, book: &str, chapter: u16, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .set_watched(book, chapter, now)
        .map_err(|error| error.to_string())
}
pub fn watched_chapters(notes: &Notes) -> Result<Vec<WatchedChapter>, String> {
    notes
        .notebook()?
        .watched_chapters()
        .map_err(|error| error.to_string())
}

pub fn set_learned(notes: &Notes, question: &str, learned: bool, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .set_learned(question, learned, now)
        .map_err(|error| error.to_string())
}
pub fn learned_questions(notes: &Notes) -> Result<Vec<LearnedQuestion>, String> {
    notes
        .notebook()?
        .learned_questions()
        .map_err(|error| error.to_string())
}

/// Makes verses `from` to `to` favourites, or with no verses the whole chapter.
pub fn set_favourite(
    notes: &Notes,
    book: &str,
    chapter: u16,
    from: Option<u16>,
    to: Option<u16>,
    favourite: bool,
    now: i64,
) -> Result<(), String> {
    let verses = from.map(|from| {
        let to = to.unwrap_or(from);
        from.min(to)..=from.max(to)
    });
    notes
        .notebook()?
        .set_favourite(book, chapter, verses, favourite, now)
        .map_err(|error| error.to_string())
}
pub fn favourites(notes: &Notes) -> Result<Vec<Favourite>, String> {
    notes
        .notebook()?
        .favourites()
        .map_err(|error| error.to_string())
}
pub fn highlighted(notes: &Notes) -> Result<Vec<Highlighted>, String> {
    notes
        .notebook()?
        .highlighted()
        .map_err(|error| error.to_string())
}
pub fn list_notes(notes: &Notes, filter: &str) -> Result<Vec<Note>, String> {
    notes
        .notebook()?
        .list_notes(filter)
        .map_err(|error| error.to_string())
}
pub fn save_note(notes: &Notes, draft: NoteDraft, now: i64) -> Result<Note, String> {
    notes
        .notebook()?
        .save_note(draft, now)
        .map_err(|error| error.to_string())
}
pub fn delete_note(notes: &Notes, id: &str, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .delete_note(id, now)
        .map_err(|error| error.to_string())
}
pub fn set_highlight(
    notes: &Notes,
    book: &str,
    chapter: u16,
    from: u16,
    to: u16,
    colour: Option<Colour>,
    now: i64,
) -> Result<(), String> {
    notes
        .notebook()?
        .set_highlight(book, chapter, from.min(to)..=from.max(to), colour, now)
        .map_err(|error| error.to_string())
}

/// The reading plans, made for the translation being read: each at its own length, or with
/// `minutes` for a day of about so many.
pub fn reading_plans(library: &Library, minutes: Option<u16>) -> Result<Vec<Plan>, String> {
    let open = library.active()?;
    let lengths = open
        .module()
        .chapter_lengths()
        .map_err(|error| error.to_string())?;
    Ok(match minutes.filter(|&minutes| minutes > 0) {
        None => bible_core::plans::plans(&lengths),
        Some(minutes) => bible_core::plans::plans_for(&lengths, open.words()?, minutes),
    })
}
pub fn followed_plan(notes: &Notes) -> Result<Option<FollowedPlan>, String> {
    notes.notebook()?.plan().map_err(|error| error.to_string())
}
/// How long the reader has said a day may take, in minutes, if they have said.
pub fn day_minutes(notes: &Notes) -> Result<Option<u16>, String> {
    notes
        .notebook()?
        .day_minutes()
        .map_err(|error| error.to_string())
}
/// Says how long a day may take, or that it takes what it takes; `start` moves the first day of
/// the plan followed, to keep the reader's place in it.
pub fn set_day_minutes(
    notes: &Notes,
    minutes: Option<u16>,
    start: Option<&str>,
    now: i64,
) -> Result<(), String> {
    notes
        .notebook()?
        .set_day_minutes(minutes, start, now)
        .map_err(|error| error.to_string())
}

/// Follows a plan from `start`, a local date: a new one, or the same one moved.
pub fn start_plan(notes: &Notes, plan: &str, start: &str, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .start_plan(plan, start, now)
        .map_err(|error| error.to_string())
}
/// Reads a plan again from `start`: only chapters marked read from now on count.
pub fn restart_plan(notes: &Notes, plan: &str, start: &str, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .restart_plan(plan, start, now)
        .map_err(|error| error.to_string())
}
pub fn stop_plan(notes: &Notes, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .stop_plan(now)
        .map_err(|error| error.to_string())
}
/// Every verse the reader learns by heart, those taken away too (with no day due), the next due
/// first.
pub fn by_heart(notes: &Notes) -> Result<Vec<ByHeart>, String> {
    notes
        .notebook()?
        .by_heart()
        .map_err(|error| error.to_string())
}
/// Takes up a verse or a short run to learn by heart, due `today` (the reader's own date).
pub fn add_by_heart(notes: &Notes, passage: &Passage, today: &str, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .add_by_heart(passage, today, now)
        .map_err(|error| error.to_string())
}
/// Records going over a verse and when it is due next.
pub fn go_over(
    notes: &Notes,
    passage: &Passage,
    how: HowItWent,
    today: &str,
    now: i64,
) -> Result<ByHeart, String> {
    notes
        .notebook()?
        .go_over(passage, how, today, now)
        .map_err(|error| error.to_string())
}
pub fn remove_by_heart(notes: &Notes, passage: &Passage, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .remove_by_heart(passage, now)
        .map_err(|error| error.to_string())
}
/// The prayers on the list, answered or not, the newest first.
pub fn prayers(notes: &Notes) -> Result<Vec<Prayer>, String> {
    notes
        .notebook()?
        .prayers()
        .map_err(|error| error.to_string())
}
pub fn add_prayer(
    notes: &Notes,
    body: &str,
    passage: Option<&Passage>,
    now: i64,
) -> Result<Prayer, String> {
    notes
        .notebook()?
        .add_prayer(body, passage, now)
        .map_err(|error| error.to_string())
}
pub fn set_answered(notes: &Notes, id: &str, answered: bool, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .set_answered(id, answered, now)
        .map_err(|error| error.to_string())
}
/// A prayer written again under its id: its words changed, or one taken off put back.
pub fn change_prayer(
    notes: &Notes,
    id: &str,
    body: &str,
    passage: Option<&Passage>,
    answered: Option<i64>,
    now: i64,
) -> Result<(), String> {
    notes
        .notebook()?
        .change_prayer(id, body, passage, answered, now)
        .map_err(|error| error.to_string())
}
pub fn remove_prayer(notes: &Notes, id: &str, now: i64) -> Result<(), String> {
    notes
        .notebook()?
        .remove_prayer(id, now)
        .map_err(|error| error.to_string())
}
pub fn module_info(library: &Library) -> Result<ModuleInfo, String> {
    Ok(library.active()?.info.clone())
}

/// Every translation the app has, in the order to offer them.
pub fn list_modules(library: &Library) -> Result<Vec<Listed>, String> {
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
pub fn use_module(library: &Library, id: &str) -> Result<ModuleInfo, String> {
    library.choose(id)?;
    Ok(library.active()?.info.clone())
}

/// The books of a translation: `module`, or the one being read.
pub fn list_books(library: &Library, module: Option<&str>) -> Result<Vec<Book>, String> {
    library
        .open_or_active(module)?
        .module()
        .books()
        .map_err(|error| error.to_string())
}

/// A chapter of a translation: `module`, or the one being read, with headings borrowed
/// where it has none ([`Library::chapter`]).
///
/// With `counted_as`, another translation's id, it is that one's chapter, verse for verse under
/// its numbers, in the words of `module`, which must count as the King James Version does.
pub fn get_chapter(
    library: &Library,
    book: &str,
    chapter: u16,
    module: Option<&str>,
    counted_as: Option<&str>,
) -> Result<Chapter, String> {
    let Some(read) = counted_as else {
        return library.chapter(book, chapter, module);
    };
    let read = library.open_or_active(Some(read))?;
    let counting = library.counting(&read);
    let mut verses: Vec<Verse> = Vec::new();
    for kjv in counting.kjv_chapters(book, chapter) {
        for mut verse in library.chapter(book, kjv, module)?.verses {
            match counting.own(book, (kjv, verse.number)) {
                Some((own, number)) if own == chapter => verse.number = number,
                _ => continue,
            }
            // Two of the King James Version's verses may be one there.
            match verses.iter_mut().find(|one| one.number == verse.number) {
                Some(one) => one.nodes.append(&mut verse.nodes),
                None => verses.push(verse),
            }
        }
    }
    Ok(Chapter {
        book: book.to_string(),
        chapter,
        verses,
    })
}

/// A verse as one translation has it.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct VerseThere {
    /// The translation's id.
    pub module: String,
    /// Where the verse is in it, which may be under another number.
    pub chapter: u16,
    pub verse: u16,
    /// None when the translation leaves the verse out or has it as part of another.
    pub text: Option<String>,
    /// False when the translation counts the chapter's verses differently in a way Sinai does not
    /// know, so this may be the verse before or after.
    pub sure: bool,
}

/// A verse of `module` (or of the translation being read) in every translation that has its
/// chapter, in the order they are offered.
pub fn verse_in_translations(
    library: &Library,
    book: &str,
    chapter: u16,
    verse: u16,
    module: Option<&str>,
) -> Result<Vec<VerseThere>, String> {
    let words = |error: bible_core::Error| error.to_string();
    let read = library.open_or_active(module)?;
    // The KJV's numbers are what the others are known by. Without it, all count alike.
    let kjv = library.open_or_active(Some("kjv")).ok();
    let lasts = |open: &Open, chapter| -> Result<Option<(u16, u16)>, String> {
        let own = open.module().last_verse(book, chapter).map_err(words)?;
        let kjv = match &kjv {
            Some(kjv) => kjv.module().last_verse(book, chapter).map_err(words)?,
            None => own,
        };
        Ok(own.map(|own| (kjv.unwrap_or_default(), own)))
    };
    let at = (chapter, verse);
    let from = match lasts(&read, chapter)? {
        Some((kjv, own)) => renumber(&read.info.id, book, at, Way::ToKjv, kjv, own),
        None => return Ok(Vec::new()),
    };
    let known = from.at.unwrap_or(at);

    let mut found = Vec::new();
    for open in library.modules()? {
        let there = if open.info.id == read.info.id {
            Numbered {
                at: Some(at),
                sure: true,
            }
        } else {
            let Some((kjv, own)) = lasts(&open, known.0)? else {
                continue;
            };
            renumber(&open.info.id, book, known, Way::FromKjv, kjv, own)
        };
        let (chapter, verse) = there.at.unwrap_or(known);
        let text = match there.at {
            Some(_) => match open.module().verse(book, chapter, verse) {
                Ok(nodes) => Some(plain_text(&nodes)),
                Err(bible_core::Error::VerseNotFound { .. }) => None,
                Err(error) => return Err(words(error)),
            },
            None => None,
        };
        found.push(VerseThere {
            sure: there.sure && (from.sure || open.info.id == read.info.id),
            module: open.info.id.clone(),
            chapter,
            verse,
            text: text.filter(|text| !text.is_empty()),
        });
    }
    Ok(found)
}

/// Every commentary the app has, in the order to offer them.
pub fn list_commentaries(commentaries: &Commentaries) -> Vec<ModuleInfo> {
    commentaries
        .0
        .iter()
        .map(|(info, _)| info.clone())
        .collect()
}

/// A commentary's entries on a chapter: the introductions, then every entry that reaches
/// into it.
pub fn commentary_chapter(
    library: &Library,
    commentaries: &Commentaries,
    id: &str,
    book: &str,
    chapter: u16,
    module: Option<&str>,
) -> Result<Vec<Entry>, String> {
    let read = library.open_or_active(module)?;
    let counting = library.counting(&read);
    let commentary = commentaries.get(id)?;
    let mut seen = HashSet::new();
    let mut found = Vec::new();
    for kjv in counting.kjv_chapters(book, chapter) {
        let entries = commentary
            .chapter(book, kjv)
            .map_err(|error| error.to_string())?;
        for mut entry in entries {
            if !seen.insert((entry.chapter, entry.verse)) {
                continue;
            }
            if entry.verse == 0 {
                if kjv != chapter {
                    continue;
                }
            } else {
                let own = |at| counting.own(book, at).unwrap_or(at);
                // An entry on a psalm's first verse is on its title too, if that is counted.
                if book != "PSA" || entry.verse != 1 {
                    (entry.chapter, entry.verse) = own((entry.chapter, entry.verse));
                }
                (entry.end_chapter, entry.end_verse) = own((entry.end_chapter, entry.end_verse));
                if entry.chapter > chapter || entry.end_chapter < chapter {
                    continue;
                }
            }
            for node in &mut entry.nodes {
                if let Node::Text(text) = node
                    && let Some(passage) = &mut text.reference
                {
                    counting.renumber_passage(passage);
                }
            }
            found.push(entry);
        }
    }
    Ok(found)
}

/// A commentary's short outline of a chapter, from its introduction to the chapter, with the
/// commentary's name, when it has one. Verses are numbered as the KJV numbers them.
pub fn commentary_outline(
    commentaries: &Commentaries,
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
/// none when the app has no cross-references.
pub fn cross_references(
    library: &Library,
    links: &Links,
    book: &str,
    chapter: u16,
    module: Option<&str>,
) -> Result<Option<ChapterLinks>, String> {
    let Some((info, references)) = &links.0 else {
        return Ok(None);
    };
    let read = library.open_or_active(module)?;
    let counting = library.counting(&read);
    let references = references
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    let mut links = Vec::new();
    for kjv in counting.kjv_chapters(book, chapter) {
        let from = references
            .chapter(book, kjv)
            .map_err(|error| error.to_string())?;
        for mut link in from {
            if let Some((own, verse)) = counting.own(book, (kjv, link.verse))
                && own == chapter
            {
                link.verse = verse;
                counting.renumber_passage(&mut link.to);
                links.push(link);
            }
        }
    }
    links.sort_by_key(|link| (link.verse, Reverse(link.votes)));
    // Two of the KJV's verses may be one here, and lead to the same place.
    let mut seen = HashSet::new();
    links.retain(|link| seen.insert((link.verse, link.to.clone())));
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
    /// Those most readers look for, which the index puts first.
    groups: Vec<TopicGroup>,
}

/// Every theme of the topical index by name; none when the app has no index.
pub fn theme_names(themes: &Themes) -> Result<Option<ThemeNames>, String> {
    let Some((info, topics)) = themes.index() else {
        return Ok(None);
    };
    let names = topics.names().map_err(|error| error.to_string())?;
    let groups = topics.picked().map_err(|error| error.to_string())?;
    Ok(Some(ThemeNames {
        info: info.clone(),
        names,
        groups,
    }))
}

/// A theme of the topical index, with its lines and passages; none when there is no such
/// theme, or no index.
pub fn theme(
    library: &Library,
    themes: &Themes,
    name: &str,
    module: Option<&str>,
) -> Result<Option<Topic>, String> {
    let Some((_, topics)) = themes.index() else {
        return Ok(None);
    };
    let read = library.open_or_active(module)?;
    let counting = library.counting(&read);
    let mut topic = topics.topic(name).map_err(|error| error.to_string())?;
    if let Some(topic) = &mut topic {
        let lines = topic.lines.iter_mut().flat_map(|line| &mut line.passages);
        for passage in lines.chain(&mut topic.best) {
            counting.renumber_passage(passage);
        }
    }
    Ok(topic)
}

/// The themes that name verses of a chapter: verse by verse, those that name a verse most
/// narrowly first. None without an index.
pub fn chapter_themes(
    library: &Library,
    themes: &Themes,
    book: &str,
    chapter: u16,
    module: Option<&str>,
) -> Result<Vec<TopicMention>, String> {
    let Some((_, topics)) = themes.index() else {
        return Ok(Vec::new());
    };
    let read = library.open_or_active(module)?;
    let counting = library.counting(&read);
    let mut found = Vec::new();
    for kjv in counting.kjv_chapters(book, chapter) {
        let mentions = topics
            .chapter(book, kjv)
            .map_err(|error| error.to_string())?;
        for mut mention in mentions {
            let own = |at| counting.own(book, at).unwrap_or(at);
            let from = own((kjv, mention.verse));
            let to = match mention.end_verse {
                // On into the next chapter.
                u16::MAX => (from.0.max(chapter), u16::MAX),
                last => own((kjv, last)),
            };
            if from.0 <= chapter && to.0 >= chapter {
                mention.verse = if from.0 == chapter { from.1 } else { 1 };
                mention.end_verse = if to.0 == chapter { to.1 } else { u16::MAX };
                found.push(mention);
            }
        }
    }
    found.sort_by_key(|mention| mention.verse);
    Ok(found)
}

/// The lexicon's entries for Strong's numbers, in the order asked and each once, leaving out
/// any it does not have; none when the app has no lexicon.
pub fn lexicon_entries(
    words: &Words,
    numbers: &[String],
) -> Result<Option<LexiconEntries>, String> {
    let Some((info, lexicon)) = &words.0 else {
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

/// A word of the original to study: its entry, the words akin to it, and every use of it in a
/// Bible (the one being read, unless another is named) with what it is called there, under the
/// numbers of `counted_as` as in [`get_chapter`]. None when
/// the app has no lexicon, or the lexicon no such word.
pub fn word_study(
    library: &Library,
    words: &Words,
    number: &str,
    module: Option<&str>,
    counted_as: Option<&str>,
) -> Result<Option<WordStudy>, String> {
    let Some((info, lexicon)) = &words.0 else {
        return Ok(None);
    };
    let (entry, related) = {
        let lexicon = lexicon
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let Some(entry) = lexicon.entry(number).map_err(|error| error.to_string())? else {
            return Ok(None);
        };
        let related = lexicon.related(&entry).map_err(|error| error.to_string())?;
        (entry, related)
    };
    let mut uses = library
        .open_or_active(module)?
        .module()
        .uses_of(number)
        .map_err(|error| error.to_string())?;
    if let Some(read) = counted_as {
        let read = library.open_or_active(Some(read))?;
        let counting = library.counting(&read);
        for one in &mut uses {
            if let Some(own) = counting.own(&one.book, (one.chapter, one.verse)) {
                (one.chapter, one.verse) = own;
            }
        }
    }
    Ok(Some(WordStudy {
        info: info.clone(),
        entry,
        related,
        uses,
    }))
}

/// The guide to a chapter in the language of the translation being read, or in English when
/// there are none in that language; none when no guide has been written to the chapter.
pub fn chapter_guide(
    guides: &ChapterGuides,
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

/// The people and places a chapter names, verse by verse.
pub fn chapter_names(
    library: &Library,
    people: &PeoplePlaces,
    book: &str,
    chapter: u16,
    module: Option<&str>,
) -> Result<Vec<Mention>, String> {
    let read = library.open_or_active(module)?;
    let counting = library.counting(&read);
    let study = people.study()?;
    let mut found = Vec::new();
    for kjv in counting.kjv_chapters(book, chapter) {
        let mentions = study
            .chapter(book, kjv)
            .map_err(|error| error.to_string())?;
        for mut mention in mentions {
            if let Some((own, verse)) = counting.own(book, (kjv, mention.verse))
                && own == chapter
            {
                mention.verse = verse;
                found.push(mention);
            }
        }
    }
    Ok(found)
}

/// The words of a chapter that name people and places, in a translation without Strong's
/// numbers: `module`, or the one being read. The first time, the names are found in the
/// whole translation, which takes a moment, so it runs away from the main thread.
pub fn names_in_text(
    library: &Library,
    people: &PeoplePlaces,
    book: &str,
    chapter: u16,
    module: Option<&str>,
) -> Result<Vec<NamedWord>, String> {
    let read = library.open_or_active(module)?;
    Ok(read
        .names(people, library.counting(&read))?
        .chapter(book, chapter)
        .to_vec())
}

/// A commentary's entries that cover one verse, both numbered as the KJV numbers them.
pub fn commentary_verse(
    commentaries: &Commentaries,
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
pub fn person_or_place(
    library: &Library,
    people: &PeoplePlaces,
    id: &str,
    module: Option<&str>,
) -> Result<Card, String> {
    let read = library.open_or_active(module)?;
    let counting = library.counting(&read);
    let mut card = people
        .study()?
        .card(id)
        .map_err(|error| error.to_string())?;
    for sample in &mut card.samples {
        if let Some(own) = counting.own(&sample.book, (sample.chapter, sample.verse)) {
            (sample.chapter, sample.verse) = own;
        }
    }
    Ok(card)
}

/// Every place with a point, for the map of the Bible lands: the most often named first.
pub fn places_on_map(people: &PeoplePlaces) -> Result<Vec<MapPlace>, String> {
    people
        .study()?
        .places_on_map()
        .map_err(|error| error.to_string())
}

/// The most verses one search hands over at a time.
const PAGE_LIMIT: usize = 500;

/// Searches the text. Runs away from the main thread, so a first search that has to wait
/// for the index never holds up the window.
pub fn search(
    library: &Library,
    query: &str,
    offset: usize,
    limit: usize,
) -> Result<SearchResults, String> {
    let open = library.active()?;
    let index = open.index()?;
    let module = open.module();
    index
        .search(&module, query, offset, limit.min(PAGE_LIMIT))
        .map_err(|error| error.to_string())
}

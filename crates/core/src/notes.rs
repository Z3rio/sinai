//! The reader's own writing and marks: notes, highlights, favourites, chapters read, the
//! reading plan they follow, the verses they learn by heart ([`crate::by_heart`]) and their
//! prayers ([`crate::prayers`]).
//!
//! They live in a file of their own, a [`Notebook`], kept apart from the modules: a module is a
//! translation anyone can have, a notebook belongs to one person. A notebook is an `SQLite` file
//! with `application_id` `0x5349_4E4E` (`SINN`) and `user_version` 6. A notebook of version 1
//! (without marks), 2 (without a plan), 3 (without a plan's restart), 4 (without verses by
//! heart and prayers) or 5 (without the time for a day) is brought up to date when it is opened.
//!
//! # Ready for sync
//!
//! Nothing is ever deleted outright. A removed note, highlight, mark or plan stays behind as a marker with
//! its content cleared, so another device can learn that it is gone. Every change also marks
//! the row as not yet sent (`dirty`) and records when it was made, and each notebook has a
//! random device id. [`crate::sync`] builds on all of that.
//!
//! Times are milliseconds since the Unix epoch and are passed in by the caller, because not
//! every platform the core runs on has a system clock it can read.

use std::path::Path;

use rusqlite::{Connection, OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};

use crate::{Error, Result};

const APPLICATION_ID: i32 = 0x5349_4E4E;
const VERSION: i32 = 6;

const SCHEMA: &str = "
CREATE TABLE meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
) WITHOUT ROWID;

CREATE TABLE notes (
    id          TEXT PRIMARY KEY,
    title       TEXT,
    body        TEXT NOT NULL,
    book        TEXT,
    chapter     INTEGER,
    verse       INTEGER,
    end_chapter INTEGER,
    end_verse   INTEGER,
    created     INTEGER NOT NULL,
    updated     INTEGER NOT NULL,
    deleted     INTEGER NOT NULL DEFAULT 0,
    dirty       INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX notes_by_place ON notes (book, chapter, end_chapter) WHERE deleted = 0;
CREATE INDEX notes_by_time ON notes (updated) WHERE deleted = 0;

CREATE TABLE highlights (
    book    TEXT NOT NULL,
    chapter INTEGER NOT NULL,
    verse   INTEGER NOT NULL,
    colour  TEXT,
    updated INTEGER NOT NULL,
    dirty   INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (book, chapter, verse)
) WITHOUT ROWID;
";

/// Marks the reader sets on a place: `kind` is `favourite`, `read` or `watched` (the chapter's
/// film, watched to its end), a `verse` of 0 stands for the whole chapter, and `marked` is 0 once
/// the mark is taken away again. A question read on Learn is a mark too, `learned`: its name
/// stands where a book's code does, and its chapter and verse are 0.
const MARKS: &str = "
CREATE TABLE marks (
    kind    TEXT NOT NULL,
    book    TEXT NOT NULL,
    chapter INTEGER NOT NULL,
    verse   INTEGER NOT NULL,
    marked  INTEGER NOT NULL,
    updated INTEGER NOT NULL,
    dirty   INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (kind, book, chapter, verse)
) WITHOUT ROWID;
";

/// The reading plan the reader follows: one row, kept with `plan` and `start` cleared once the
/// plan is stopped. `start` is the plan's first day as a local date, `2026-12-20`; `since`, once
/// the plan is read again, when that began; `minutes`, how long the reader has said a day may
/// take, which stays when the plan is stopped.
const PLAN: &str = "
CREATE TABLE plan (
    slot    INTEGER PRIMARY KEY CHECK (slot = 1),
    plan    TEXT,
    start   TEXT,
    updated INTEGER NOT NULL,
    dirty   INTEGER NOT NULL DEFAULT 1,
    since   INTEGER,
    minutes INTEGER
);
";

/// Verses learnt by heart, one row a passage, and prayers. A verse taken out of those learnt
/// keeps its row, with no `due` date and its `gone_over` times (a JSON list of moments, which
/// keep the days they were gone over); a removed prayer keeps its id, with `deleted` set and its
/// words and passage cleared. `due` is a local date, `2026-12-26`.
const PRACTICE: &str = "
CREATE TABLE by_heart (
    book        TEXT NOT NULL,
    chapter     INTEGER NOT NULL,
    verse       INTEGER NOT NULL,
    end_chapter INTEGER NOT NULL,
    end_verse   INTEGER NOT NULL,
    added       INTEGER NOT NULL,
    step        INTEGER NOT NULL,
    due         TEXT,
    gone_over   TEXT NOT NULL,
    updated     INTEGER NOT NULL,
    dirty       INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (book, chapter, verse, end_chapter, end_verse)
) WITHOUT ROWID;

CREATE TABLE prayers (
    id          TEXT PRIMARY KEY,
    body        TEXT NOT NULL,
    book        TEXT,
    chapter     INTEGER,
    verse       INTEGER,
    end_chapter INTEGER,
    end_verse   INTEGER,
    created     INTEGER NOT NULL,
    answered    INTEGER,
    updated     INTEGER NOT NULL,
    deleted     INTEGER NOT NULL DEFAULT 0,
    dirty       INTEGER NOT NULL DEFAULT 1
);
";

const FAVOURITE: &str = "favourite";
const READ: &str = "read";
const WATCHED: &str = "watched";
const LEARNED: &str = "learned";

/// The verses a note is about: from one verse to another, in one book.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Passage {
    /// The USFM book code.
    pub book: String,
    /// The chapter of the first verse.
    pub chapter: u16,
    /// The first verse.
    pub verse: u16,
    /// The chapter of the last verse.
    pub end_chapter: u16,
    /// The last verse. The same as `verse` for a note on one verse.
    pub end_verse: u16,
}

/// A note, on a passage or standing on its own.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Note {
    /// A random id, the same on every device.
    pub id: String,
    /// The title of a study note. Notes on a passage usually have none.
    pub title: Option<String>,
    /// What the reader wrote.
    pub body: String,
    /// The verses the note is about. A study note has none.
    pub passage: Option<Passage>,
    /// When the note was written, in milliseconds since the Unix epoch.
    pub created: i64,
    /// When it was last changed.
    pub updated: i64,
}

/// A note as it is about to be saved: a new one without an id, or a change to one with an id.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct NoteDraft {
    /// The note to change, or none for a new note.
    pub id: Option<String>,
    /// The title of a study note.
    pub title: Option<String>,
    /// What the reader wrote.
    pub body: String,
    /// The verses the note is about.
    pub passage: Option<Passage>,
}

/// The colours a verse can be highlighted in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Colour {
    /// Yellow, the colour of a highlighter pen.
    Yellow,
    /// Green.
    Green,
    /// Blue.
    Blue,
    /// Pink.
    Pink,
    /// Purple.
    Purple,
}

impl Colour {
    const ALL: [Self; 5] = [
        Self::Yellow,
        Self::Green,
        Self::Blue,
        Self::Pink,
        Self::Purple,
    ];

    fn name(self) -> &'static str {
        match self {
            Self::Yellow => "yellow",
            Self::Green => "green",
            Self::Blue => "blue",
            Self::Pink => "pink",
            Self::Purple => "purple",
        }
    }

    fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|colour| colour.name() == name)
    }
}

/// A highlighted verse of a chapter.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Highlight {
    /// The verse number.
    pub verse: u16,
    /// Its colour.
    pub colour: Colour,
}

/// A highlighted verse, wherever it is.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Highlighted {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
    /// The verse number.
    pub verse: u16,
    /// Its colour.
    pub colour: Colour,
    /// When it was highlighted, in milliseconds since the Unix epoch.
    pub marked: i64,
}

/// A chapter the reader marked as read.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReadChapter {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
    /// When it was marked as read, in milliseconds since the Unix epoch.
    pub read: i64,
}

/// A chapter whose film the reader watched to its end.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct WatchedChapter {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
    /// When it was last watched to its end, in milliseconds since the Unix epoch.
    pub watched: i64,
}

/// A question on Learn that the reader has read.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LearnedQuestion {
    /// The name the interface knows the question by.
    pub question: String,
    /// When it was marked as read, in milliseconds since the Unix epoch.
    pub learned: i64,
}

/// A favourite: one verse, or a whole chapter.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Favourite {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
    /// The verse, or none for the whole chapter.
    pub verse: Option<u16>,
    /// When it was made a favourite.
    pub added: i64,
}

/// What the reader marked in one chapter.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChapterMarks {
    /// The chapter was marked as read.
    pub read: bool,
    /// The whole chapter is a favourite.
    pub favourite: bool,
    /// Its favourite verses, in order.
    pub favourite_verses: Vec<u16>,
}

/// The reading plan the reader follows.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FollowedPlan {
    /// The plan's id, from [`crate::plans::PLANS`], or from a newer version of the app.
    pub plan: String,
    /// Its first day, as a local date such as `2026-12-20`.
    pub start: String,
    /// When it was started or last moved, in milliseconds since the Unix epoch.
    pub updated: i64,
    /// Once the plan is read again, when that began: only chapters marked read since count.
    /// Otherwise every chapter read counts, from before the plan began too.
    pub since: Option<i64>,
}

/// The reader's notes, highlights and marks, in one file.
pub struct Notebook {
    conn: Connection,
}

impl Notebook {
    /// Opens the notebook at `path`, creating it if there is no file there yet.
    ///
    /// The file is kept in write-ahead mode, so one connection can sync while another writes.
    pub fn open(path: &Path) -> Result<Self> {
        let notebook = Self::prepare(Connection::open(path)?)?;
        notebook
            .conn
            .pragma_update_and_check(None, "journal_mode", "WAL", |_| Ok(()))?;
        Ok(notebook)
    }

    /// A notebook that lives in memory only, for tests and previews.
    pub fn in_memory() -> Result<Self> {
        Self::prepare(Connection::open_in_memory()?)
    }

    fn prepare(conn: Connection) -> Result<Self> {
        let application_id: i32 =
            conn.pragma_query_value(None, "application_id", |row| row.get(0))?;
        let version: i32 = conn.pragma_query_value(None, "user_version", |row| row.get(0))?;
        let tables: i64 =
            conn.query_row("SELECT count(*) FROM sqlite_schema", [], |row| row.get(0))?;

        if application_id == 0 && version == 0 && tables == 0 {
            conn.execute_batch(&format!(
                "BEGIN;
                 {SCHEMA}
                 {MARKS}
                 {PLAN}
                 {PRACTICE}
                 PRAGMA application_id = {APPLICATION_ID};
                 PRAGMA user_version = {VERSION};
                 COMMIT;"
            ))?;
            conn.execute(
                "INSERT INTO meta (key, value) VALUES ('device', ?1)",
                [random_id()?],
            )?;
        } else if application_id != APPLICATION_ID {
            return Err(Error::NotANotebook);
        } else if (1..VERSION).contains(&version) {
            // Marks came with version 2, the plan with version 3, its restart with version 4,
            // verses by heart and prayers with version 5, and the time for a day with version
            // 6. Another device may already have synced some, which this one skipped as a kind
            // of record, or a part of one, it did not know: so pull everything again.
            let marks = if version == 1 { MARKS } else { "" };
            let plan = match version {
                1 | 2 => PLAN,
                3 => {
                    "ALTER TABLE plan ADD COLUMN since INTEGER;
                     ALTER TABLE plan ADD COLUMN minutes INTEGER;"
                }
                _ => "ALTER TABLE plan ADD COLUMN minutes INTEGER;",
            };
            let practice = if version < 5 { PRACTICE } else { "" };
            conn.execute_batch(&format!(
                "BEGIN;
                 {marks}
                 {plan}
                 {practice}
                 DELETE FROM meta WHERE key = 'sync.cursor';
                 PRAGMA user_version = {VERSION};
                 COMMIT;"
            ))?;
        } else if version != VERSION {
            return Err(Error::UnsupportedNotebook(version));
        }
        Ok(Self { conn })
    }

    pub(crate) fn conn(&self) -> &Connection {
        &self.conn
    }

    pub(crate) fn conn_mut(&mut self) -> &mut Connection {
        &mut self.conn
    }

    /// The random id of this device's copy of the notebook.
    pub fn device(&self) -> Result<String> {
        Ok(self
            .conn
            .query_row("SELECT value FROM meta WHERE key = 'device'", [], |row| {
                row.get(0)
            })?)
    }

    /// Saves a new note or a change to one, and returns it as saved.
    pub fn save_note(&mut self, draft: NoteDraft, now: i64) -> Result<Note> {
        let passage = draft.passage.as_ref();
        let place = (
            passage.map(|p| p.book.as_str()),
            passage.map(|p| p.chapter),
            passage.map(|p| p.verse),
            passage.map(|p| p.end_chapter),
            passage.map(|p| p.end_verse),
        );
        let id = if let Some(id) = draft.id {
            let changed = self.conn.execute(
                "UPDATE notes SET title = ?2, body = ?3, book = ?4, chapter = ?5, verse = ?6,
                     end_chapter = ?7, end_verse = ?8, updated = ?9, dirty = 1
                 WHERE id = ?1 AND deleted = 0",
                params![
                    id,
                    draft.title,
                    draft.body,
                    place.0,
                    place.1,
                    place.2,
                    place.3,
                    place.4,
                    now
                ],
            )?;
            if changed == 0 {
                return Err(Error::NoteNotFound(id));
            }
            id
        } else {
            let id = random_id()?;
            self.conn.execute(
                "INSERT INTO notes (id, title, body, book, chapter, verse, end_chapter, end_verse,
                     created, updated)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)",
                params![
                    id,
                    draft.title,
                    draft.body,
                    place.0,
                    place.1,
                    place.2,
                    place.3,
                    place.4,
                    now
                ],
            )?;
            id
        };
        self.note(&id)?.ok_or(Error::NoteNotFound(id))
    }

    /// Removes a note. Its id stays behind, without its content, so the removal can be synced.
    pub fn delete_note(&mut self, id: &str, now: i64) -> Result<()> {
        self.conn.execute(
            "UPDATE notes SET title = NULL, body = '', book = NULL, chapter = NULL, verse = NULL,
                 end_chapter = NULL, end_verse = NULL, deleted = 1, updated = ?2, dirty = 1
             WHERE id = ?1",
            params![id, now],
        )?;
        Ok(())
    }

    /// One note, unless it does not exist or was removed.
    pub fn note(&self, id: &str) -> Result<Option<Note>> {
        Ok(self
            .conn
            .prepare_cached(&format!("{SELECT_NOTE} WHERE id = ?1 AND deleted = 0"))?
            .query_row([id], note_from_row)
            .optional()?)
    }

    /// The notes on passages that reach into a chapter, in the order of the text.
    pub fn notes_in_chapter(&self, book: &str, chapter: u16) -> Result<Vec<Note>> {
        let mut statement = self.conn.prepare_cached(&format!(
            "{SELECT_NOTE}
             WHERE deleted = 0 AND book = ?1 AND chapter <= ?2 AND end_chapter >= ?2
             ORDER BY chapter, verse, end_chapter, end_verse, created"
        ))?;
        let notes = statement
            .query_map(params![book, chapter], note_from_row)?
            .collect::<rusqlite::Result<_>>()?;
        Ok(notes)
    }

    /// Every note, most recently changed first. With a `filter`, only notes whose title or text
    /// contains it, ignoring the case of English letters.
    pub fn list_notes(&self, filter: &str) -> Result<Vec<Note>> {
        let pattern = format!(
            "%{}%",
            filter
                .trim()
                .replace('\\', "\\\\")
                .replace('%', "\\%")
                .replace('_', "\\_")
        );
        let mut statement = self.conn.prepare_cached(&format!(
            "{SELECT_NOTE}
             WHERE deleted = 0
               AND (body LIKE ?1 ESCAPE '\\' OR coalesce(title, '') LIKE ?1 ESCAPE '\\')
             ORDER BY updated DESC, created DESC"
        ))?;
        let notes = statement
            .query_map([pattern], note_from_row)?
            .collect::<rusqlite::Result<_>>()?;
        Ok(notes)
    }

    /// The highlighted verses of a chapter, in order.
    pub fn highlights(&self, book: &str, chapter: u16) -> Result<Vec<Highlight>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT verse, colour FROM highlights
             WHERE book = ?1 AND chapter = ?2 AND colour IS NOT NULL
             ORDER BY verse",
        )?;
        let mut rows = statement.query(params![book, chapter])?;
        let mut found = Vec::new();
        while let Some(row) = rows.next()? {
            let colour: String = row.get(1)?;
            // A colour this version does not know, perhaps from a newer one, is left alone.
            if let Some(colour) = Colour::from_name(&colour) {
                found.push(Highlight {
                    verse: row.get(0)?,
                    colour,
                });
            }
        }
        Ok(found)
    }

    /// Every highlighted verse, the most recently highlighted first.
    pub fn highlighted(&self) -> Result<Vec<Highlighted>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT book, chapter, verse, colour, updated FROM highlights
             WHERE colour IS NOT NULL
             ORDER BY updated DESC, book, chapter, verse",
        )?;
        let mut rows = statement.query([])?;
        let mut found = Vec::new();
        while let Some(row) = rows.next()? {
            let colour: String = row.get(3)?;
            if let Some(colour) = Colour::from_name(&colour) {
                found.push(Highlighted {
                    book: row.get(0)?,
                    chapter: row.get(1)?,
                    verse: row.get(2)?,
                    colour,
                    marked: row.get(4)?,
                });
            }
        }
        Ok(found)
    }

    /// Highlights verses `from` to `to` of a chapter in a colour, or with none, takes their
    /// highlight away.
    pub fn set_highlight(
        &mut self,
        book: &str,
        chapter: u16,
        verses: std::ops::RangeInclusive<u16>,
        colour: Option<Colour>,
        now: i64,
    ) -> Result<()> {
        let transaction = self.conn.transaction()?;
        {
            let mut statement = transaction.prepare_cached(
                "INSERT INTO highlights (book, chapter, verse, colour, updated, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, 1)
                 ON CONFLICT (book, chapter, verse)
                 DO UPDATE SET colour = excluded.colour, updated = excluded.updated, dirty = 1",
            )?;
            for verse in verses {
                statement.execute(params![book, chapter, verse, colour.map(Colour::name), now])?;
            }
        }
        transaction.commit()?;
        Ok(())
    }

    /// Marks a chapter as read, or as not read again.
    pub fn set_read(&mut self, book: &str, chapter: u16, read: bool, now: i64) -> Result<()> {
        self.set_marks(READ, book, chapter, 0..=0, read, now)
    }

    /// Every chapter marked as read, the most recently read first.
    pub fn read_chapters(&self) -> Result<Vec<ReadChapter>> {
        let read = self.chapters_marked(READ)?;
        Ok(read
            .into_iter()
            .map(|(book, chapter, read)| ReadChapter {
                book,
                chapter,
                read,
            })
            .collect())
    }

    /// Marks a chapter's film as watched to its end. Watched again, it keeps the later time.
    pub fn set_watched(&mut self, book: &str, chapter: u16, now: i64) -> Result<()> {
        self.set_marks(WATCHED, book, chapter, 0..=0, true, now)
    }

    /// Every chapter whose film was watched to its end, the most recently watched first.
    pub fn watched_chapters(&self) -> Result<Vec<WatchedChapter>> {
        let watched = self.chapters_marked(WATCHED)?;
        Ok(watched
            .into_iter()
            .map(|(book, chapter, watched)| WatchedChapter {
                book,
                chapter,
                watched,
            })
            .collect())
    }

    /// Marks a question on Learn as read, or as not read again.
    pub fn set_learned(&mut self, question: &str, learned: bool, now: i64) -> Result<()> {
        self.set_marks(LEARNED, question, 0, 0..=0, learned, now)
    }

    /// Every question marked as read, the most recently read first.
    pub fn learned_questions(&self) -> Result<Vec<LearnedQuestion>> {
        let learned = self.chapters_marked(LEARNED)?;
        Ok(learned
            .into_iter()
            .map(|(question, _, learned)| LearnedQuestion { question, learned })
            .collect())
    }

    /// The chapters with a mark of one kind on the whole of them, and when it was set: the
    /// latest first.
    fn chapters_marked(&self, kind: &str) -> Result<Vec<(String, u16, i64)>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT book, chapter, updated FROM marks
             WHERE kind = ?1 AND verse = 0 AND marked = 1
             ORDER BY updated DESC, book, chapter",
        )?;
        let marked = statement
            .query_map([kind], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?
            .collect::<rusqlite::Result<_>>()?;
        Ok(marked)
    }

    /// Makes verses of a chapter favourites, or with no verses the whole chapter; or with
    /// `favourite` false, takes them out of the favourites.
    pub fn set_favourite(
        &mut self,
        book: &str,
        chapter: u16,
        verses: Option<std::ops::RangeInclusive<u16>>,
        favourite: bool,
        now: i64,
    ) -> Result<()> {
        self.set_marks(
            FAVOURITE,
            book,
            chapter,
            verses.unwrap_or(0..=0),
            favourite,
            now,
        )
    }

    /// Every favourite, the most recently added first, and verses added together in order.
    pub fn favourites(&self) -> Result<Vec<Favourite>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT book, chapter, verse, updated FROM marks
             WHERE kind = 'favourite' AND marked = 1
             ORDER BY updated DESC, book, chapter, verse",
        )?;
        let favourites = statement
            .query_map([], |row| {
                let verse: u16 = row.get(2)?;
                Ok(Favourite {
                    book: row.get(0)?,
                    chapter: row.get(1)?,
                    verse: (verse > 0).then_some(verse),
                    added: row.get(3)?,
                })
            })?
            .collect::<rusqlite::Result<_>>()?;
        Ok(favourites)
    }

    /// What is marked in one chapter.
    pub fn chapter_marks(&self, book: &str, chapter: u16) -> Result<ChapterMarks> {
        let mut statement = self.conn.prepare_cached(
            "SELECT kind, verse FROM marks
             WHERE book = ?1 AND chapter = ?2 AND marked = 1
             ORDER BY verse",
        )?;
        let mut rows = statement.query(params![book, chapter])?;
        let mut marks = ChapterMarks::default();
        while let Some(row) = rows.next()? {
            let kind: String = row.get(0)?;
            let verse: u16 = row.get(1)?;
            match (kind.as_str(), verse) {
                (READ, 0) => marks.read = true,
                (FAVOURITE, 0) => marks.favourite = true,
                (FAVOURITE, verse) => marks.favourite_verses.push(verse),
                // A film watched is not the chapter's own mark, and a kind of mark from a newer
                // version is left alone.
                _ => {}
            }
        }
        Ok(marks)
    }

    /// The reading plan the reader follows, if any.
    pub fn plan(&self) -> Result<Option<FollowedPlan>> {
        Ok(self
            .conn
            .query_row(
                "SELECT plan, start, updated, since FROM plan
                 WHERE slot = 1 AND plan IS NOT NULL AND start IS NOT NULL",
                [],
                |row| {
                    Ok(FollowedPlan {
                        plan: row.get(0)?,
                        start: row.get(1)?,
                        updated: row.get(2)?,
                        since: row.get(3)?,
                    })
                },
            )
            .optional()?)
    }

    /// Follows a reading plan from its first day, `start`, a local date such as `2026-12-20`.
    /// Following another plan takes the place of the one before; starting the same plan again
    /// moves its first day, and a plan being read again goes on being read again.
    pub fn start_plan(&mut self, plan: &str, start: &str, now: i64) -> Result<()> {
        if !is_date(start) {
            return Err(Error::NotADate(start.to_owned()));
        }
        let since = self
            .plan()?
            .filter(|followed| followed.plan == plan)
            .and_then(|followed| followed.since);
        self.write_plan(Some(plan), Some(start), since, now)
    }

    /// Reads a plan again from `start`: only chapters marked read from `now` on count, so a
    /// plan read to the end can be read once more. The chapters read before stay read.
    pub fn restart_plan(&mut self, plan: &str, start: &str, now: i64) -> Result<()> {
        if !is_date(start) {
            return Err(Error::NotADate(start.to_owned()));
        }
        self.write_plan(Some(plan), Some(start), Some(now), now)
    }

    /// Stops following the reading plan. The chapters read stay read.
    pub fn stop_plan(&mut self, now: i64) -> Result<()> {
        self.write_plan(None, None, None, now)
    }

    /// How long the reader has said a day may take, in minutes, if they have said.
    pub fn day_minutes(&self) -> Result<Option<u16>> {
        Ok(self
            .conn
            .query_row("SELECT minutes FROM plan WHERE slot = 1", [], |row| {
                row.get::<_, Option<u16>>(0)
            })
            .optional()?
            .flatten())
    }

    /// Says how long a day may take, or with None that it takes what it takes. The plans are
    /// made for that time from then on ([`crate::plans::Definition::make_for`]), so `start`
    /// moves the first day of the one followed to where the reader's place falls in it; with no
    /// plan followed it is passed over. The time is kept with the plan, followed or stopped:
    /// they travel as one record.
    pub fn set_day_minutes(
        &mut self,
        minutes: Option<u16>,
        start: Option<&str>,
        now: i64,
    ) -> Result<()> {
        if let Some(start) = start.filter(|start| !is_date(start)) {
            return Err(Error::NotADate(start.to_owned()));
        }
        self.conn.execute(
            "INSERT INTO plan (slot, minutes, updated, dirty) VALUES (1, ?1, ?3, 1)
             ON CONFLICT (slot) DO UPDATE SET minutes = excluded.minutes,
                 start = CASE WHEN plan.plan IS NULL THEN plan.start
                              ELSE coalesce(?2, plan.start) END,
                 updated = excluded.updated, dirty = 1",
            params![minutes.filter(|&minutes| minutes > 0), start, now],
        )?;
        Ok(())
    }

    fn write_plan(
        &mut self,
        plan: Option<&str>,
        start: Option<&str>,
        since: Option<i64>,
        now: i64,
    ) -> Result<()> {
        self.conn.execute(
            "INSERT INTO plan (slot, plan, start, since, updated, dirty) VALUES (1, ?1, ?2, ?3, ?4, 1)
             ON CONFLICT (slot) DO UPDATE SET plan = excluded.plan, start = excluded.start,
                 since = excluded.since, updated = excluded.updated, dirty = 1",
            params![plan, start, since, now],
        )?;
        Ok(())
    }

    fn set_marks(
        &mut self,
        kind: &str,
        book: &str,
        chapter: u16,
        verses: std::ops::RangeInclusive<u16>,
        marked: bool,
        now: i64,
    ) -> Result<()> {
        let transaction = self.conn.transaction()?;
        {
            let mut statement = transaction.prepare_cached(
                "INSERT INTO marks (kind, book, chapter, verse, marked, updated, dirty)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1)
                 ON CONFLICT (kind, book, chapter, verse)
                 DO UPDATE SET marked = excluded.marked, updated = excluded.updated, dirty = 1",
            )?;
            for verse in verses {
                statement.execute(params![kind, book, chapter, verse, marked, now])?;
            }
        }
        transaction.commit()?;
        Ok(())
    }
}

const SELECT_NOTE: &str = "SELECT id, title, body, book, chapter, verse, end_chapter, end_verse,
    created, updated FROM notes";

fn note_from_row(row: &Row<'_>) -> rusqlite::Result<Note> {
    let book: Option<String> = row.get(3)?;
    let passage = match book {
        Some(book) => Some(Passage {
            book,
            chapter: row.get(4)?,
            verse: row.get(5)?,
            end_chapter: row.get(6)?,
            end_verse: row.get(7)?,
        }),
        None => None,
    };
    Ok(Note {
        id: row.get(0)?,
        title: row.get(1)?,
        body: row.get(2)?,
        passage,
        created: row.get(8)?,
        updated: row.get(9)?,
    })
}

/// Whether `text` is a date written as `2026-12-20`.
pub(crate) fn is_date(text: &str) -> bool {
    let parts: Vec<&str> = text.split('-').collect();
    let number = |part: &str, digits: usize, low: u32, high: u32| {
        part.len() == digits
            && part.bytes().all(|byte| byte.is_ascii_digit())
            && part.parse::<u32>().is_ok_and(|n| (low..=high).contains(&n))
    };
    matches!(parts.as_slice(), [year, month, day]
        if number(year, 4, 1, 9999) && number(month, 2, 1, 12) && number(day, 2, 1, 31))
}

/// 128 random bits, written as 32 hexadecimal digits.
pub(crate) fn random_id() -> Result<String> {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).map_err(|error| Error::Random(error.to_string()))?;
    Ok(bytes
        .iter()
        .fold(String::with_capacity(32), |mut hex, byte| {
            use std::fmt::Write as _;
            let _ = write!(hex, "{byte:02x}");
            hex
        }))
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use tempfile::TempDir;

    use super::*;

    fn passage(book: &str, chapter: u16, verse: u16, end_chapter: u16, end_verse: u16) -> Passage {
        Passage {
            book: book.into(),
            chapter,
            verse,
            end_chapter,
            end_verse,
        }
    }

    fn draft(body: &str, passage: Option<Passage>) -> NoteDraft {
        NoteDraft {
            id: None,
            title: None,
            body: body.into(),
            passage,
        }
    }

    #[test]
    fn a_new_file_becomes_a_notebook_and_opens_again() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("notes.sqlite");
        let device = {
            let mut notebook = Notebook::open(&path).unwrap();
            notebook.save_note(draft("Kept", None), 1).unwrap();
            notebook.device().unwrap()
        };
        let notebook = Notebook::open(&path).unwrap();
        assert_eq!(notebook.device().unwrap(), device);
        assert_eq!(device.len(), 32);
        assert_eq!(notebook.list_notes("").unwrap()[0].body, "Kept");
    }

    #[test]
    fn a_notebook_of_version_one_gains_marks_and_keeps_its_notes() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("notes.sqlite");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(&format!(
                "{SCHEMA}
                 PRAGMA application_id = {APPLICATION_ID};
                 PRAGMA user_version = 1;
                 INSERT INTO meta (key, value) VALUES ('device', 'old'), ('sync.cursor', '9.x');
                 INSERT INTO notes (id, body, created, updated) VALUES ('n', 'Kept', 1, 1);"
            ))
            .unwrap();
        }
        let mut notebook = Notebook::open(&path).unwrap();
        assert_eq!(notebook.list_notes("").unwrap()[0].body, "Kept");
        notebook.set_read("JHN", 3, true, 5).unwrap();
        assert!(notebook.chapter_marks("JHN", 3).unwrap().read);
        let cursor: Option<String> = notebook
            .conn
            .query_row(
                "SELECT value FROM meta WHERE key = 'sync.cursor'",
                [],
                |row| row.get(0),
            )
            .optional()
            .unwrap();
        assert_eq!(cursor, None);
        drop(notebook);
        // Opening it again finds it up to date.
        assert!(Notebook::open(&path).is_ok());
    }

    #[test]
    fn a_notebook_of_version_two_gains_a_plan_and_keeps_its_marks() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("notes.sqlite");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(&format!(
                "{SCHEMA}
                 {MARKS}
                 PRAGMA application_id = {APPLICATION_ID};
                 PRAGMA user_version = 2;
                 INSERT INTO meta (key, value) VALUES ('device', 'old'), ('sync.cursor', '9.x');
                 INSERT INTO marks (kind, book, chapter, verse, marked, updated)
                     VALUES ('read', 'JHN', 3, 0, 1, 4);"
            ))
            .unwrap();
        }
        let mut notebook = Notebook::open(&path).unwrap();
        assert!(notebook.chapter_marks("JHN", 3).unwrap().read);
        assert_eq!(notebook.plan().unwrap(), None);
        notebook.start_plan("gospels-30", "2026-12-20", 5).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().plan, "gospels-30");
        let version: i32 = notebook
            .conn
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap();
        assert_eq!(version, VERSION);
        // Plan records another device sent may have been skipped: everything is pulled again.
        let cursor: Option<String> = notebook
            .conn
            .query_row(
                "SELECT value FROM meta WHERE key = 'sync.cursor'",
                [],
                |row| row.get(0),
            )
            .optional()
            .unwrap();
        assert_eq!(cursor, None);
        drop(notebook);
        assert!(Notebook::open(&path).is_ok());
    }

    #[test]
    fn a_plan_read_to_the_end_can_be_read_again() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook.start_plan("gospels-30", "2026-11-01", 1).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().since, None);
        notebook.set_read("MAT", 1, true, 2).unwrap();

        notebook
            .restart_plan("gospels-30", "2026-12-20", 50)
            .unwrap();
        let again = notebook.plan().unwrap().unwrap();
        assert_eq!(
            (again.start.as_str(), again.since),
            ("2026-12-20", Some(50))
        );
        // The chapters read before stay read.
        assert_eq!(notebook.read_chapters().unwrap().len(), 1);
        // Moving its first day goes on reading it again.
        notebook.start_plan("gospels-30", "2026-12-22", 60).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().since, Some(50));
        // Another plan counts every chapter read again, and so does one stopped.
        notebook.start_plan("bible-year", "2026-12-22", 70).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().since, None);
        notebook
            .restart_plan("bible-year", "2026-12-23", 80)
            .unwrap();
        notebook.stop_plan(90).unwrap();
        notebook
            .start_plan("bible-year", "2026-12-24", 100)
            .unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().since, None);
        assert!(matches!(
            notebook.restart_plan("bible-year", "soon", 110),
            Err(Error::NotADate(_))
        ));
    }

    #[test]
    fn a_notebook_of_version_three_learns_to_read_a_plan_again() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("notes.sqlite");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(&format!(
                "{SCHEMA}
                 {MARKS}
                 CREATE TABLE plan (
                     slot    INTEGER PRIMARY KEY CHECK (slot = 1),
                     plan    TEXT,
                     start   TEXT,
                     updated INTEGER NOT NULL,
                     dirty   INTEGER NOT NULL DEFAULT 1
                 );
                 PRAGMA application_id = {APPLICATION_ID};
                 PRAGMA user_version = 3;
                 INSERT INTO meta (key, value) VALUES ('device', 'old'), ('sync.cursor', '9.x');
                 INSERT INTO plan (slot, plan, start, updated) VALUES (1, 'gospels-30', '2026-11-01', 4);"
            ))
            .unwrap();
        }
        let mut notebook = Notebook::open(&path).unwrap();
        let kept = notebook.plan().unwrap().unwrap();
        assert_eq!((kept.plan.as_str(), kept.since), ("gospels-30", None));
        notebook
            .restart_plan("gospels-30", "2026-12-20", 5)
            .unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().since, Some(5));
        let version: i32 = notebook
            .conn
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap();
        assert_eq!(version, VERSION);
        // A restart another device sent may have been read without its time: pull again.
        let cursor: Option<String> = notebook
            .conn
            .query_row(
                "SELECT value FROM meta WHERE key = 'sync.cursor'",
                [],
                |row| row.get(0),
            )
            .optional()
            .unwrap();
        assert_eq!(cursor, None);
        drop(notebook);
        assert!(Notebook::open(&path).is_ok());
    }

    /// The plan's table before it held the time for a day.
    const PLAN_OF_VERSION_FOUR: &str = "
        CREATE TABLE plan (
            slot    INTEGER PRIMARY KEY CHECK (slot = 1),
            plan    TEXT,
            start   TEXT,
            updated INTEGER NOT NULL,
            dirty   INTEGER NOT NULL DEFAULT 1,
            since   INTEGER
        );";

    #[test]
    fn a_notebook_of_version_five_gains_the_time_for_a_day_and_keeps_everything() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("notes.sqlite");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(&format!(
                "{SCHEMA}
                 {MARKS}
                 {PLAN_OF_VERSION_FOUR}
                 {PRACTICE}
                 PRAGMA application_id = {APPLICATION_ID};
                 PRAGMA user_version = 5;
                 INSERT INTO meta (key, value) VALUES ('device', 'old'), ('sync.cursor', '9.x');
                 INSERT INTO plan (slot, plan, start, updated, since, dirty)
                     VALUES (1, 'gospels-30', '2026-11-01', 4, 3, 0);
                 INSERT INTO prayers (id, body, created, updated) VALUES ('p', 'For rain', 1, 1);"
            ))
            .unwrap();
        }
        let mut notebook = Notebook::open(&path).unwrap();
        let kept = notebook.plan().unwrap().unwrap();
        assert_eq!((kept.plan.as_str(), kept.since), ("gospels-30", Some(3)));
        assert_eq!(notebook.prayers().unwrap().len(), 1);
        assert_eq!(notebook.day_minutes().unwrap(), None);
        notebook.set_day_minutes(Some(10), None, 9).unwrap();
        assert_eq!(notebook.day_minutes().unwrap(), Some(10));
        // A time another device sent may have been read without it: pull again.
        let cursor: Option<String> = notebook
            .conn
            .query_row(
                "SELECT value FROM meta WHERE key = 'sync.cursor'",
                [],
                |row| row.get(0),
            )
            .optional()
            .unwrap();
        assert_eq!(cursor, None);
        drop(notebook);
        assert!(Notebook::open(&path).is_ok());
    }

    #[test]
    fn the_time_for_a_day_stays_through_whatever_becomes_of_the_plan() {
        let mut notebook = Notebook::in_memory().unwrap();
        assert_eq!(notebook.day_minutes().unwrap(), None);
        // Said before any plan: there is still none.
        notebook
            .set_day_minutes(Some(15), Some("2026-12-01"), 1)
            .unwrap();
        assert_eq!(notebook.day_minutes().unwrap(), Some(15));
        assert_eq!(notebook.plan().unwrap(), None);

        notebook.start_plan("gospels-30", "2026-12-20", 2).unwrap();
        assert_eq!(notebook.day_minutes().unwrap(), Some(15));
        // Another time moves the first day to where the reader's place falls, and no more.
        notebook
            .set_day_minutes(Some(30), Some("2026-12-24"), 3)
            .unwrap();
        let moved = notebook.plan().unwrap().unwrap();
        assert_eq!(
            (moved.plan.as_str(), moved.start.as_str(), moved.updated),
            ("gospels-30", "2026-12-24", 3)
        );
        notebook.set_day_minutes(Some(20), None, 4).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().start, "2026-12-24");
        assert!(matches!(
            notebook.set_day_minutes(Some(20), Some("soon"), 5),
            Err(Error::NotADate(_))
        ));

        notebook
            .restart_plan("gospels-30", "2026-12-26", 6)
            .unwrap();
        notebook.stop_plan(7).unwrap();
        assert_eq!(notebook.day_minutes().unwrap(), Some(20));
        // No time, and none of nothing, are the same.
        notebook.set_day_minutes(Some(0), None, 8).unwrap();
        assert_eq!(notebook.day_minutes().unwrap(), None);
    }

    #[test]
    fn a_notebook_of_version_four_gains_verses_by_heart_and_prayers() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("notes.sqlite");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(&format!(
                "{SCHEMA}
                 {MARKS}
                 {PLAN_OF_VERSION_FOUR}
                 PRAGMA application_id = {APPLICATION_ID};
                 PRAGMA user_version = 4;
                 INSERT INTO meta (key, value) VALUES ('device', 'old'), ('sync.cursor', '9.x');
                 INSERT INTO plan (slot, plan, start, updated, since) VALUES (1, 'gospels-30', '2026-11-01', 4, 3);"
            ))
            .unwrap();
        }
        let mut notebook = Notebook::open(&path).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().since, Some(3));
        let passage = Passage {
            book: "PSA".into(),
            chapter: 23,
            verse: 1,
            end_chapter: 23,
            end_verse: 1,
        };
        notebook.add_by_heart(&passage, "2026-12-25", 10).unwrap();
        notebook.add_prayer("For the family", None, 11).unwrap();
        assert_eq!(notebook.by_heart().unwrap().len(), 1);
        assert_eq!(notebook.prayers().unwrap().len(), 1);
        // Another device may have sent some already, which this one skipped: pull again.
        let cursor: Option<String> = notebook
            .conn
            .query_row(
                "SELECT value FROM meta WHERE key = 'sync.cursor'",
                [],
                |row| row.get(0),
            )
            .optional()
            .unwrap();
        assert_eq!(cursor, None);
        drop(notebook);
        let again = Notebook::open(&path).unwrap();
        assert_eq!(again.by_heart().unwrap().len(), 1);
    }

    #[test]
    fn a_plan_is_started_moved_changed_and_stopped() {
        let mut notebook = Notebook::in_memory().unwrap();
        assert_eq!(notebook.plan().unwrap(), None);

        notebook
            .start_plan("new-testament-90", "2026-12-01", 1)
            .unwrap();
        notebook
            .start_plan("new-testament-90", "2026-12-04", 2)
            .unwrap();
        assert_eq!(
            notebook.plan().unwrap(),
            Some(FollowedPlan {
                plan: "new-testament-90".into(),
                start: "2026-12-04".into(),
                updated: 2,
                since: None,
            })
        );
        notebook.start_plan("gospels-30", "2026-12-20", 3).unwrap();
        assert_eq!(notebook.plan().unwrap().unwrap().plan, "gospels-30");

        notebook.set_read("MAT", 1, true, 4).unwrap();
        notebook.stop_plan(5).unwrap();
        assert_eq!(notebook.plan().unwrap(), None);
        // The chapters read stay read.
        assert_eq!(notebook.read_chapters().unwrap().len(), 1);
        // The row stays, without its plan, to tell other devices it was stopped.
        let (plan, updated, dirty): (Option<String>, i64, bool) = notebook
            .conn
            .query_row("SELECT plan, updated, dirty FROM plan", [], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?))
            })
            .unwrap();
        assert_eq!((plan, updated, dirty), (None, 5, true));

        for wrong in ["20 December", "2026-13-01", "2026-12-1", "26-12-01", ""] {
            assert!(matches!(
                notebook.start_plan("gospels-30", wrong, 6),
                Err(Error::NotADate(_))
            ));
        }
        assert_eq!(notebook.plan().unwrap(), None);
    }

    #[test]
    fn a_question_read_is_kept_apart_from_the_text() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook.set_learned("hell", true, 5).unwrap();
        notebook.set_learned("god", true, 6).unwrap();
        notebook.set_learned("hell", false, 7).unwrap();
        let learned = notebook.learned_questions().unwrap();
        assert_eq!(
            learned,
            [LearnedQuestion {
                question: "god".into(),
                learned: 6
            }]
        );
        assert!(notebook.read_chapters().unwrap().is_empty());
        assert!(notebook.watched_chapters().unwrap().is_empty());
        assert!(notebook.favourites().unwrap().is_empty());
    }

    #[test]
    fn a_film_watched_is_kept_apart_from_the_chapter_read() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook.set_watched("GEN", 1, 5).unwrap();
        notebook.set_watched("LUK", 2, 6).unwrap();
        notebook.set_watched("GEN", 1, 9).unwrap();
        let watched: Vec<(String, u16, i64)> = notebook
            .watched_chapters()
            .unwrap()
            .into_iter()
            .map(|film| (film.book, film.chapter, film.watched))
            .collect();
        assert_eq!(watched, [("GEN".into(), 1, 9), ("LUK".into(), 2, 6)]);
        assert!(notebook.read_chapters().unwrap().is_empty());
        assert_eq!(
            notebook.chapter_marks("GEN", 1).unwrap(),
            ChapterMarks::default()
        );

        notebook.set_read("GEN", 1, true, 10).unwrap();
        notebook.set_read("GEN", 1, false, 11).unwrap();
        assert_eq!(notebook.watched_chapters().unwrap().len(), 2);
    }

    #[test]
    fn chapters_are_marked_read_and_unread() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook.set_read("JHN", 1, true, 1).unwrap();
        notebook.set_read("GEN", 1, true, 2).unwrap();
        notebook.set_read("JHN", 1, false, 3).unwrap();
        notebook.set_read("JHN", 2, true, 4).unwrap();
        let read: Vec<(String, u16, i64)> = notebook
            .read_chapters()
            .unwrap()
            .into_iter()
            .map(|read| (read.book, read.chapter, read.read))
            .collect();
        assert_eq!(read, [("JHN".into(), 2, 4), ("GEN".into(), 1, 2)]);
        assert!(!notebook.chapter_marks("JHN", 1).unwrap().read);
    }

    #[test]
    fn verses_and_chapters_become_favourites_and_stop_being_so() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook
            .set_favourite("JHN", 3, Some(16..=17), true, 1)
            .unwrap();
        notebook.set_favourite("PSA", 23, None, true, 2).unwrap();
        notebook
            .set_favourite("JHN", 3, Some(17..=17), false, 3)
            .unwrap();

        assert_eq!(
            notebook.chapter_marks("JHN", 3).unwrap(),
            ChapterMarks {
                read: false,
                favourite: false,
                favourite_verses: vec![16],
            }
        );
        assert!(notebook.chapter_marks("PSA", 23).unwrap().favourite);
        let favourites: Vec<(String, u16, Option<u16>)> = notebook
            .favourites()
            .unwrap()
            .into_iter()
            .map(|favourite| (favourite.book, favourite.chapter, favourite.verse))
            .collect();
        assert_eq!(
            favourites,
            [("PSA".into(), 23, None), ("JHN".into(), 3, Some(16))]
        );
    }

    #[test]
    fn another_database_is_not_taken_for_a_notebook() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("other.sqlite");
        Connection::open(&path)
            .unwrap()
            .execute_batch("CREATE TABLE something (x)")
            .unwrap();
        assert!(matches!(Notebook::open(&path), Err(Error::NotANotebook)));
    }

    #[test]
    fn a_note_is_written_changed_and_removed() {
        let mut notebook = Notebook::in_memory().unwrap();
        let written = notebook
            .save_note(
                draft("God so loved", Some(passage("JHN", 3, 16, 3, 16))),
                10,
            )
            .unwrap();
        assert_eq!(written.created, 10);
        assert_eq!(written.updated, 10);

        let changed = notebook
            .save_note(
                NoteDraft {
                    id: Some(written.id.clone()),
                    body: "God so loved the world".into(),
                    ..draft("", Some(passage("JHN", 3, 16, 3, 17)))
                },
                20,
            )
            .unwrap();
        assert_eq!(changed.id, written.id);
        assert_eq!(changed.created, 10);
        assert_eq!(changed.updated, 20);
        assert_eq!(changed.passage, Some(passage("JHN", 3, 16, 3, 17)));

        notebook.delete_note(&written.id, 30).unwrap();
        assert_eq!(notebook.note(&written.id).unwrap(), None);
        assert!(notebook.list_notes("").unwrap().is_empty());
        // The removal is kept, without the text, for other devices to learn of.
        let (body, deleted, dirty): (String, bool, bool) = notebook
            .conn
            .query_row(
                "SELECT body, deleted, dirty FROM notes WHERE id = ?1",
                [&written.id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap();
        assert_eq!((body.as_str(), deleted, dirty), ("", true, true));
        // A removed note cannot be changed back to life.
        let again = NoteDraft {
            id: Some(written.id),
            ..draft("Back", None)
        };
        assert!(matches!(
            notebook.save_note(again, 40),
            Err(Error::NoteNotFound(_))
        ));
    }

    #[test]
    fn a_chapter_shows_the_notes_that_reach_into_it_in_text_order() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook
            .save_note(draft("later verse", Some(passage("JHN", 3, 16, 3, 16))), 1)
            .unwrap();
        notebook
            .save_note(
                draft("across chapters", Some(passage("JHN", 2, 23, 3, 2))),
                2,
            )
            .unwrap();
        notebook
            .save_note(draft("other chapter", Some(passage("JHN", 4, 1, 4, 1))), 3)
            .unwrap();
        notebook.save_note(draft("study", None), 4).unwrap();

        let bodies: Vec<String> = notebook
            .notes_in_chapter("JHN", 3)
            .unwrap()
            .into_iter()
            .map(|note| note.body)
            .collect();
        assert_eq!(bodies, ["across chapters", "later verse"]);
    }

    #[test]
    fn the_list_is_newest_first_and_can_be_filtered() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook
            .save_note(
                NoteDraft {
                    title: Some("Grace in Romans".into()),
                    ..draft("Notes on chapter 5", None)
                },
                1,
            )
            .unwrap();
        notebook
            .save_note(
                draft("50% sure about this", Some(passage("ROM", 5, 1, 5, 1))),
                2,
            )
            .unwrap();

        let titles: Vec<Option<String>> = notebook
            .list_notes("")
            .unwrap()
            .into_iter()
            .map(|note| note.title)
            .collect();
        assert_eq!(titles, [None, Some("Grace in Romans".into())]);
        assert_eq!(notebook.list_notes("GRACE").unwrap().len(), 1);
        assert_eq!(notebook.list_notes("chapter").unwrap().len(), 1);
        // Characters with a meaning in SQL patterns are matched as themselves.
        assert_eq!(notebook.list_notes("50%").unwrap().len(), 1);
        assert_eq!(notebook.list_notes("5_").unwrap().len(), 0);
    }

    #[test]
    fn verses_are_highlighted_recoloured_and_cleared() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook
            .set_highlight("JHN", 3, 16..=18, Some(Colour::Yellow), 1)
            .unwrap();
        notebook
            .set_highlight("JHN", 3, 17..=17, Some(Colour::Blue), 2)
            .unwrap();
        notebook.set_highlight("JHN", 3, 18..=18, None, 3).unwrap();
        notebook
            .set_highlight("JHN", 4, 1..=1, Some(Colour::Green), 4)
            .unwrap();

        assert_eq!(
            notebook.highlights("JHN", 3).unwrap(),
            [
                Highlight {
                    verse: 16,
                    colour: Colour::Yellow
                },
                Highlight {
                    verse: 17,
                    colour: Colour::Blue
                },
            ]
        );
        // All of them, wherever they are, the latest first.
        let everywhere: Vec<(String, u16, u16, i64)> = notebook
            .highlighted()
            .unwrap()
            .into_iter()
            .map(|at| (at.book, at.chapter, at.verse, at.marked))
            .collect();
        assert_eq!(
            everywhere,
            [
                ("JHN".into(), 4, 1, 4),
                ("JHN".into(), 3, 17, 2),
                ("JHN".into(), 3, 16, 1)
            ]
        );
    }
}

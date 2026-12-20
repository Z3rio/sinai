//! The reader's own writing: notes and highlights.
//!
//! They live in a file of their own, a [`Notebook`], kept apart from the modules: a module is a
//! translation anyone can have, a notebook belongs to one person. A notebook is an `SQLite` file
//! with `application_id` `0x5349_4E4E` (`SINN`) and `user_version` 1.
//!
//! # Ready for sync
//!
//! Nothing is ever deleted outright. A removed note or highlight stays behind as a marker with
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
const VERSION: i32 = 1;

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

/// The reader's notes and highlights, in one file.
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

/// 128 random bits, written as 32 hexadecimal digits.
fn random_id() -> Result<String> {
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
    }
}

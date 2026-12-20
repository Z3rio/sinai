//! Commentary modules: entries on passages of the Bible, each covering one verse or several.

use std::path::Path;

use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};

use super::reader::open_file;
use super::writer::{add_book, finish, start};
use super::{Book, Kind, ModuleInfo, stored};
use crate::content::Node;
use crate::{Error, Result, canon};

/// One entry of a commentary, on the verses from `chapter:verse` to `end_chapter:end_verse`.
///
/// Verse 0 is the introduction to a chapter, and chapter 0 (with verse 0) the introduction to
/// the book.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Entry {
    /// The USFM book code.
    pub book: String,
    /// The chapter of the first verse, or 0 for the book's introduction.
    pub chapter: u16,
    /// The first verse, or 0 for the chapter's introduction.
    pub verse: u16,
    /// The chapter of the last verse.
    pub end_chapter: u16,
    /// The last verse. The same as `verse` for an entry on one verse.
    pub end_verse: u16,
    /// What the entry says.
    pub nodes: Vec<Node>,
}

/// One part of a chapter's outline, as a commentary's introduction to the chapter gives it:
/// "The demoniac healed", verses 1 to 20.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct OutlinePart {
    /// What the part is about.
    pub text: String,
    /// The first verse of the part, when the outline gives it.
    pub verse: Option<u16>,
    /// The last verse of the part, the same as `verse` for a part of one verse.
    pub end_verse: Option<u16>,
}

/// The heading a commentary puts over a chapter's outline.
const OUTLINE_HEADING: &str = "Chapter Outline";

/// The most a chapter's introduction may say, without verses to go with it, and still be taken
/// as a short summary rather than a passage of commentary.
const SHORT_SUMMARY: usize = 320;

/// Writes a new commentary module.
///
/// Like [`super::ModuleWriter`], everything is written in one transaction: call
/// [`CommentaryWriter::finish`] to keep the result.
pub struct CommentaryWriter {
    conn: Connection,
}

impl CommentaryWriter {
    /// Starts a new commentary at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &ModuleInfo) -> Result<Self> {
        Ok(Self {
            conn: start(path, info, Kind::Commentary)?,
        })
    }

    /// Declares a book. Must be called before any of the book's entries are added.
    pub fn add_book(&mut self, code: &str, name: &str) -> Result<()> {
        add_book(&self.conn, code, name)
    }

    /// Adds an entry to a book declared with [`CommentaryWriter::add_book`]. Two entries may not
    /// start at the same verse, and an entry may not end before it starts.
    pub fn add_entry(&mut self, entry: &Entry) -> Result<()> {
        if (entry.end_chapter, entry.end_verse) < (entry.chapter, entry.verse) {
            return Err(Error::Incomplete("an entry ends before it starts"));
        }
        self.conn
            .prepare_cached(
                "INSERT INTO entries (book, chapter, verse, end_chapter, end_verse, content)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            )?
            .execute(params![
                entry.book,
                entry.chapter,
                entry.verse,
                entry.end_chapter,
                entry.end_verse,
                stored::encode(&entry.nodes)?
            ])?;
        Ok(())
    }

    /// Completes the commentary and closes the file.
    pub fn finish(self) -> Result<()> {
        finish(
            self.conn,
            "entries",
            "a book was declared but has no entries",
        )
    }
}

/// An open commentary module.
pub struct Commentary {
    conn: Connection,
    info: ModuleInfo,
}

/// The columns of an entry, in the order [`Commentary::read`] expects them.
const COLUMNS: &str = "book, chapter, verse, end_chapter, end_verse, content";

impl Commentary {
    /// Opens the commentary at `path` for reading. A module of another kind is refused.
    pub fn open(path: &Path) -> Result<Self> {
        let (conn, info) = open_file(path, Kind::Commentary)?;
        Ok(Self { conn, info })
    }

    /// What the commentary says about itself.
    pub fn info(&self) -> &ModuleInfo {
        &self.info
    }

    /// The books the commentary has entries on, in canonical order, with the chapters it covers.
    pub fn books(&self) -> Result<Vec<Book>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT books.code, books.name, entries.chapter
             FROM books JOIN entries ON entries.book = books.code
             WHERE entries.chapter > 0
             GROUP BY books.code, entries.chapter
             ORDER BY books.position, entries.chapter",
        )?;
        let rows = statement.query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, u16>(2)?,
            ))
        })?;
        let mut books: Vec<Book> = Vec::new();
        for row in rows {
            let (code, name, chapter) = row?;
            match books.last_mut() {
                Some(book) if book.code == code => book.chapters.push(chapter),
                _ => {
                    let entry =
                        canon::lookup(&code).ok_or_else(|| Error::UnknownBook(code.clone()))?;
                    books.push(Book {
                        code,
                        name,
                        group: entry.group,
                        chapters: vec![chapter],
                    });
                }
            }
        }
        Ok(books)
    }

    /// The entries that cover a verse: usually one, none where the commentary is silent.
    pub fn covering(&self, book: &str, chapter: u16, verse: u16) -> Result<Vec<Entry>> {
        self.read(
            &format!(
                "SELECT {COLUMNS} FROM entries
                 WHERE book = ?1
                   AND (chapter, verse) <= (?2, ?3)
                   AND (end_chapter, end_verse) >= (?2, ?3)
                 ORDER BY chapter, verse"
            ),
            params![book, chapter, verse],
        )
    }

    /// Every entry that reaches into a chapter, in order, starting with the chapter's
    /// introduction. The book's own introduction comes first in its first chapter.
    pub fn chapter(&self, book: &str, chapter: u16) -> Result<Vec<Entry>> {
        self.read(
            &format!(
                "SELECT {COLUMNS} FROM entries
                 WHERE book = ?1
                   AND ((chapter <= ?2 AND end_chapter >= ?2)
                     OR (chapter = 0 AND ?2 = (SELECT MIN(chapter) FROM entries
                                               WHERE book = ?1 AND chapter > 0)))
                 ORDER BY chapter, verse"
            ),
            params![book, chapter],
        )
    }

    /// The commentary's short outline of a chapter, from its introduction to the chapter: the
    /// parts of the chapter, each with its verses where the outline gives them. None when the
    /// commentary has no introduction to the chapter, or when what it has is not an outline,
    /// such as the introduction to the whole book that some put before its first chapter.
    pub fn outline(&self, book: &str, chapter: u16) -> Result<Option<Vec<OutlinePart>>> {
        if chapter == 0 {
            return Ok(None);
        }
        let introduction = self.read(
            &format!(
                "SELECT {COLUMNS} FROM entries WHERE book = ?1 AND chapter = ?2 AND verse = 0"
            ),
            params![book, chapter],
        )?;
        Ok(introduction
            .first()
            .and_then(|entry| outline_of(&entry.nodes)))
    }

    fn read(&self, sql: &str, values: impl rusqlite::Params) -> Result<Vec<Entry>> {
        let mut statement = self.conn.prepare_cached(sql)?;
        let mut rows = statement.query(values)?;
        let mut entries = Vec::new();
        while let Some(row) = rows.next()? {
            let content: String = row.get(5)?;
            entries.push(Entry {
                book: row.get(0)?,
                chapter: row.get(1)?,
                verse: row.get(2)?,
                end_chapter: row.get(3)?,
                end_verse: row.get(4)?,
                nodes: stored::decode(&content)?,
            });
        }
        Ok(entries)
    }
}

/// Reads an outline out of a chapter's introduction: its paragraphs, each ending in the verses
/// it covers, "(1-20)", or followed by them in a paragraph of their own.
fn outline_of(nodes: &[Node]) -> Option<Vec<OutlinePart>> {
    let mut paragraphs: Vec<String> = vec![String::new()];
    for node in nodes {
        match node {
            Node::Heading(heading) if heading.text.trim() != OUTLINE_HEADING => {
                // An introduction under a heading of its own is about the book, not an outline.
                return None;
            }
            Node::Heading(_) | Node::Break(_) => paragraphs.push(String::new()),
            Node::Text(run) => {
                if let Some(last) = paragraphs.last_mut() {
                    last.push_str(&run.text);
                }
            }
            Node::Note(_) => {}
        }
    }

    let mut parts: Vec<OutlinePart> = Vec::new();
    for paragraph in paragraphs {
        let text = paragraph.split_whitespace().collect::<Vec<_>>().join(" ");
        if text.is_empty() || text.eq_ignore_ascii_case(OUTLINE_HEADING) {
            continue;
        }
        let (words, verses) = split_verses(&text);
        match (words.is_empty(), verses, parts.last_mut()) {
            // Verses on their own belong to the part before them.
            (true, Some((first, last)), Some(previous)) if previous.verse.is_none() => {
                previous.verse = Some(first);
                previous.end_verse = Some(last);
            }
            (true, _, _) => {}
            (false, verses, _) => parts.push(OutlinePart {
                text: words.to_owned(),
                verse: verses.map(|(first, _)| first),
                end_verse: verses.map(|(_, last)| last),
            }),
        }
    }

    let with_verses = parts.iter().any(|part| part.verse.is_some());
    let length: usize = parts.iter().map(|part| part.text.len()).sum();
    if parts.is_empty() || (!with_verses && length > SHORT_SUMMARY) {
        return None;
    }
    Some(parts)
}

/// Takes the verses off the end of an outline's line: "The demoniac healed. (1-20)" is the
/// words and verses 1 to 20.
fn split_verses(text: &str) -> (&str, Option<(u16, u16)>) {
    let Some(open) = text.strip_suffix(')').and_then(|rest| rest.rfind('(')) else {
        return (text, None);
    };
    let inside = &text[open + 1..text.len() - 1];
    let (first, last) = inside.split_once('-').unwrap_or((inside, inside));
    match (first.trim().parse::<u16>(), last.trim().parse::<u16>()) {
        (Ok(first), Ok(last)) if first > 0 && last >= first => {
            (text[..open].trim_end(), Some((first, last)))
        }
        _ => (text, None),
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use tempfile::TempDir;

    use super::*;
    use crate::module::{Module, ModuleWriter, kind_of};

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "test".into(),
            name: "Test Commentary".into(),
            abbreviation: "TC".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        }
    }

    fn entry(chapter: u16, verse: u16, end_chapter: u16, end_verse: u16, text: &str) -> Entry {
        Entry {
            book: "GEN".into(),
            chapter,
            verse,
            end_chapter,
            end_verse,
            nodes: vec![Node::text(text)],
        }
    }

    fn texts(entries: &[Entry]) -> Vec<String> {
        entries
            .iter()
            .map(|entry| crate::content::plain_text(&entry.nodes))
            .collect()
    }

    fn small_commentary(dir: &TempDir) -> PathBuf {
        let path = dir.path().join("commentary.sqlite");
        let mut writer = CommentaryWriter::create(&path, &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        for entry in [
            entry(0, 0, 0, 0, "On the book."),
            entry(1, 0, 1, 0, "On the chapter."),
            entry(1, 1, 1, 2, "On the first two verses."),
            entry(1, 3, 1, 5, "On light."),
            entry(1, 31, 2, 3, "On the seventh day."),
            entry(2, 4, 2, 7, "On the man."),
        ] {
            writer.add_entry(&entry).unwrap();
        }
        writer.finish().unwrap();
        path
    }

    #[test]
    fn an_entry_covers_every_verse_of_its_range() {
        let dir = TempDir::new().unwrap();
        let commentary = Commentary::open(&small_commentary(&dir)).unwrap();
        assert_eq!(commentary.info(), &info());

        let on = |chapter, verse| texts(&commentary.covering("GEN", chapter, verse).unwrap());
        assert_eq!(on(1, 1), ["On the first two verses."]);
        assert_eq!(on(1, 2), ["On the first two verses."]);
        assert_eq!(on(1, 4), ["On light."]);
        assert_eq!(on(2, 2), ["On the seventh day."]);
        assert!(on(1, 6).is_empty(), "the commentary is silent on 1:6");
        assert!(on(2, 8).is_empty());
    }

    #[test]
    fn a_chapter_has_its_introductions_and_the_entries_reaching_into_it() {
        let dir = TempDir::new().unwrap();
        let commentary = Commentary::open(&small_commentary(&dir)).unwrap();
        assert_eq!(
            texts(&commentary.chapter("GEN", 1).unwrap()),
            [
                "On the book.",
                "On the chapter.",
                "On the first two verses.",
                "On light.",
                "On the seventh day."
            ]
        );
        assert_eq!(
            texts(&commentary.chapter("GEN", 2).unwrap()),
            ["On the seventh day.", "On the man."]
        );
        assert!(commentary.chapter("EXO", 1).unwrap().is_empty());

        let books = commentary.books().unwrap();
        assert_eq!(books.len(), 1);
        assert_eq!(books[0].chapters, [1, 2]);
    }

    fn heading(text: &str) -> Node {
        Node::Heading(crate::content::Heading {
            heading: crate::content::HeadingKind::Section,
            text: text.into(),
        })
    }

    fn part(text: &str, verses: Option<(u16, u16)>) -> OutlinePart {
        OutlinePart {
            text: text.into(),
            verse: verses.map(|(first, _)| first),
            end_verse: verses.map(|(_, last)| last),
        }
    }

    #[test]
    fn a_chapter_outline_is_read_in_each_of_the_forms_it_comes_in() {
        // Each line with its verses after it.
        assert_eq!(
            outline_of(&[
                heading("Chapter Outline"),
                Node::text("The demoniac healed. (1-20)"),
                Node::paragraph(),
                Node::text("A woman healed. (21-34)"),
            ]),
            Some(vec![
                part("The demoniac healed.", Some((1, 20))),
                part("A woman healed.", Some((21, 34)))
            ])
        );
        // The heading as text, and the verses in a paragraph of their own.
        assert_eq!(
            outline_of(&[
                Node::text("Chapter Outline"),
                Node::paragraph(),
                Node::text("Birth of Isaac, Sarah's joy."),
                Node::paragraph(),
                Node::text("(1-8)"),
                Node::paragraph(),
                Node::text("David begins with a prayer for Solomon. (1)"),
            ]),
            Some(vec![
                part("Birth of Isaac, Sarah's joy.", Some((1, 8))),
                part("David begins with a prayer for Solomon.", Some((1, 1)))
            ])
        );
        // A one-line summary without verses.
        assert_eq!(
            outline_of(&[Node::text("The conflict in the soul of a believer.")]),
            Some(vec![part("The conflict in the soul of a believer.", None)])
        );
    }

    #[test]
    fn a_book_introduction_or_a_passage_of_commentary_is_no_outline() {
        assert_eq!(
            outline_of(&[
                heading("Mark"),
                Node::text("Mark was a sister's son to Barnabas.")
            ]),
            None
        );
        let long = "Most of these precepts are binding on us. ".repeat(12);
        assert_eq!(outline_of(&[Node::text(long)]), None);
        assert_eq!(outline_of(&[heading("Chapter Outline")]), None);
        assert_eq!(
            split_verses("Words (see above)"),
            ("Words (see above)", None)
        );
        assert_eq!(split_verses("Backwards (9-3)"), ("Backwards (9-3)", None));
    }

    #[test]
    fn a_chapter_outline_comes_from_the_chapter_introduction() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("commentary.sqlite");
        let mut writer = CommentaryWriter::create(&path, &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        let mut introduction = entry(1, 0, 1, 0, "");
        introduction.nodes = vec![heading("Genesis"), Node::text("On the book.")];
        writer.add_entry(&introduction).unwrap();
        let mut outline = entry(2, 0, 2, 0, "");
        outline.nodes = vec![heading("Chapter Outline"), Node::text("The sabbath. (1-3)")];
        writer.add_entry(&outline).unwrap();
        writer
            .add_entry(&entry(2, 1, 2, 3, "On the sabbath."))
            .unwrap();
        writer
            .add_entry(&entry(3, 1, 3, 5, "On the serpent."))
            .unwrap();
        writer.finish().unwrap();

        let commentary = Commentary::open(&path).unwrap();
        assert_eq!(commentary.outline("GEN", 1).unwrap(), None);
        assert_eq!(
            commentary.outline("GEN", 2).unwrap(),
            Some(vec![part("The sabbath.", Some((1, 3)))])
        );
        assert_eq!(commentary.outline("GEN", 3).unwrap(), None);
        assert_eq!(commentary.outline("GEN", 0).unwrap(), None);
    }

    #[test]
    fn a_commentary_is_not_a_bible_nor_a_bible_a_commentary() {
        let dir = TempDir::new().unwrap();
        let path = small_commentary(&dir);
        assert_eq!(kind_of(&path).unwrap(), Kind::Commentary);
        assert!(matches!(
            Module::open(&path),
            Err(Error::WrongKind {
                expected: "bible",
                ..
            })
        ));

        let bible = dir.path().join("bible.sqlite");
        let mut writer = ModuleWriter::create(&bible, &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        writer
            .add_verse("GEN", 1, 1, &[Node::text("In the beginning.")])
            .unwrap();
        writer.finish().unwrap();
        assert_eq!(kind_of(&bible).unwrap(), Kind::Bible);
        assert!(matches!(
            Commentary::open(&bible),
            Err(Error::WrongKind { .. })
        ));
    }

    #[test]
    fn an_entry_that_ends_before_it_starts_is_refused() {
        let dir = TempDir::new().unwrap();
        let mut writer = CommentaryWriter::create(&dir.path().join("c.sqlite"), &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        assert!(writer.add_entry(&entry(1, 5, 1, 3, "Backwards.")).is_err());
    }
}

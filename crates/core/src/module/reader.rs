//! Reading a module file.

use std::path::Path;

use rusqlite::{Connection, OpenFlags, OptionalExtension, params};
use serde::Serialize;

use super::schema::{APPLICATION_ID, FORMAT_VERSION};
use super::stored;
use super::{Book, Chapter, ChapterLength, Kind, ModuleInfo, Verse};
use crate::content::Node;
use crate::{Error, Result, canon};

/// An open module file.
pub struct Module {
    conn: Connection,
    info: ModuleInfo,
}

impl Module {
    /// Opens the Bible module at `path` for reading. A module of another kind is refused.
    pub fn open(path: &Path) -> Result<Self> {
        let (conn, info) = open_file(path, Kind::Bible)?;
        Ok(Self { conn, info })
    }

    /// What the module says about itself.
    pub fn info(&self) -> &ModuleInfo {
        &self.info
    }

    /// The books in this module, in canonical order.
    pub fn books(&self) -> Result<Vec<Book>> {
        // Chapters are listed, not counted: a book need not start at chapter 1 or be gapless.
        let mut statement = self.conn.prepare_cached(
            "SELECT books.code, books.name, verses.chapter
             FROM books JOIN verses ON verses.book = books.code
             GROUP BY books.code, verses.chapter
             ORDER BY books.position, verses.chapter",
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

    /// Every chapter of the module and how many verses it has, in canonical order.
    pub fn chapter_lengths(&self) -> Result<Vec<ChapterLength>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT verses.book, verses.chapter, count(*)
             FROM verses JOIN books ON books.code = verses.book
             GROUP BY verses.book, verses.chapter
             ORDER BY books.position, verses.chapter",
        )?;
        let lengths = statement
            .query_map([], |row| {
                Ok(ChapterLength {
                    book: row.get(0)?,
                    chapter: row.get(1)?,
                    verses: row.get(2)?,
                })
            })?
            .collect::<rusqlite::Result<_>>()?;
        Ok(lengths)
    }

    /// The words of every chapter, in the order of [`Module::chapter_lengths`]. It reads the
    /// whole text, so it takes a moment: about as long as building the search index.
    pub fn chapter_words(&self) -> Result<Vec<u32>> {
        let mut words: Vec<u32> = Vec::new();
        let mut last: Option<(String, u16)> = None;
        self.each_verse(|book, chapter, _, nodes| {
            if last
                .as_ref()
                .is_none_or(|(b, c)| b != book || *c != chapter)
            {
                last = Some((book.to_owned(), chapter));
                words.push(0);
            }
            if let Some(count) = words.last_mut() {
                *count += crate::content::words(&nodes);
            }
        })?;
        Ok(words)
    }

    /// The number of a chapter's last verse; none when the module does not have the chapter.
    pub fn last_verse(&self, book: &str, chapter: u16) -> Result<Option<u16>> {
        Ok(self
            .conn
            .prepare_cached("SELECT max(verse) FROM verses WHERE book = ?1 AND chapter = ?2")?
            .query_row(params![book, chapter], |row| row.get(0))?)
    }

    /// The number of the last verse of each of a book's chapters.
    pub fn last_verses(&self, book: &str) -> Result<Vec<(u16, u16)>> {
        Ok(self
            .conn
            .prepare_cached(
                "SELECT chapter, max(verse) FROM verses WHERE book = ?1 GROUP BY chapter",
            )?
            .query_map(params![book], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<rusqlite::Result<_>>()?)
    }

    /// One chapter with all its verses.
    pub fn chapter(&self, book: &str, chapter: u16) -> Result<Chapter> {
        let mut statement = self.conn.prepare_cached(
            "SELECT verse, content FROM verses WHERE book = ?1 AND chapter = ?2 ORDER BY verse",
        )?;
        let rows = statement.query_map(params![book, chapter], |row| {
            Ok((row.get::<_, u16>(0)?, row.get::<_, String>(1)?))
        })?;

        let mut verses = Vec::new();
        for row in rows {
            let (number, content) = row?;
            verses.push(Verse {
                number,
                nodes: stored::decode(&content)?,
            });
        }
        if verses.is_empty() {
            return Err(Error::ChapterNotFound {
                book: book.to_owned(),
                chapter,
            });
        }
        Ok(Chapter {
            book: book.to_owned(),
            chapter,
            verses,
        })
    }
}

impl Module {
    /// One verse's content.
    pub fn verse(&self, book: &str, chapter: u16, verse: u16) -> Result<Vec<Node>> {
        let content: Option<String> = self
            .conn
            .prepare_cached(
                "SELECT content FROM verses WHERE book = ?1 AND chapter = ?2 AND verse = ?3",
            )?
            .query_row(params![book, chapter, verse], |row| row.get(0))
            .optional()?;
        let content = content.ok_or_else(|| Error::VerseNotFound {
            book: book.to_owned(),
            chapter,
            verse,
        })?;
        stored::decode(&content)
    }

    /// Every verse with a word that carries the Strong's number, in canonical order, each with the
    /// words that put it into the Bible's language there. None for a number written otherwise than
    /// [`super::is_strong_number`] says, or a Bible without them.
    pub fn uses_of(&self, number: &str) -> Result<Vec<WordUse>> {
        if !super::is_strong_number(number) {
            return Ok(Vec::new());
        }
        // The stored form writes each number in quotes (`"s":["H1008"]`), and text never holds a
        // bare quote, so this finds the number and no longer one that starts with it.
        let mut statement = self.conn.prepare_cached(
            "SELECT verses.book, verses.chapter, verses.verse, verses.content
             FROM verses JOIN books ON books.code = verses.book
             WHERE verses.content LIKE '%\"' || ?1 || '\"%'
             ORDER BY books.position, verses.chapter, verses.verse",
        )?;
        let mut rows = statement.query([number])?;
        let mut uses = Vec::new();
        while let Some(row) = rows.next()? {
            let content: String = row.get(3)?;
            uses.push(WordUse {
                book: row.get(0)?,
                chapter: row.get(1)?,
                verse: row.get(2)?,
                words: renderings(&stored::decode(&content)?, number),
            });
        }
        Ok(uses)
    }

    /// Hands every verse of the module to `visit`, in canonical order: book code, chapter, verse
    /// and content.
    pub fn each_verse(&self, mut visit: impl FnMut(&str, u16, u16, Vec<Node>)) -> Result<()> {
        let mut statement = self.conn.prepare(
            "SELECT verses.book, verses.chapter, verses.verse, verses.content
             FROM verses JOIN books ON books.code = verses.book
             ORDER BY books.position, verses.chapter, verses.verse",
        )?;
        let mut rows = statement.query([])?;
        while let Some(row) = rows.next()? {
            let book: String = row.get(0)?;
            let content: String = row.get(3)?;
            visit(&book, row.get(1)?, row.get(2)?, stored::decode(&content)?);
        }
        Ok(())
    }
}

/// A verse that uses a word of the original, and what the word is called there: once for each
/// time it stands in the verse.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct WordUse {
    pub book: String,
    pub chapter: u16,
    pub verse: u16,
    pub words: Vec<String>,
}

/// English words that only carry the grammar of the word they stand with: "that he *gave*",
/// "thou shalt *love*".
const HELPERS: &[&str] = &[
    "a", "am", "an", "and", "are", "art", "as", "at", "be", "been", "being", "but", "by", "did",
    "didst", "do", "dost", "doth", "for", "from", "had", "hadst", "hast", "hath", "have", "he",
    "her", "him", "his", "i", "if", "in", "into", "is", "it", "its", "let", "may", "me", "might",
    "my", "of", "on", "our", "shall", "shalt", "she", "should", "so", "that", "the", "thee",
    "their", "them", "then", "they", "thine", "thou", "thy", "to", "unto", "upon", "us", "was",
    "wast", "we", "were", "when", "which", "who", "whom", "will", "wilt", "with", "would", "ye",
    "you", "your",
];

/// How `number` is put into words in a verse, without the helpers around it. A word that is
/// nothing but helpers stays whole ("him"), unless the number has better in the same verse:
/// "should not perish" is one word, `perish`.
fn renderings(nodes: &[Node], number: &str) -> Vec<String> {
    let mut found: Vec<(String, bool)> = Vec::new();
    for node in nodes {
        let Node::Text(text) = node else { continue };
        if !text.strong.iter().any(|strong| strong == number) {
            continue;
        }
        let words: Vec<&str> = text
            .text
            .split_whitespace()
            .map(|word| word.trim_matches(|c: char| !c.is_alphanumeric()))
            .filter(|word| !word.is_empty())
            .collect();
        let helper = |word: &&str| HELPERS.contains(&word.to_lowercase().as_str());
        let first = words.iter().position(|word| !helper(word));
        let last = words.iter().rposition(|word| !helper(word));
        match (first, last) {
            (Some(first), Some(last)) => found.push((words[first..=last].join(" "), true)),
            _ if words.is_empty() => {}
            _ => found.push((words.join(" "), false)),
        }
    }
    let better = found.iter().any(|(_, says)| *says);
    found
        .into_iter()
        .filter(|(_, says)| *says || !better)
        .map(|(words, _)| words)
        .collect()
}

/// Opens a module file read-only and checks that it is a module of the expected kind, in a
/// format this build reads.
pub(super) fn open_file(path: &Path, expected: Kind) -> Result<(Connection, ModuleInfo)> {
    let conn = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;
    let found = check_header(&conn, path)?;
    if found != expected.name() {
        return Err(Error::WrongKind {
            path: path.to_owned(),
            expected: expected.name(),
            found,
        });
    }
    let info = ModuleInfo {
        id: required_meta(&conn, path, "id")?,
        name: required_meta(&conn, path, "name")?,
        abbreviation: required_meta(&conn, path, "abbreviation")?,
        language: required_meta(&conn, path, "language")?,
        license: required_meta(&conn, path, "license")?,
        source: meta(&conn, "source")?,
    };
    Ok((conn, info))
}

/// What kind of module the file at `path` is, so it can be opened as one. A file that is no
/// module, or a module of a kind this build does not know, is an error.
pub fn kind_of(path: &Path) -> Result<Kind> {
    let conn = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )?;
    let found = check_header(&conn, path)?;
    [
        Kind::Bible,
        Kind::Commentary,
        Kind::Guide,
        Kind::CrossReferences,
        Kind::Lexicon,
        Kind::Topics,
        Kind::Study,
    ]
    .into_iter()
    .find(|kind| kind.name() == found)
    .ok_or_else(|| Error::NotAModule(path.to_owned()))
}

/// Checks the file's identity and format version, and gives the kind it says it is.
fn check_header(conn: &Connection, path: &Path) -> Result<String> {
    // Reading the header is the first point at which a file that is not a database fails.
    let application_id = conn
        .query_row("PRAGMA application_id", [], |row| row.get::<_, i32>(0))
        .map_err(|_| Error::NotAModule(path.to_owned()))?;
    if application_id != APPLICATION_ID {
        return Err(Error::NotAModule(path.to_owned()));
    }
    let found: u32 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if found != FORMAT_VERSION {
        return Err(Error::UnsupportedFormat {
            found,
            supported: FORMAT_VERSION,
        });
    }
    required_meta(conn, path, "kind")
}

fn meta(conn: &Connection, key: &str) -> Result<Option<String>> {
    Ok(conn
        .query_row("SELECT value FROM meta WHERE key = ?1", [key], |row| {
            row.get(0)
        })
        .optional()?)
}

fn required_meta(conn: &Connection, path: &Path, key: &str) -> Result<String> {
    meta(conn, key)?.ok_or_else(|| Error::NotAModule(path.to_owned()))
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use tempfile::TempDir;

    use super::*;
    use crate::canon::BookGroup;
    use crate::content::Node;
    use crate::module::ModuleWriter;

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "test".into(),
            name: "Test Version".into(),
            abbreviation: "TV".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        }
    }

    /// Writes a small module with John before Genesis, to prove reading restores canon order.
    fn small_module(dir: &TempDir) -> PathBuf {
        let path = dir.path().join("test.sqlite");
        let mut writer = ModuleWriter::create(&path, &info()).unwrap();
        writer.add_book("JHN", "John").unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        writer
            .add_verse(
                "JHN",
                1,
                1,
                &[
                    Node::paragraph(),
                    Node::text("In the beginning was the Word."),
                ],
            )
            .unwrap();
        writer
            .add_verse("JHN", 1, 2, &[Node::text("The same was in the beginning.")])
            .unwrap();
        writer
            .add_verse(
                "JHN",
                3,
                1,
                &[Node::text("There was a man of the Pharisees.")],
            )
            .unwrap();
        writer
            .add_verse("GEN", 1, 1, &[Node::text("In the beginning God created.")])
            .unwrap();
        writer.finish().unwrap();
        path
    }

    #[test]
    fn the_uses_of_a_word_come_in_canon_order_and_only_for_its_number() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("tagged.sqlite");
        let tagged = |text: &str, strong: &str| {
            Node::Text(crate::content::Text {
                text: text.into(),
                strong: vec![strong.into()],
                ..Default::default()
            })
        };
        let mut writer = ModuleWriter::create(&path, &info()).unwrap();
        writer.add_book("JHN", "John").unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        writer
            .add_verse("JHN", 1, 1, &[tagged("Word", "G3056")])
            .unwrap();
        writer
            .add_verse("GEN", 28, 19, &[tagged("Beth-el", "H1008")])
            .unwrap();
        writer
            .add_verse(
                "GEN",
                31,
                13,
                &[Node::text("Beth-el "), tagged("God", "H410")],
            )
            .unwrap();
        writer
            .add_verse(
                "GEN",
                12,
                8,
                &[tagged("Beth-el", "H1008"), tagged("place", "H10080")],
            )
            .unwrap();
        writer.finish().unwrap();

        let module = Module::open(&path).unwrap();
        let found = |number: &str| -> Vec<String> {
            module
                .uses_of(number)
                .unwrap()
                .iter()
                .map(|at| format!("{} {}:{}", at.book, at.chapter, at.verse))
                .collect()
        };
        assert_eq!(found("H1008"), ["GEN 12:8", "GEN 28:19"]);
        assert_eq!(found("G3056"), ["JHN 1:1"]);
        assert!(
            found("H100").is_empty(),
            "no number that only starts the same"
        );
        assert!(found("%").is_empty() && found("H1008\"").is_empty());
    }

    #[test]
    fn a_word_is_called_what_the_text_says_without_the_grammar_around_it() {
        let said = |parts: &[(&str, &str)]| -> Vec<String> {
            let nodes: Vec<Node> = parts
                .iter()
                .map(|(text, strong)| {
                    Node::Text(crate::content::Text {
                        text: (*text).into(),
                        strong: vec![(*strong).into()],
                        ..Default::default()
                    })
                })
                .collect();
            renderings(&nodes, "G1")
        };
        assert_eq!(said(&[("that he gave", "G1"), ("his", "G2")]), ["gave"]);
        assert_eq!(said(&[("Lovest thou,", "G1")]), ["Lovest"]);
        assert_eq!(
            said(&[("love of the brethren", "G1")]),
            ["love of the brethren"]
        );
        assert_eq!(said(&[("his", "G1"), ("him", "G1")]), ["his", "him"]);
        assert_eq!(said(&[("should", "G1"), ("perish", "G1")]), ["perish"]);
        assert_eq!(said(&[(" ", "G1"), ("word", "G2")]), [] as [&str; 0]);
    }

    #[test]
    fn what_is_written_reads_back() {
        let dir = TempDir::new().unwrap();
        let module = Module::open(&small_module(&dir)).unwrap();

        assert_eq!(module.info(), &info());

        let chapter = module.chapter("JHN", 1).unwrap();
        assert_eq!(chapter.verses.len(), 2);
        assert_eq!(chapter.verses[0].number, 1);
        assert_eq!(
            chapter.verses[0].nodes,
            vec![
                Node::paragraph(),
                Node::text("In the beginning was the Word.")
            ]
        );
    }

    #[test]
    fn books_come_back_in_canon_order_with_their_chapters() {
        let dir = TempDir::new().unwrap();
        let module = Module::open(&small_module(&dir)).unwrap();

        let books = module.books().unwrap();
        let summary: Vec<_> = books
            .iter()
            .map(|b| (b.code.as_str(), b.chapters.as_slice(), b.group))
            .collect();
        // John has no chapter 2 here, so its chapters must be listed and not counted.
        assert_eq!(
            summary,
            vec![
                ("GEN", &[1][..], BookGroup::OldTestament),
                ("JHN", &[1, 3][..], BookGroup::NewTestament)
            ]
        );
    }

    #[test]
    fn chapters_are_measured_in_verses_in_canon_order() {
        let dir = TempDir::new().unwrap();
        let module = Module::open(&small_module(&dir)).unwrap();

        let lengths: Vec<_> = module
            .chapter_lengths()
            .unwrap()
            .into_iter()
            .map(|length| (length.book, length.chapter, length.verses))
            .collect();
        assert_eq!(
            lengths,
            [
                ("GEN".into(), 1, 1),
                ("JHN".into(), 1, 2),
                ("JHN".into(), 3, 1)
            ]
        );
    }

    #[test]
    fn chapters_are_measured_in_words_beside_their_verses() {
        let dir = TempDir::new().unwrap();
        let module = Module::open(&small_module(&dir)).unwrap();
        let words = module.chapter_words().unwrap();
        assert_eq!(words.len(), module.chapter_lengths().unwrap().len());
        // John 1 here: "In the beginning was the Word." and "The same was in the beginning."
        assert_eq!(words[1], 12);
    }

    #[test]
    fn a_missing_chapter_is_reported() {
        let dir = TempDir::new().unwrap();
        let module = Module::open(&small_module(&dir)).unwrap();

        let error = module.chapter("JHN", 99).unwrap_err();
        assert!(matches!(error, Error::ChapterNotFound { chapter: 99, .. }));
    }

    #[test]
    fn an_unknown_book_cannot_be_written() {
        let dir = TempDir::new().unwrap();
        let mut writer = ModuleWriter::create(&dir.path().join("x.sqlite"), &info()).unwrap();
        assert!(matches!(
            writer.add_book("XYZ", "Nope"),
            Err(Error::UnknownBook(_))
        ));
    }

    #[test]
    fn a_book_without_verses_cannot_be_finished() {
        let dir = TempDir::new().unwrap();
        let mut writer = ModuleWriter::create(&dir.path().join("x.sqlite"), &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        assert!(matches!(writer.finish(), Err(Error::Incomplete(_))));
    }

    #[test]
    fn other_files_are_not_modules() {
        let dir = TempDir::new().unwrap();

        let text = dir.path().join("notes.txt");
        std::fs::write(&text, "this is not a database").unwrap();
        assert!(matches!(Module::open(&text), Err(Error::NotAModule(_))));

        let database = dir.path().join("other.sqlite");
        Connection::open(&database)
            .unwrap()
            .execute_batch("CREATE TABLE t (x);")
            .unwrap();
        assert!(matches!(Module::open(&database), Err(Error::NotAModule(_))));
    }

    #[test]
    fn a_newer_format_is_refused() {
        let dir = TempDir::new().unwrap();
        let path = small_module(&dir);
        Connection::open(&path)
            .unwrap()
            .pragma_update(None, "user_version", FORMAT_VERSION + 1)
            .unwrap();
        assert!(matches!(
            Module::open(&path),
            Err(Error::UnsupportedFormat { .. })
        ));
    }
}

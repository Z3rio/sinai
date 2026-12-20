//! Guide modules: a short explanation of each chapter, in one language, written for the reader.
//!
//! A guide says what a chapter is about in plain words: its central point, what happens in it
//! verse by verse, why it matters and the words a reader of today may not know. It is written
//! with the same nodes as verse content (see `docs/module-format.md`).

use std::path::Path;

use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};

use super::reader::open_file;
use super::writer::{add_book, finish, start};
use super::{Kind, ModuleInfo, stored};
use crate::content::Node;
use crate::{Error, Result};

/// The guide to one chapter.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Guide {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
    /// What the guide says: paragraphs, section headings and references to verses.
    pub nodes: Vec<Node>,
}

/// Writes a new guide module.
///
/// Like [`super::ModuleWriter`], everything is written in one transaction: call
/// [`GuideWriter::finish`] to keep the result.
pub struct GuideWriter {
    conn: Connection,
}

impl GuideWriter {
    /// Starts a new guide at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &ModuleInfo) -> Result<Self> {
        Ok(Self {
            conn: start(path, info, Kind::Guide)?,
        })
    }

    /// Declares a book, named in the guide's own language. Must be called before any of the
    /// book's chapters are added.
    pub fn add_book(&mut self, code: &str, name: &str) -> Result<()> {
        add_book(&self.conn, code, name)
    }

    /// Adds the guide to a chapter of a book declared with [`GuideWriter::add_book`]. A chapter
    /// has one guide at most, and a guide says something.
    pub fn add_guide(&mut self, guide: &Guide) -> Result<()> {
        if guide.nodes.is_empty() {
            return Err(Error::Incomplete("a chapter's guide is empty"));
        }
        self.conn
            .prepare_cached("INSERT INTO guides (book, chapter, content) VALUES (?1, ?2, ?3)")?
            .execute(params![
                guide.book,
                guide.chapter,
                stored::encode(&guide.nodes)?
            ])?;
        Ok(())
    }

    /// Completes the guide and closes the file.
    pub fn finish(self) -> Result<()> {
        finish(self.conn, "guides", "a book was declared but has no guides")
    }
}

/// An open guide module.
pub struct Guides {
    conn: Connection,
    info: ModuleInfo,
}

impl Guides {
    /// Opens the guide at `path` for reading. A module of another kind is refused.
    pub fn open(path: &Path) -> Result<Self> {
        let (conn, info) = open_file(path, Kind::Guide)?;
        Ok(Self { conn, info })
    }

    /// What the guide says about itself. Its `language` is the language it is written in.
    pub fn info(&self) -> &ModuleInfo {
        &self.info
    }

    /// The guide to a chapter, if one has been written.
    pub fn chapter(&self, book: &str, chapter: u16) -> Result<Option<Guide>> {
        let content: Option<String> = self
            .conn
            .prepare_cached("SELECT content FROM guides WHERE book = ?1 AND chapter = ?2")?
            .query_row(params![book, chapter], |row| row.get(0))
            .optional()?;
        content
            .map(|content| {
                Ok(Guide {
                    book: book.to_owned(),
                    chapter,
                    nodes: stored::decode(&content)?,
                })
            })
            .transpose()
    }

    /// Every chapter the guide covers, as book code and chapter, in canonical order.
    pub fn chapters(&self) -> Result<Vec<(String, u16)>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT guides.book, guides.chapter
             FROM guides JOIN books ON books.code = guides.book
             ORDER BY books.position, guides.chapter",
        )?;
        let chapters = statement
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<rusqlite::Result<_>>()?;
        Ok(chapters)
    }
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;
    use crate::content::{Reference, Text};
    use crate::module::{Commentary, Module, kind_of};

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "guide-en".into(),
            name: "Chapter guides".into(),
            abbreviation: "Guide".into(),
            language: "en".into(),
            license: "GPL-3.0-or-later".into(),
            source: Some("Written for Sinai".into()),
        }
    }

    fn guide(chapter: u16, point: &str) -> Guide {
        Guide {
            book: "MRK".into(),
            chapter,
            nodes: vec![
                Node::text(point),
                Node::paragraph(),
                Node::Text(Text {
                    text: "1–8".into(),
                    reference: Some(Reference {
                        book: "MRK".into(),
                        chapter,
                        verse: 1,
                        end_chapter: chapter,
                        end_verse: 8,
                    }),
                    ..Text::default()
                }),
                Node::text(" John prepares the way."),
            ],
        }
    }

    #[test]
    fn a_chapter_has_its_guide_and_others_have_none() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("guide.sqlite");
        let mut writer = GuideWriter::create(&path, &info()).unwrap();
        writer.add_book("MRK", "Mark").unwrap();
        writer.add_guide(&guide(2, "Questions.")).unwrap();
        writer.add_guide(&guide(1, "Good news.")).unwrap();
        writer.finish().unwrap();

        assert_eq!(kind_of(&path).unwrap(), Kind::Guide);
        let guides = Guides::open(&path).unwrap();
        assert_eq!(guides.info(), &info());
        assert_eq!(
            guides.chapter("MRK", 1).unwrap(),
            Some(guide(1, "Good news."))
        );
        assert_eq!(guides.chapter("MRK", 3).unwrap(), None);
        assert_eq!(guides.chapter("JHN", 1).unwrap(), None);
        assert_eq!(
            guides.chapters().unwrap(),
            [("MRK".to_owned(), 1), ("MRK".to_owned(), 2)]
        );

        // A guide is neither a Bible nor a commentary.
        assert!(Module::open(&path).is_err());
        assert!(Commentary::open(&path).is_err());
    }

    #[test]
    fn an_empty_guide_and_a_second_guide_to_one_chapter_are_refused() {
        let dir = TempDir::new().unwrap();
        let mut writer = GuideWriter::create(&dir.path().join("g.sqlite"), &info()).unwrap();
        writer.add_book("MRK", "Mark").unwrap();
        let empty = Guide {
            book: "MRK".into(),
            chapter: 1,
            nodes: Vec::new(),
        };
        assert!(writer.add_guide(&empty).is_err());
        writer.add_guide(&guide(1, "Once.")).unwrap();
        assert!(writer.add_guide(&guide(1, "Twice.")).is_err());
    }

    #[test]
    fn a_book_without_guides_cannot_be_finished() {
        let dir = TempDir::new().unwrap();
        let mut writer = GuideWriter::create(&dir.path().join("g.sqlite"), &info()).unwrap();
        writer.add_book("MRK", "Mark").unwrap();
        assert!(matches!(writer.finish(), Err(Error::Incomplete(_))));
    }
}

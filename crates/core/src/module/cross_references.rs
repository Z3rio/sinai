//! Cross-reference modules: for each verse, the other passages that speak of the same thing,
//! ranked by how useful readers found each link.

use std::path::Path;

use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};

use super::reader::open_file;
use super::writer::{add_book, finish, start};
use super::{Kind, ModuleInfo};
use crate::content::Reference;
use crate::{Error, Result};

/// A link from a verse to a passage on the same thing.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CrossReference {
    /// The verse it is from, in the chapter asked for.
    pub verse: u16,
    /// The passage it leads to.
    pub to: Reference,
    /// How many readers found the link useful, less those who did not. Always above 0.
    pub votes: u32,
}

/// Writes a new cross-reference module.
///
/// Like [`super::ModuleWriter`], everything is written in one transaction: call
/// [`CrossReferenceWriter::finish`] to keep the result.
pub struct CrossReferenceWriter {
    conn: Connection,
}

impl CrossReferenceWriter {
    /// Starts a new cross-reference module at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &ModuleInfo) -> Result<Self> {
        Ok(Self {
            conn: start(path, info, Kind::CrossReferences)?,
        })
    }

    /// Declares a book. Must be called before any of the book's links are added.
    pub fn add_book(&mut self, code: &str, name: &str) -> Result<()> {
        add_book(&self.conn, code, name)
    }

    /// Adds a link from a verse of a declared book. A verse links to a passage once.
    pub fn add(
        &mut self,
        book: &str,
        chapter: u16,
        verse: u16,
        to: &Reference,
        votes: u32,
    ) -> Result<()> {
        if votes == 0 {
            return Err(Error::Incomplete(
                "a cross-reference no reader found useful",
            ));
        }
        self.conn
            .prepare_cached(
                "INSERT INTO cross_references (book, chapter, verse, target, votes)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
            )?
            .execute(params![book, chapter, verse, to.to_string(), votes])?;
        Ok(())
    }

    /// Completes the module and closes the file.
    pub fn finish(self) -> Result<()> {
        finish(
            self.conn,
            "cross_references",
            "a book was declared but has no cross-references",
        )
    }
}

/// An open cross-reference module.
pub struct CrossReferences {
    conn: Connection,
    info: ModuleInfo,
}

impl CrossReferences {
    /// Opens the module at `path` for reading. A module of another kind is refused.
    pub fn open(path: &Path) -> Result<Self> {
        let (conn, info) = open_file(path, Kind::CrossReferences)?;
        Ok(Self { conn, info })
    }

    /// What the module says about itself.
    pub fn info(&self) -> &ModuleInfo {
        &self.info
    }

    /// Every link from the verses of a chapter: verse by verse, the most useful first.
    pub fn chapter(&self, book: &str, chapter: u16) -> Result<Vec<CrossReference>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT verse, target, votes FROM cross_references
             WHERE book = ?1 AND chapter = ?2
             ORDER BY verse, votes DESC, target",
        )?;
        let rows = statement.query_map(params![book, chapter], |row| {
            Ok((
                row.get::<_, u16>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, u32>(2)?,
            ))
        })?;
        rows.map(|row| {
            let (verse, target, votes) = row?;
            let to = target
                .parse()
                .map_err(|_| Error::Incomplete("a cross-reference leads nowhere"))?;
            Ok(CrossReference { verse, to, votes })
        })
        .collect()
    }
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;
    use crate::module::{Module, kind_of};

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "openbible-xref".into(),
            name: "Cross-references".into(),
            abbreviation: "OpenBible".into(),
            language: "en".into(),
            license: "CC BY 4.0".into(),
            source: Some("OpenBible.info".into()),
        }
    }

    fn reference(text: &str) -> Reference {
        text.parse().unwrap()
    }

    #[test]
    fn a_chapter_gives_its_links_verse_by_verse_the_most_useful_first() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("xref.sqlite");
        let mut writer = CrossReferenceWriter::create(&path, &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        writer
            .add("GEN", 1, 2, &reference("JOB 26:13"), 40)
            .unwrap();
        writer
            .add("GEN", 1, 1, &reference("JER 51:15"), 92)
            .unwrap();
        writer
            .add("GEN", 1, 1, &reference("HEB 1:10"), 195)
            .unwrap();
        writer
            .add("GEN", 1, 1, &reference("PRO 8:22-30"), 79)
            .unwrap();
        writer
            .add("GEN", 2, 1, &reference("EXO 20:11"), 30)
            .unwrap();
        writer.finish().unwrap();

        assert_eq!(kind_of(&path).unwrap(), Kind::CrossReferences);
        let module = CrossReferences::open(&path).unwrap();
        assert_eq!(module.info().id, "openbible-xref");
        let links: Vec<(u16, String, u32)> = module
            .chapter("GEN", 1)
            .unwrap()
            .into_iter()
            .map(|link| (link.verse, link.to.to_string(), link.votes))
            .collect();
        assert_eq!(
            links,
            [
                (1, "HEB 1:10".into(), 195),
                (1, "JER 51:15".into(), 92),
                (1, "PRO 8:22-30".into(), 79),
                (2, "JOB 26:13".into(), 40),
            ]
        );
        assert!(module.chapter("GEN", 3).unwrap().is_empty());
        // Nor is it a Bible, though it sits in the same folder.
        assert!(Module::open(&path).is_err());
    }

    #[test]
    fn a_link_no_one_found_useful_is_refused() {
        let dir = TempDir::new().unwrap();
        let mut writer =
            CrossReferenceWriter::create(&dir.path().join("xref.sqlite"), &info()).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        assert!(writer.add("GEN", 1, 1, &reference("JER 51:15"), 0).is_err());
    }
}

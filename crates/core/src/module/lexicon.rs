//! Lexicon modules: the Hebrew, Aramaic or Greek word behind each Strong's number, with what it
//! means. A Bible's words carry the numbers (`crate::content::Node::Text`); a lexicon explains
//! them.

use std::path::Path;

use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};

use super::reader::open_file;
use super::writer::start;
use super::{Kind, ModuleInfo};
use crate::{Error, Result};

/// The word behind one Strong's number.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LexiconEntry {
    /// The number: `H` for the Old Testament's Hebrew and Aramaic, `G` for the New Testament's
    /// Greek, then the number without leading zeros, as a Bible's words carry it (`H1`, `G3056`).
    pub strong: String,
    /// The word in its own script, pointed or accented: `אָב`, `λόγος`.
    pub lemma: String,
    /// The word in Latin letters: `ʼâb`, `lógos`.
    pub transliteration: String,
    /// How to say it, in the lexicon's own respelling: `awb`, `log'-os`.
    pub pronunciation: String,
    /// Where the word comes from, naming other numbers as `H24` or `G1537`. Empty when the
    /// lexicon says nothing.
    pub derivation: String,
    /// What the word means.
    pub definition: String,
    /// The ways the King James Version renders it. Empty when the lexicon gives none.
    pub renderings: String,
}

/// Whether `text` is a Strong's number as a Bible's words and a lexicon carry it.
pub fn is_strong_number(text: &str) -> bool {
    let mut chars = text.chars();
    matches!(chars.next(), Some('H' | 'G'))
        && matches!(chars.next(), Some('1'..='9'))
        && chars.all(|c| c.is_ascii_digit())
        && text.len() <= 6
}

/// Writes a new lexicon module, in one transaction: call [`LexiconWriter::finish`] to keep it.
pub struct LexiconWriter {
    conn: Connection,
}

impl LexiconWriter {
    /// Starts a new lexicon module at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &ModuleInfo) -> Result<Self> {
        Ok(Self {
            conn: start(path, info, Kind::Lexicon)?,
        })
    }

    /// Adds an entry. A number has one entry, and must be written as [`is_strong_number`] says.
    pub fn add(&mut self, entry: &LexiconEntry) -> Result<()> {
        if !is_strong_number(&entry.strong) {
            return Err(Error::Incomplete(
                "a lexicon entry without a Strong's number",
            ));
        }
        if entry.lemma.is_empty() || entry.definition.is_empty() {
            return Err(Error::Incomplete(
                "a lexicon entry without its word or meaning",
            ));
        }
        self.conn
            .prepare_cached(
                "INSERT INTO entries (strong, lemma, transliteration, pronunciation, derivation,
                                      definition, renderings)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            )?
            .execute(params![
                entry.strong,
                entry.lemma,
                entry.transliteration,
                entry.pronunciation,
                entry.derivation,
                entry.definition,
                entry.renderings,
            ])?;
        Ok(())
    }

    /// Completes the module and closes the file. A lexicon has no books, but must have entries.
    pub fn finish(self) -> Result<()> {
        let entries: u32 = self
            .conn
            .query_row("SELECT COUNT(*) FROM entries", [], |row| row.get(0))?;
        if entries == 0 {
            return Err(Error::Incomplete("the lexicon has no entries"));
        }
        self.conn.execute_batch("COMMIT;")?;
        self.conn.close().map_err(|(_, error)| error)?;
        Ok(())
    }
}

/// An open lexicon module.
pub struct Lexicon {
    conn: Connection,
    info: ModuleInfo,
}

impl Lexicon {
    /// Opens the module at `path` for reading. A module of another kind is refused.
    pub fn open(path: &Path) -> Result<Self> {
        let (conn, info) = open_file(path, Kind::Lexicon)?;
        Ok(Self { conn, info })
    }

    /// What the module says about itself.
    pub fn info(&self) -> &ModuleInfo {
        &self.info
    }

    /// The entry for a number, if the lexicon has one.
    pub fn entry(&self, strong: &str) -> Result<Option<LexiconEntry>> {
        let entry = self
            .conn
            .prepare_cached(
                "SELECT strong, lemma, transliteration, pronunciation, derivation, definition,
                        renderings
                 FROM entries WHERE strong = ?1",
            )?
            .query_row([strong], |row| {
                Ok(LexiconEntry {
                    strong: row.get(0)?,
                    lemma: row.get(1)?,
                    transliteration: row.get(2)?,
                    pronunciation: row.get(3)?,
                    derivation: row.get(4)?,
                    definition: row.get(5)?,
                    renderings: row.get(6)?,
                })
            })
            .optional()?;
        Ok(entry)
    }

    /// The entries for several numbers, in the order asked, each once; a number the lexicon does
    /// not have is left out.
    pub fn entries<'a>(
        &self,
        numbers: impl IntoIterator<Item = &'a str>,
    ) -> Result<Vec<LexiconEntry>> {
        let mut seen = std::collections::HashSet::new();
        let mut found = Vec::new();
        for number in numbers {
            if seen.insert(number)
                && let Some(entry) = self.entry(number)?
            {
                found.push(entry);
            }
        }
        Ok(found)
    }

    /// The words an entry is akin to: those its origin and its meaning name, then those whose
    /// origin names it.
    pub fn related(&self, entry: &LexiconEntry) -> Result<Vec<LexiconEntry>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT strong, derivation FROM entries
             WHERE derivation LIKE '%' || ?1 || '%' ORDER BY length(strong), strong",
        )?;
        let naming = statement
            .query_map([&entry.strong], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<rusqlite::Result<Vec<(String, String)>>>()?;
        let numbers = named(&entry.derivation)
            .chain(named(&entry.definition))
            .chain(
                naming
                    .iter()
                    .filter(|(_, origin)| named(origin).any(|number| number == entry.strong))
                    .map(|(strong, _)| strong.as_str()),
            );
        self.entries(numbers.filter(|number| *number != entry.strong))
    }
}

/// The Strong's numbers a text names.
fn named(text: &str) -> impl Iterator<Item = &str> {
    text.split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|word| is_strong_number(word))
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;
    use crate::module::{Module, kind_of};

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "strongs".into(),
            name: "Strong's dictionaries".into(),
            abbreviation: "Strong's".into(),
            language: "en".into(),
            license: "Public domain".into(),
            source: None,
        }
    }

    fn entry(strong: &str, lemma: &str, definition: &str) -> LexiconEntry {
        LexiconEntry {
            strong: strong.into(),
            lemma: lemma.into(),
            transliteration: String::new(),
            pronunciation: String::new(),
            derivation: String::new(),
            definition: definition.into(),
            renderings: String::new(),
        }
    }

    #[test]
    fn entries_come_back_by_number_in_the_order_asked() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("strongs.sqlite");
        let mut writer = LexiconWriter::create(&path, &info()).unwrap();
        writer.add(&entry("H1", "אָב", "father")).unwrap();
        writer
            .add(&entry("G3056", "λόγος", "something said"))
            .unwrap();
        writer.finish().unwrap();

        assert_eq!(kind_of(&path).unwrap(), Kind::Lexicon);
        let lexicon = Lexicon::open(&path).unwrap();
        assert_eq!(lexicon.info().id, "strongs");
        assert_eq!(lexicon.entry("H1").unwrap().unwrap().definition, "father");
        assert_eq!(lexicon.entry("H2").unwrap(), None);
        let found: Vec<String> = lexicon
            .entries(["G3056", "H9", "H1", "G3056"])
            .unwrap()
            .into_iter()
            .map(|entry| entry.strong)
            .collect();
        assert_eq!(found, ["G3056", "H1"]);
        // Nor is it a Bible, though it sits in the same folder.
        assert!(Module::open(&path).is_err());
    }

    #[test]
    fn a_word_is_akin_to_those_its_origin_names_and_those_that_name_it() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("strongs.sqlite");
        let mut writer = LexiconWriter::create(&path, &info()).unwrap();
        for (strong, lemma, derivation) in [
            ("G2", "Ἀαρών", "from G250;"),
            ("G25", "ἀγαπάω", "perhaps from ἄγαν (or compare G5689);"),
            ("G26", "ἀγάπη", "from G25 agapáō;"),
            ("G5368", "φιλέω", "from G5384;"),
            ("G5689", "ἐφοράω", "from G25 and G26;"),
        ] {
            writer
                .add(&LexiconEntry {
                    derivation: derivation.into(),
                    ..entry(strong, lemma, "to love. Compare G5368 philéō.")
                })
                .unwrap();
        }
        writer.finish().unwrap();
        let lexicon = Lexicon::open(&path).unwrap();
        let love = lexicon.entry("G25").unwrap().unwrap();
        let akin = lexicon.related(&love).unwrap();
        // Each once, and not the one whose number only starts the same.
        assert_eq!(
            akin.iter().map(|at| at.strong.as_str()).collect::<Vec<_>>(),
            ["G5689", "G5368", "G26"]
        );
    }

    #[test]
    fn an_entry_needs_a_number_a_word_and_a_meaning() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("strongs.sqlite");
        let mut writer = LexiconWriter::create(&path, &info()).unwrap();
        for strong in ["", "H", "H0", "H01", "X1", "h1", "H1a", "H1234567"] {
            assert!(
                writer.add(&entry(strong, "אָב", "father")).is_err(),
                "{strong}"
            );
        }
        assert!(writer.add(&entry("H1", "", "father")).is_err());
        assert!(writer.add(&entry("H1", "אָב", "")).is_err());
        assert!(writer.finish().is_err(), "a lexicon with no entries");
    }
}

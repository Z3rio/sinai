//! People and places: who and where the names in the text are.
//!
//! A study module is a module file of the kind `study` (see `docs/module-format.md`). It holds
//! every person and place the Bible names, what is known of each, and every verse each is named
//! in, together with the Strong's number of the word that names them there. That pair is what
//! tells the right person from others of the same name: Joseph the son of Jacob and Joseph the
//! husband of Mary are both `H3130` or `G2501`, but never in the same verses.
//!
//! Each mention also keeps the word the King James Version names them by there, which is how
//! the names are found in a translation without Strong's numbers ([`names`]).
//!
//! [`StudyWriter`] builds the file and [`Study`] reads it.

pub mod names;

use std::collections::BTreeMap;
use std::path::Path;

use rusqlite::{Connection, OpenFlags, OptionalExtension, params};
use serde::{Deserialize, Serialize};

use crate::content::Node;
use crate::module::{FORMAT_VERSION, Module};
use crate::{Error, Result, canon};

/// The `kind` a study module gives in its `meta` table.
pub const KIND: &str = "study";

/// How many places in the text a card lists to go to.
const SAMPLES: usize = 6;

const CREATE: &str = "
    CREATE TABLE meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE entries (
        id          INTEGER PRIMARY KEY,
        key         TEXT NOT NULL UNIQUE,
        kind        TEXT NOT NULL,
        name        TEXT NOT NULL,
        summary     TEXT,
        meaning     TEXT,
        description TEXT,
        longitude   REAL,
        latitude    REAL,
        near        TEXT,
        site        TEXT
    );

    CREATE TABLE relations (
        entry    INTEGER NOT NULL REFERENCES entries (id),
        relation TEXT NOT NULL,
        other    INTEGER NOT NULL REFERENCES entries (id),
        PRIMARY KEY (entry, relation, other)
    ) WITHOUT ROWID;

    CREATE TABLE mentions (
        book    TEXT NOT NULL,
        chapter INTEGER NOT NULL,
        verse   INTEGER NOT NULL,
        strong  TEXT NOT NULL,
        entry   INTEGER NOT NULL REFERENCES entries (id),
        word    TEXT,
        PRIMARY KEY (book, chapter, verse, strong, entry)
    ) WITHOUT ROWID;

    CREATE INDEX mentions_by_entry ON mentions (entry);
";

/// Whether an entry is a person or a place.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    /// A person, or a group of people named as one (a clan).
    Person,
    /// A place: a town, a land, a river, a mountain.
    Place,
}

impl Kind {
    fn as_str(self) -> &'static str {
        match self {
            Self::Person => "person",
            Self::Place => "place",
        }
    }

    fn parse(text: &str) -> Option<Self> {
        match text {
            "person" => Some(Self::Person),
            "place" => Some(Self::Place),
            _ => None,
        }
    }
}

/// How one person is related to another.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Relation {
    /// The other is this one's father.
    Father,
    /// The other is this one's mother.
    Mother,
    /// The other is a brother or sister.
    Sibling,
    /// The other is a husband or wife.
    Partner,
    /// The other is a son or daughter.
    Child,
}

impl Relation {
    fn as_str(self) -> &'static str {
        match self {
            Self::Father => "father",
            Self::Mother => "mother",
            Self::Sibling => "sibling",
            Self::Partner => "partner",
            Self::Child => "child",
        }
    }

    fn parse(text: &str) -> Option<Self> {
        match text {
            "father" => Some(Self::Father),
            "mother" => Some(Self::Mother),
            "sibling" => Some(Self::Sibling),
            "partner" => Some(Self::Partner),
            "child" => Some(Self::Child),
            _ => None,
        }
    }
}

/// Where a place is, as a point on the map.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Point {
    /// Degrees east.
    pub longitude: f64,
    /// Degrees north.
    pub latitude: f64,
    /// When the place itself has not been found, the name of the place it is known to be near,
    /// whose point this is.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub near: Option<String>,
    /// The modern place it is identified with, such as "Tel Avdon", when that is not simply its
    /// own name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub site: Option<String>,
}

/// One person or place.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Entry {
    /// A key unique to this person or place, such as `Joseph@Gen.30.24-Rev`.
    pub id: String,
    /// Person or place.
    pub kind: Kind,
    /// The name, as most English Bibles give it.
    pub name: String,
    /// A line saying who or what this is: "Jacob's son living at the time of the Patriarchs",
    /// or for a place the land it is in.
    pub summary: Option<String>,
    /// What the name means, as Hitchcock's dictionary (1869) gives it.
    pub meaning: Option<String>,
    /// A description from Easton's Bible Dictionary (1897).
    pub description: Option<String>,
    /// Where a place is, when that is known.
    pub point: Option<Point>,
}

/// A person or place named in one verse of a chapter.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Mention {
    /// The verse.
    pub verse: u16,
    /// The Strong's number of the word that names them, such as `H3130`.
    pub strong: String,
    /// The person or place.
    pub id: String,
    /// Their name.
    pub name: String,
    /// Person or place.
    pub kind: Kind,
    /// Where the chapter names another person (or place) of the same name, what tells this one
    /// from them: "Apostle, son of Zebedee", or a place's modern name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub about: Option<String>,
}

/// A relative of a person, as a card lists them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Relative {
    /// How they are related.
    pub relation: Relation,
    /// The relative.
    pub id: String,
    /// Their name.
    pub name: String,
}

/// A verse, to go to.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct Reference {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
    /// The verse.
    pub verse: u16,
}

/// Everything a card about one person or place shows.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Card {
    /// The person or place.
    #[serde(flatten)]
    pub entry: Entry,
    /// Family, for a person: parents first, then brothers and sisters, partners and children.
    pub relatives: Vec<Relative>,
    /// In how many verses they are named.
    pub verses: usize,
    /// A few of those verses, in canonical order: the first in each book, as far as there is
    /// room.
    pub samples: Vec<Reference>,
}

/// A place as the map of the Bible lands draws it: where it is, and how often the Bible names it,
/// which decides whose name the map writes first when there is not room for all.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MapPlace {
    /// The place, as [`Study::card`] takes it.
    pub id: String,
    /// Its name.
    pub name: String,
    /// Degrees east.
    pub longitude: f64,
    /// Degrees north.
    pub latitude: f64,
    /// In how many verses it is named.
    pub verses: u32,
    /// Its own site is not known: the point is that of a place it is known to be near.
    pub near: bool,
}

/// What a study module says about itself.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StudyInfo {
    /// Short identifier, such as `people-places`.
    pub id: String,
    /// Full name, such as "People and places".
    pub name: String,
    /// Licence of the data.
    pub license: String,
    /// Where the data came from.
    pub source: Option<String>,
}

/// Writes a new study module.
///
/// Everything is written in one transaction: call [`StudyWriter::finish`] to keep the result.
pub struct StudyWriter {
    conn: Connection,
}

impl StudyWriter {
    /// Starts a new study module at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &StudyInfo) -> Result<Self> {
        if path.exists() {
            std::fs::remove_file(path)?;
        }
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "application_id", crate::module::APPLICATION_ID)?;
        conn.pragma_update(None, "user_version", FORMAT_VERSION)?;
        conn.execute_batch("BEGIN;")?;
        conn.execute_batch(CREATE)?;
        let writer = Self { conn };
        writer.put_meta("kind", KIND)?;
        writer.put_meta("id", &info.id)?;
        writer.put_meta("name", &info.name)?;
        writer.put_meta("license", &info.license)?;
        if let Some(source) = &info.source {
            writer.put_meta("source", source)?;
        }
        Ok(writer)
    }

    /// Adds a person or place. Its id must be new.
    pub fn add_entry(&mut self, entry: &Entry) -> Result<()> {
        let point = entry.point.as_ref();
        self.conn
            .prepare_cached(
                "INSERT INTO entries
                 (key, kind, name, summary, meaning, description, longitude, latitude, near, site)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            )?
            .execute(params![
                entry.id,
                entry.kind.as_str(),
                entry.name,
                entry.summary,
                entry.meaning,
                entry.description,
                point.map(|point| point.longitude),
                point.map(|point| point.latitude),
                point.and_then(|point| point.near.as_deref()),
                point.and_then(|point| point.site.as_deref()),
            ])?;
        Ok(())
    }

    /// Records that `other` is `from`'s father, mother, brother and so on. Both must have been
    /// added.
    pub fn add_relation(&mut self, from: &str, relation: Relation, other: &str) -> Result<()> {
        let from = self.row(from)?;
        let other = self.row(other)?;
        self.conn
            .prepare_cached(
                "INSERT OR IGNORE INTO relations (entry, relation, other) VALUES (?1, ?2, ?3)",
            )?
            .execute(params![from, relation.as_str(), other])?;
        Ok(())
    }

    /// Records that the person or place `id` is named in a verse by a word with the Strong's
    /// number `strong`.
    pub fn add_mention(&mut self, id: &str, strong: &str, at: &Reference) -> Result<()> {
        let entry = self.row(id)?;
        self.conn
            .prepare_cached(
                "INSERT OR IGNORE INTO mentions (book, chapter, verse, strong, entry)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
            )?
            .execute(params![at.book, at.chapter, at.verse, strong, entry])?;
        Ok(())
    }

    /// Records, for every mention, the word that names them in `bible`'s verse: the first
    /// capitalised word there with the mention's Strong's number, as it is printed, cut at an
    /// apostrophe (`David’s` is `David`). A mention whose number is on no capitalised word in
    /// the verse (a psalm's title, the "house" of Beth-millo) gets none. Call it once every
    /// mention has been added, with the King James Version. Returns how many got a word.
    pub fn spell_from(&mut self, bible: &Module) -> Result<usize> {
        let mut spelled = 0;
        let mut failure = None;
        let mut statement = self.conn.prepare(
            "UPDATE mentions SET word = ?5
             WHERE book = ?1 AND chapter = ?2 AND verse = ?3 AND strong = ?4 AND word IS NULL",
        )?;
        bible.each_verse(|book, chapter, verse, nodes| {
            for node in &nodes {
                let Node::Text(run) = node else { continue };
                let word = run.text.trim();
                if run.strong.is_empty() || !capitalised(word) {
                    continue;
                }
                let word = word.split(['’', '\'']).next().unwrap_or(word).trim();
                for strong in &run.strong {
                    match statement.execute(params![book, chapter, verse, strong, word]) {
                        Ok(changed) => spelled += changed,
                        Err(error) => failure = Some(error),
                    }
                }
            }
        })?;
        match failure {
            Some(error) => Err(error.into()),
            None => Ok(spelled),
        }
    }

    /// Completes the module and closes the file.
    pub fn finish(self) -> Result<()> {
        let entries: u32 = self
            .conn
            .query_row("SELECT COUNT(*) FROM entries", [], |row| row.get(0))?;
        if entries == 0 {
            return Err(Error::Incomplete(
                "the study module has no people or places",
            ));
        }
        self.conn.execute_batch("COMMIT;")?;
        self.conn.close().map_err(|(_, error)| error)?;
        Ok(())
    }

    fn row(&self, id: &str) -> Result<i64> {
        self.conn
            .prepare_cached("SELECT id FROM entries WHERE key = ?1")?
            .query_row([id], |row| row.get(0))
            .optional()?
            .ok_or_else(|| Error::EntryNotFound(id.to_owned()))
    }

    fn put_meta(&self, key: &str, value: &str) -> Result<()> {
        self.conn.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)",
            params![key, value],
        )?;
        Ok(())
    }
}

/// Whether a word is written as a name: `Joseph`, not `house`, nor `LORD` in capitals.
pub(crate) fn capitalised(word: &str) -> bool {
    word.chars().next().is_some_and(char::is_uppercase) && word.chars().any(char::is_lowercase)
}

/// An open study module.
pub struct Study {
    conn: Connection,
    info: StudyInfo,
}

impl Study {
    /// Opens the study module at `path` for reading.
    pub fn open(path: &Path) -> Result<Self> {
        let conn = Connection::open_with_flags(
            path,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )?;
        let not_one = || Error::NotAModule(path.to_owned());
        let application_id = conn
            .query_row("PRAGMA application_id", [], |row| row.get::<_, i32>(0))
            .map_err(|_| not_one())?;
        if application_id != crate::module::APPLICATION_ID {
            return Err(not_one());
        }
        let found: u32 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
        if found != FORMAT_VERSION {
            return Err(Error::UnsupportedFormat {
                found,
                supported: FORMAT_VERSION,
            });
        }
        let meta = |key: &str| -> Result<Option<String>> {
            Ok(conn
                .query_row("SELECT value FROM meta WHERE key = ?1", [key], |row| {
                    row.get(0)
                })
                .optional()?)
        };
        if meta("kind")?.as_deref() != Some(KIND) {
            return Err(not_one());
        }
        let info = StudyInfo {
            id: meta("id")?.ok_or_else(not_one)?,
            name: meta("name")?.ok_or_else(not_one)?,
            license: meta("license")?.ok_or_else(not_one)?,
            source: meta("source")?,
        };
        Ok(Self { conn, info })
    }

    /// What the module says about itself.
    pub fn info(&self) -> &StudyInfo {
        &self.info
    }

    /// Every person and place named in a chapter, verse by verse. Where a verse names someone
    /// with two different words, each word is its own mention. Within a verse, as in
    /// [`Study::named`], the one named most often in the Bible comes first. Two of one name, such
    /// as the two Johns of Mark 1, also say which is which.
    pub fn chapter(&self, book: &str, chapter: u16) -> Result<Vec<Mention>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT mentions.verse, mentions.strong, entries.key, entries.name, entries.kind
             FROM mentions JOIN entries ON entries.id = mentions.entry
             WHERE mentions.book = ?1 AND mentions.chapter = ?2
             ORDER BY mentions.verse,
               (SELECT COUNT(*) FROM mentions AS other WHERE other.entry = entries.id) DESC,
               entries.key, mentions.strong",
        )?;
        let rows = statement.query_map(params![book, chapter], |row| {
            Ok((
                row.get::<_, u16>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        })?;
        let mut found = Vec::new();
        for row in rows {
            let (verse, strong, id, name, kind) = row?;
            found.push(Mention {
                verse,
                strong,
                id,
                name,
                kind: Kind::parse(&kind).ok_or(Error::Incomplete("an entry of an unknown kind"))?,
                about: None,
            });
        }
        let mut about = BTreeMap::new();
        for one in &found {
            let shared = found.iter().any(|other| {
                other.name == one.name && other.kind == one.kind && other.id != one.id
            });
            if shared && !about.contains_key(&one.id) {
                about.insert(one.id.clone(), known_by(&self.card(&one.id)?));
            }
        }
        for one in &mut found {
            one.about = about.get(&one.id).cloned().flatten();
        }
        Ok(found)
    }

    /// Who or what the word with Strong's number `strong` names in one verse: usually one
    /// person or place, rarely more where the sources cannot tell, and none for a word that is
    /// not a name. The one named most often in the Bible comes first.
    pub fn named(&self, at: &Reference, strong: &str) -> Result<Vec<String>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT entries.key FROM mentions JOIN entries ON entries.id = mentions.entry
             WHERE mentions.book = ?1 AND mentions.chapter = ?2 AND mentions.verse = ?3
               AND mentions.strong = ?4
             ORDER BY (SELECT COUNT(*) FROM mentions AS other WHERE other.entry = entries.id)
               DESC, entries.key",
        )?;
        let rows = statement.query_map(params![at.book, at.chapter, at.verse, strong], |row| {
            row.get::<_, String>(0)
        })?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    /// Hands every mention to `visit`: the verse, and the Strong's number of the word that names
    /// someone there. Each verse and number comes once, however many it may name.
    pub fn each_mention(&self, mut visit: impl FnMut(&Reference, &str)) -> Result<()> {
        let mut statement = self
            .conn
            .prepare("SELECT DISTINCT book, chapter, verse, strong FROM mentions")?;
        let mut rows = statement.query([])?;
        while let Some(row) = rows.next()? {
            let at = Reference {
                book: row.get(0)?,
                chapter: row.get(1)?,
                verse: row.get(2)?,
            };
            let strong: String = row.get(3)?;
            visit(&at, &strong);
        }
        Ok(())
    }

    /// Every place with a point on the map, the most often named first (then by name), with how
    /// many verses name each.
    pub fn places_on_map(&self) -> Result<Vec<MapPlace>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT entries.key, entries.name, entries.longitude, entries.latitude,
               entries.near IS NOT NULL, COALESCE(counted.verses, 0)
             FROM entries
             LEFT JOIN (
               SELECT entry, COUNT(*) AS verses
               FROM (SELECT DISTINCT entry, book, chapter, verse FROM mentions)
               GROUP BY entry
             ) AS counted ON counted.entry = entries.id
             WHERE entries.kind = 'place'
               AND entries.longitude IS NOT NULL AND entries.latitude IS NOT NULL
             ORDER BY 6 DESC, entries.name, entries.key",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(MapPlace {
                id: row.get(0)?,
                name: row.get(1)?,
                longitude: row.get(2)?,
                latitude: row.get(3)?,
                near: row.get(4)?,
                verses: row.get(5)?,
            })
        })?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    /// The card for one person or place.
    pub fn card(&self, id: &str) -> Result<Card> {
        let found = self
            .conn
            .prepare_cached(
                "SELECT id, kind, name, summary, meaning, description, longitude, latitude, near,
                   site
                 FROM entries WHERE key = ?1",
            )?
            .query_row([id], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, Option<String>>(3)?,
                    row.get::<_, Option<String>>(4)?,
                    row.get::<_, Option<String>>(5)?,
                    row.get::<_, Option<f64>>(6)?,
                    row.get::<_, Option<f64>>(7)?,
                    row.get::<_, Option<String>>(8)?,
                    row.get::<_, Option<String>>(9)?,
                ))
            })
            .optional()?;
        let Some((row, kind, name, summary, meaning, description, longitude, latitude, near, site)) =
            found
        else {
            return Err(Error::EntryNotFound(id.to_owned()));
        };
        let point = longitude.zip(latitude).map(|(longitude, latitude)| Point {
            longitude,
            latitude,
            near,
            site,
        });
        let entry = Entry {
            id: id.to_owned(),
            kind: Kind::parse(&kind).ok_or(Error::Incomplete("an entry of an unknown kind"))?,
            name,
            summary,
            meaning,
            description,
            point,
        };
        let (verses, samples) = self.verses_of(row)?;
        Ok(Card {
            entry,
            relatives: self.relatives_of(row)?,
            verses,
            samples,
        })
    }

    fn relatives_of(&self, row: i64) -> Result<Vec<Relative>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT relations.relation, entries.key, entries.name
             FROM relations JOIN entries ON entries.id = relations.other
             WHERE relations.entry = ?1",
        )?;
        let rows = statement.query_map([row], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        let mut relatives = Vec::new();
        for found in rows {
            let (relation, id, name) = found?;
            if let Some(relation) = Relation::parse(&relation) {
                relatives.push(Relative { relation, id, name });
            }
        }
        // Parents, then brothers and sisters, partners and children; each group as listed in
        // the sources is not kept, so by name.
        relatives.sort_by(|a, b| (a.relation, &a.name).cmp(&(b.relation, &b.name)));
        Ok(relatives)
    }

    /// How many verses name the entry, and the first verse of each book that does, in canonical
    /// order, as many as a card has room for.
    fn verses_of(&self, row: i64) -> Result<(usize, Vec<Reference>)> {
        let mut statement = self.conn.prepare_cached(
            "SELECT DISTINCT book, chapter, verse FROM mentions WHERE entry = ?1",
        )?;
        let rows = statement.query_map([row], |row| {
            Ok(Reference {
                book: row.get(0)?,
                chapter: row.get(1)?,
                verse: row.get(2)?,
            })
        })?;
        let mut all: Vec<Reference> = rows.collect::<std::result::Result<_, _>>()?;
        all.sort_by_key(|at| {
            (
                canon::lookup(&at.book).map_or(u16::MAX, |entry| entry.position),
                at.chapter,
                at.verse,
            )
        });
        let mut first_in_book: BTreeMap<u16, &Reference> = BTreeMap::new();
        for at in &all {
            let position = canon::lookup(&at.book).map_or(u16::MAX, |entry| entry.position);
            first_in_book.entry(position).or_insert(at);
        }
        let mut samples: Vec<Reference> = first_in_book.values().map(|at| (*at).clone()).collect();
        // A person named in only one or two books is shown at more of their verses instead.
        for at in &all {
            if samples.len() >= SAMPLES {
                break;
            }
            if !samples.contains(at) {
                samples.push(at.clone());
            }
        }
        samples.sort_by_key(|at| {
            (
                canon::lookup(&at.book).map_or(u16::MAX, |entry| entry.position),
                at.chapter,
                at.verse,
            )
        });
        samples.truncate(SAMPLES);
        Ok((all.len(), samples))
    }
}

/// What tells a person or place from others of the same name, in a few words: what they were and
/// their nearest relative, or the place's modern name. None when nothing is known.
fn known_by(card: &Card) -> Option<String> {
    let entry = &card.entry;
    if entry.kind == Kind::Place {
        return entry.point.as_ref()?.site.clone();
    }
    // The summary goes "Apostle living at the time of the New Testament".
    let summary = entry.summary.as_deref().unwrap_or_default();
    let role = summary.split(" living ").next().unwrap_or_default();
    // "Jesus' mother", "Jacob's son": enough by itself.
    if role.contains('\'') {
        return Some(role.to_owned());
    }
    let woman = matches!(role, "Woman" | "Queen" | "Prophetess");
    let relative = [
        (Relation::Father, "son", "daughter"),
        (Relation::Mother, "son", "daughter"),
        (Relation::Partner, "husband", "wife"),
        (Relation::Child, "father", "mother"),
        (Relation::Sibling, "brother", "sister"),
    ]
    .into_iter()
    .find_map(|(relation, his, hers)| {
        // One with no name of their own ("a wife of Simeon") tells the reader nothing.
        let named = card.relatives.iter().find(|other| {
            other.relation == relation && other.name.starts_with(char::is_uppercase)
        })?;
        Some(format!(
            "{} of {}",
            if woman { hers } else { his },
            named.name
        ))
    });
    let role = (!matches!(role, "" | "Man" | "Woman") && !role.contains(" of ")).then_some(role);
    match (role, relative) {
        (Some(role), Some(relative)) => Some(format!("{role}, {relative}")),
        (Some(role), None) => Some(role.to_owned()),
        (None, Some(relative)) => Some(relative[..1].to_uppercase() + &relative[1..]),
        (None, None) => None,
    }
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;

    fn at(book: &str, chapter: u16, verse: u16) -> Reference {
        Reference {
            book: book.into(),
            chapter,
            verse,
        }
    }

    fn person(id: &str, name: &str, summary: &str) -> Entry {
        Entry {
            id: id.into(),
            kind: Kind::Person,
            name: name.into(),
            summary: Some(summary.into()),
            meaning: Some("increase; addition".into()),
            description: None,
            point: None,
        }
    }

    /// Two men called Joseph, named by the same Strong's numbers, and a place.
    fn two_josephs(dir: &TempDir) -> std::path::PathBuf {
        let path = dir.path().join("study.sqlite");
        let info = StudyInfo {
            id: "people-places".into(),
            name: "People and places".into(),
            license: "CC BY 4.0".into(),
            source: None,
        };
        let mut writer = StudyWriter::create(&path, &info).unwrap();
        writer
            .add_entry(&person(
                "Joseph@Gen.30.24-Rev",
                "Joseph",
                "Jacob's son living at the time of the Patriarchs",
            ))
            .unwrap();
        writer
            .add_entry(&person(
                "Joseph@Mat.1.16-Jhn",
                "Joseph",
                "Mary's husband living at the time of the New Testament",
            ))
            .unwrap();
        writer
            .add_entry(&person("Rachel@Gen.29.6-Mat", "Rachel", "Jacob's wife"))
            .unwrap();
        writer
            .add_entry(&Entry {
                id: "Bethlehem@Gen.35.19-Mat".into(),
                kind: Kind::Place,
                name: "Bethlehem".into(),
                summary: Some("Judea".into()),
                meaning: None,
                description: None,
                point: Some(Point {
                    longitude: 35.2,
                    latitude: 31.7,
                    near: None,
                    site: None,
                }),
            })
            .unwrap();
        writer
            .add_relation(
                "Joseph@Gen.30.24-Rev",
                Relation::Mother,
                "Rachel@Gen.29.6-Mat",
            )
            .unwrap();
        writer
            .add_relation(
                "Rachel@Gen.29.6-Mat",
                Relation::Child,
                "Joseph@Gen.30.24-Rev",
            )
            .unwrap();
        for (book, chapter, verse) in [("GEN", 30, 24), ("GEN", 37, 3), ("EXO", 1, 5)] {
            writer
                .add_mention("Joseph@Gen.30.24-Rev", "H3130", &at(book, chapter, verse))
                .unwrap();
        }
        writer
            .add_mention("Joseph@Gen.30.24-Rev", "G2501", &at("HEB", 11, 22))
            .unwrap();
        writer
            .add_mention("Joseph@Mat.1.16-Jhn", "G2501", &at("MAT", 1, 16))
            .unwrap();
        writer
            .add_mention("Joseph@Mat.1.16-Jhn", "G2501", &at("MAT", 2, 13))
            .unwrap();
        writer
            .add_mention("Bethlehem@Gen.35.19-Mat", "G965", &at("MAT", 2, 1))
            .unwrap();
        writer
            .add_mention("Rachel@Gen.29.6-Mat", "H7354", &at("GEN", 30, 22))
            .unwrap();
        writer.finish().unwrap();
        path
    }

    #[test]
    fn the_strongs_number_and_the_verse_tell_two_josephs_apart() {
        let dir = TempDir::new().unwrap();
        let study = Study::open(&two_josephs(&dir)).unwrap();

        assert_eq!(
            study.named(&at("MAT", 1, 16), "G2501").unwrap(),
            ["Joseph@Mat.1.16-Jhn"]
        );
        assert_eq!(
            study.named(&at("HEB", 11, 22), "G2501").unwrap(),
            ["Joseph@Gen.30.24-Rev"]
        );
        assert_eq!(
            study.named(&at("GEN", 37, 3), "H3130").unwrap(),
            ["Joseph@Gen.30.24-Rev"]
        );
        // The right number in a verse that does not name him, or a word that is not a name.
        assert!(study.named(&at("GEN", 37, 4), "H3130").unwrap().is_empty());
        assert!(study.named(&at("MAT", 1, 16), "G1080").unwrap().is_empty());
    }

    #[test]
    fn a_chapter_lists_who_and_what_it_names_by_verse() {
        let dir = TempDir::new().unwrap();
        let study = Study::open(&two_josephs(&dir)).unwrap();

        let found = study.chapter("MAT", 2).unwrap();
        let summary: Vec<_> = found
            .iter()
            .map(|m| (m.verse, m.name.as_str(), m.kind))
            .collect();
        assert_eq!(
            summary,
            [(1, "Bethlehem", Kind::Place), (13, "Joseph", Kind::Person)]
        );
        assert!(study.chapter("REV", 22).unwrap().is_empty());
    }

    #[test]
    fn two_of_one_name_in_a_chapter_say_which_is_which() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("study.sqlite");
        let info = StudyInfo {
            id: "people-places".into(),
            name: "People and places".into(),
            license: "CC BY 4.0".into(),
            source: None,
        };
        let mut writer = StudyWriter::create(&path, &info).unwrap();
        let nt = "living at the time of the New Testament";
        for (id, name, what) in [
            ("John@Mat.3.1", "John", "Prophet"),
            ("John@Mat.4.21", "John", "Apostle"),
            ("John@Mat.16.17", "John", "Man"),
            ("John@Act.13.5", "John", "Man"),
            ("Mary@Mat.1.16", "Mary", "Jesus' mother"),
            ("Mary@Mat.27.56", "Mary", "Woman"),
            ("Zebedee@Mat.4.21", "Zebedee", "Man"),
            ("wife@Mat.8.14", "wife of Peter", "Woman"),
        ] {
            writer
                .add_entry(&person(id, name, &format!("{what} {nt}")))
                .unwrap();
            writer.add_mention(id, "G1", &at("MRK", 1, 1)).unwrap();
        }
        for (one, relation, other) in [
            ("John@Mat.4.21", Relation::Father, "Zebedee@Mat.4.21"),
            ("John@Mat.3.1", Relation::Mother, "wife@Mat.8.14"),
            ("John@Mat.16.17", Relation::Child, "John@Mat.3.1"),
            ("Mary@Mat.27.56", Relation::Partner, "Zebedee@Mat.4.21"),
        ] {
            writer.add_relation(one, relation, other).unwrap();
        }
        writer
            .add_mention("John@Mat.4.21", "G1", &at("MRK", 2, 1))
            .unwrap();
        writer.finish().unwrap();
        let study = Study::open(&path).unwrap();

        let found = study.chapter("MRK", 1).unwrap();
        let about = |id: &str| found.iter().find(|m| m.id == id).unwrap().about.as_deref();
        assert_eq!(about("John@Mat.3.1"), Some("Prophet"));
        assert_eq!(about("John@Mat.4.21"), Some("Apostle, son of Zebedee"));
        assert_eq!(about("John@Mat.16.17"), Some("Father of John"));
        assert_eq!(about("John@Act.13.5"), None);
        assert_eq!(about("Mary@Mat.1.16"), Some("Jesus' mother"));
        assert_eq!(about("Mary@Mat.27.56"), Some("Wife of Zebedee"));
        assert_eq!(about("Zebedee@Mat.4.21"), None);
        // The only John of his chapter needs no telling apart.
        assert_eq!(study.chapter("MRK", 2).unwrap()[0].about, None);
    }

    #[test]
    fn a_card_has_family_places_to_go_and_a_count() {
        let dir = TempDir::new().unwrap();
        let study = Study::open(&two_josephs(&dir)).unwrap();

        let card = study.card("Joseph@Gen.30.24-Rev").unwrap();
        assert_eq!(card.entry.name, "Joseph");
        assert_eq!(card.verses, 4);
        assert_eq!(
            card.relatives,
            [Relative {
                relation: Relation::Mother,
                id: "Rachel@Gen.29.6-Mat".into(),
                name: "Rachel".into(),
            }]
        );
        // The first verse in each book first, then more, all in canonical order.
        assert_eq!(
            card.samples,
            [
                at("GEN", 30, 24),
                at("GEN", 37, 3),
                at("EXO", 1, 5),
                at("HEB", 11, 22)
            ]
        );

        let place = study.card("Bethlehem@Gen.35.19-Mat").unwrap();
        assert!(
            place
                .entry
                .point
                .is_some_and(|p| (p.latitude - 31.7).abs() < 1e-9)
        );
        assert!(matches!(
            study.card("Nobody@Gen.1.1"),
            Err(Error::EntryNotFound(_))
        ));
    }

    #[test]
    fn a_card_reads_back_as_the_interface_receives_it() {
        let dir = TempDir::new().unwrap();
        let study = Study::open(&two_josephs(&dir)).unwrap();
        let card = study.card("Rachel@Gen.29.6-Mat").unwrap();
        let json = serde_json::to_value(&card).unwrap();
        assert_eq!(json["kind"], "person");
        assert_eq!(json["relatives"][0]["relation"], "child");
        assert!(json.get("point").is_some_and(serde_json::Value::is_null));
        let back: Card = serde_json::from_value(json).unwrap();
        assert_eq!(back, card);
    }

    #[test]
    fn the_map_has_every_place_with_a_point_the_most_named_first() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("study.sqlite");
        let info = StudyInfo {
            id: "people-places".into(),
            name: "People and places".into(),
            license: "CC BY 4.0".into(),
            source: None,
        };
        let place = |id: &str, name: &str, point: Option<Point>| Entry {
            id: id.into(),
            kind: Kind::Place,
            name: name.into(),
            summary: None,
            meaning: None,
            description: None,
            point,
        };
        let at_point = |longitude, latitude, near: Option<&str>| Point {
            longitude,
            latitude,
            near: near.map(Into::into),
            site: None,
        };
        let mut writer = StudyWriter::create(&path, &info).unwrap();
        writer
            .add_entry(&place(
                "Bethlehem@Gen.35.19-Mat",
                "Bethlehem",
                Some(at_point(35.2, 31.7, None)),
            ))
            .unwrap();
        writer
            .add_entry(&place(
                "Jerusalem@Jos.10.1-Rev",
                "Jerusalem",
                Some(at_point(35.23, 31.78, None)),
            ))
            .unwrap();
        writer
            .add_entry(&place(
                "Ephrath@Gen.35.16",
                "Ephrath",
                Some(at_point(35.2, 31.7, Some("Bethlehem"))),
            ))
            .unwrap();
        writer
            .add_entry(&place("Ophir@Gen.10.29", "Ophir", None))
            .unwrap();
        writer
            .add_entry(&person("Rachel@Gen.29.6-Mat", "Rachel", "Jacob's wife"))
            .unwrap();
        // Jerusalem in three verses, one of them by two words; Bethlehem in one.
        for (strong, verse) in [("H3389", 1), ("H3389", 2), ("H6726", 2), ("H3389", 3)] {
            writer
                .add_mention("Jerusalem@Jos.10.1-Rev", strong, &at("PSA", 122, verse))
                .unwrap();
        }
        writer
            .add_mention("Bethlehem@Gen.35.19-Mat", "G965", &at("MAT", 2, 1))
            .unwrap();
        writer
            .add_mention("Ophir@Gen.10.29", "H211", &at("GEN", 10, 29))
            .unwrap();
        writer.finish().unwrap();

        let study = Study::open(&path).unwrap();
        let places = study.places_on_map().unwrap();
        let summary: Vec<_> = places
            .iter()
            .map(|p| (p.name.as_str(), p.verses, p.near))
            .collect();
        // No person, and no place without a point; one named nowhere still has its point.
        assert_eq!(
            summary,
            [
                ("Jerusalem", 3, false),
                ("Bethlehem", 1, false),
                ("Ephrath", 0, true)
            ]
        );
        assert!((places[0].longitude - 35.23).abs() < 1e-9);
        assert!((places[0].latitude - 31.78).abs() < 1e-9);
        assert_eq!(places[0].id, "Jerusalem@Jos.10.1-Rev");

        let json = serde_json::to_value(&places[2]).unwrap();
        assert_eq!(json["near"], true);
        assert_eq!(json["verses"], 0);
    }

    #[test]
    fn each_mention_keeps_the_word_the_kjv_names_them_by() {
        let dir = TempDir::new().unwrap();
        let info = crate::module::ModuleInfo {
            id: "kjv".into(),
            name: "King James Version".into(),
            abbreviation: "KJV".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        };
        let kjv_path = dir.path().join("kjv.sqlite");
        let mut writer = crate::module::ModuleWriter::create(&kjv_path, &info).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        let word = |text: &str, strong: &str| {
            Node::Text(crate::content::Text {
                text: text.into(),
                strong: vec![strong.into()],
                ..crate::content::Text::default()
            })
        };
        writer
            .add_verse(
                "GEN",
                30,
                24,
                &[
                    Node::text("And she called "),
                    word("Joseph’s", "H3130"),
                    Node::text(" "),
                    word("house", "H1004"),
                ],
            )
            .unwrap();
        writer.finish().unwrap();
        let kjv = Module::open(&kjv_path).unwrap();

        let path = dir.path().join("study.sqlite");
        let info = StudyInfo {
            id: "people-places".into(),
            name: "People and places".into(),
            license: "CC BY 4.0".into(),
            source: None,
        };
        let mut writer = StudyWriter::create(&path, &info).unwrap();
        writer
            .add_entry(&person("Joseph@Gen.30.24-Rev", "Joseph", "Jacob's son"))
            .unwrap();
        writer
            .add_mention("Joseph@Gen.30.24-Rev", "H3130", &at("GEN", 30, 24))
            .unwrap();
        writer
            .add_mention("Joseph@Gen.30.24-Rev", "H1004", &at("GEN", 30, 24))
            .unwrap();
        assert_eq!(writer.spell_from(&kjv).unwrap(), 1);
        writer.finish().unwrap();

        let study = Study::open(&path).unwrap();
        let word_of = |strong: &str| -> Option<String> {
            study
                .conn
                .query_row(
                    "SELECT word FROM mentions WHERE strong = ?1",
                    [strong],
                    |row| row.get(0),
                )
                .unwrap()
        };
        // Cut at the apostrophe; a word in small letters is not a name.
        assert_eq!(word_of("H3130").as_deref(), Some("Joseph"));
        assert_eq!(word_of("H1004"), None);
    }

    #[test]
    fn a_bible_module_is_not_a_study_module() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("bible.sqlite");
        let info = crate::module::ModuleInfo {
            id: "t".into(),
            name: "T".into(),
            abbreviation: "T".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        };
        let mut writer = crate::module::ModuleWriter::create(&path, &info).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        writer
            .add_verse(
                "GEN",
                1,
                1,
                &[crate::content::Node::text("In the beginning")],
            )
            .unwrap();
        writer.finish().unwrap();
        assert!(matches!(Study::open(&path), Err(Error::NotAModule(_))));

        // And the other way round.
        assert!(matches!(
            crate::module::Module::open(&two_josephs(&dir)),
            Err(Error::WrongKind { .. })
        ));
    }
}

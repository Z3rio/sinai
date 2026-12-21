//! Building a module file.

use std::path::Path;

use rusqlite::{Connection, params};

use super::schema::{
    APPLICATION_ID, CREATE_BIBLE, CREATE_COMMENTARY, CREATE_COMMON, CREATE_CROSS_REFERENCES,
    CREATE_GUIDE, CREATE_LEXICON, CREATE_TOPICS, FORMAT_VERSION,
};
use super::stored;
use super::{Kind, ModuleInfo};
use crate::content::Node;
use crate::{Error, Result, canon};

/// Writes a new module file.
///
/// Everything is written in one transaction, so a build that fails part-way leaves no
/// half-finished module behind: call [`ModuleWriter::finish`] to keep the result.
pub struct ModuleWriter {
    conn: Connection,
}

impl ModuleWriter {
    /// Starts a new module at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &ModuleInfo) -> Result<Self> {
        Ok(Self {
            conn: start(path, info, Kind::Bible)?,
        })
    }

    /// Declares a book. Must be called before any of the book's verses are added.
    pub fn add_book(&mut self, code: &str, name: &str) -> Result<()> {
        add_book(&self.conn, code, name)
    }

    /// Adds one verse to a book that has been declared with [`ModuleWriter::add_book`].
    pub fn add_verse(
        &mut self,
        book: &str,
        chapter: u16,
        verse: u16,
        nodes: &[Node],
    ) -> Result<()> {
        self.conn
            .prepare_cached(
                "INSERT INTO verses (book, chapter, verse, content) VALUES (?1, ?2, ?3, ?4)",
            )?
            .execute(params![book, chapter, verse, stored::encode(nodes)?])?;
        Ok(())
    }

    /// Completes the module and closes the file.
    pub fn finish(self) -> Result<()> {
        finish(self.conn, "verses", "a book was declared but has no verses")
    }
}

/// Creates the file of a new module of the given kind, with its tables and settings, inside a
/// transaction that [`finish`] commits.
pub(super) fn start(path: &Path, info: &ModuleInfo, kind: Kind) -> Result<Connection> {
    if path.exists() {
        std::fs::remove_file(path)?;
    }
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "application_id", APPLICATION_ID)?;
    conn.pragma_update(None, "user_version", FORMAT_VERSION)?;
    conn.execute_batch("BEGIN;")?;
    conn.execute_batch(CREATE_COMMON)?;
    conn.execute_batch(match kind {
        Kind::Bible => CREATE_BIBLE,
        Kind::Commentary => CREATE_COMMENTARY,
        Kind::Guide => CREATE_GUIDE,
        Kind::CrossReferences => CREATE_CROSS_REFERENCES,
        Kind::Lexicon => CREATE_LEXICON,
        Kind::Topics => CREATE_TOPICS,
        // A study module has tables of its own, made by `crate::study::StudyWriter`.
        Kind::Study => return Err(Error::Incomplete("a study module made as a Bible")),
    })?;

    let put_meta = |key: &str, value: &str| {
        conn.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)",
            params![key, value],
        )
    };
    put_meta("kind", kind.name())?;
    put_meta("id", &info.id)?;
    put_meta("name", &info.name)?;
    put_meta("abbreviation", &info.abbreviation)?;
    put_meta("language", &info.language)?;
    put_meta("license", &info.license)?;
    if let Some(source) = &info.source {
        put_meta("source", source)?;
    }
    Ok(conn)
}

/// Declares a book of the canon in a module being written.
pub(super) fn add_book(conn: &Connection, code: &str, name: &str) -> Result<()> {
    let entry = canon::lookup(code).ok_or_else(|| Error::UnknownBook(code.to_owned()))?;
    conn.execute(
        "INSERT INTO books (code, position, name) VALUES (?1, ?2, ?3)",
        params![entry.code, entry.position, name],
    )?;
    Ok(())
}

/// Checks that the module has books and that each has something in `table`, then commits and
/// closes it.
pub(super) fn finish(conn: Connection, table: &str, empty_book: &'static str) -> Result<()> {
    let books: u32 = conn.query_row("SELECT COUNT(*) FROM books", [], |row| row.get(0))?;
    if books == 0 {
        return Err(Error::Incomplete("the module has no books"));
    }
    let empty: u32 = conn.query_row(
        &format!(
            "SELECT COUNT(*) FROM books
             WHERE NOT EXISTS (SELECT 1 FROM {table} WHERE {table}.book = books.code)"
        ),
        [],
        |row| row.get(0),
    )?;
    if empty > 0 {
        return Err(Error::Incomplete(empty_book));
    }
    conn.execute_batch("COMMIT;")?;
    conn.close().map_err(|(_, error)| error)?;
    Ok(())
}

//! Building a module file.

use std::path::Path;

use rusqlite::{Connection, params};

use super::ModuleInfo;
use super::schema::{APPLICATION_ID, CREATE, FORMAT_VERSION};
use super::stored;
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
        if path.exists() {
            std::fs::remove_file(path)?;
        }
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "application_id", APPLICATION_ID)?;
        conn.pragma_update(None, "user_version", FORMAT_VERSION)?;
        conn.execute_batch("BEGIN;")?;
        conn.execute_batch(CREATE)?;

        let writer = Self { conn };
        writer.put_meta("kind", "bible")?;
        writer.put_meta("id", &info.id)?;
        writer.put_meta("name", &info.name)?;
        writer.put_meta("abbreviation", &info.abbreviation)?;
        writer.put_meta("language", &info.language)?;
        writer.put_meta("license", &info.license)?;
        if let Some(source) = &info.source {
            writer.put_meta("source", source)?;
        }
        Ok(writer)
    }

    /// Declares a book. Must be called before any of the book's verses are added.
    pub fn add_book(&mut self, code: &str, name: &str) -> Result<()> {
        let entry = canon::lookup(code).ok_or_else(|| Error::UnknownBook(code.to_owned()))?;
        self.conn.execute(
            "INSERT INTO books (code, position, name) VALUES (?1, ?2, ?3)",
            params![entry.code, entry.position, name],
        )?;
        Ok(())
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
        let books: u32 = self
            .conn
            .query_row("SELECT COUNT(*) FROM books", [], |row| row.get(0))?;
        if books == 0 {
            return Err(Error::Incomplete("the module has no books"));
        }
        let empty: u32 = self.conn.query_row(
            "SELECT COUNT(*) FROM books
             WHERE NOT EXISTS (SELECT 1 FROM verses WHERE verses.book = books.code)",
            [],
            |row| row.get(0),
        )?;
        if empty > 0 {
            return Err(Error::Incomplete("a book was declared but has no verses"));
        }
        self.conn.execute_batch("COMMIT;")?;
        self.conn.close().map_err(|(_, error)| error)?;
        Ok(())
    }

    fn put_meta(&self, key: &str, value: &str) -> Result<()> {
        self.conn.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2)",
            params![key, value],
        )?;
        Ok(())
    }
}

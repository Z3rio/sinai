//! The database layout of a module file.

/// Version of the module format this build reads and writes.
pub const FORMAT_VERSION: u32 = 1;

/// Stamped into the `SQLite` header so a module can be told apart from any other database.
/// The bytes spell "BIBL".
pub(crate) const APPLICATION_ID: i32 = 0x4249_424C;

pub(super) const CREATE: &str = "
    CREATE TABLE meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE books (
        code     TEXT PRIMARY KEY,
        position INTEGER NOT NULL,
        name     TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE verses (
        book    TEXT NOT NULL REFERENCES books (code),
        chapter INTEGER NOT NULL,
        verse   INTEGER NOT NULL,
        content TEXT NOT NULL,
        PRIMARY KEY (book, chapter, verse)
    );
";

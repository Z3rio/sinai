//! The error type shared by the whole crate.

use std::path::PathBuf;

/// Anything that can go wrong in the core library.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// The underlying `SQLite` database reported a failure.
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),

    /// Stored verse content could not be encoded or decoded.
    #[error("content encoding error: {0}")]
    Content(#[from] serde_json::Error),

    /// A file system operation failed.
    #[error("file error: {0}")]
    Io(#[from] std::io::Error),

    /// The file exists but is not one of our module files.
    #[error("{} is not a module file", .0.display())]
    NotAModule(PathBuf),

    /// The module was written by a newer or older, incompatible version of the format.
    #[error("module uses format version {found}, but this build reads version {supported}")]
    UnsupportedFormat {
        /// Version recorded in the file.
        found: u32,
        /// Version this build understands.
        supported: u32,
    },

    /// A book code that is not in the canon table.
    #[error("unknown book code {0:?}")]
    UnknownBook(String),

    /// The module has no such chapter.
    #[error("{book} {chapter} is not in this module")]
    ChapterNotFound {
        /// Book code that was asked for.
        book: String,
        /// Chapter number that was asked for.
        chapter: u16,
    },

    /// The module has no such verse.
    #[error("{book} {chapter}:{verse} is not in this module")]
    VerseNotFound {
        /// Book code that was asked for.
        book: String,
        /// Chapter number that was asked for.
        chapter: u16,
        /// Verse number that was asked for.
        verse: u16,
    },

    /// A module was closed without the data it needs to be usable.
    #[error("module is incomplete: {0}")]
    Incomplete(&'static str),
}

/// Shorthand for results in this crate.
pub type Result<T> = std::result::Result<T, Error>;

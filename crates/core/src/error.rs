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

    /// The file is a module, but of another kind: a commentary opened as a Bible, say.
    #[error("{} is a {found} module, not a {expected}", path.display())]
    WrongKind {
        /// The module file.
        path: PathBuf,
        /// The kind that was asked for.
        expected: &'static str,
        /// The kind the module says it is.
        found: String,
    },

    /// The file exists but is not a notebook of notes and highlights.
    #[error("the file is not a notebook")]
    NotANotebook,

    /// The notebook was written by a newer or older, incompatible version of its format.
    #[error("the notebook uses format version {0}, which this build cannot read")]
    UnsupportedNotebook(i32),

    /// There is no note with this id, or it was removed.
    #[error("there is no note {0}")]
    NoteNotFound(String),

    /// A passage that ends before it starts, or is longer than verses learnt by heart may be.
    #[error("{0} is not a passage that can be learnt by heart")]
    NotAPassage(String),

    /// The passage is not among the verses learnt by heart.
    #[error("{0} is not among the verses learnt by heart")]
    NotByHeart(String),

    /// There is no prayer with this id, or it was removed.
    #[error("there is no prayer {0}")]
    PrayerNotFound(String),

    /// A prayer with no words.
    #[error("a prayer needs some words")]
    EmptyPrayer,

    /// Text that is not a date written as `2026-12-20`.
    #[error("{0:?} is not a date written as 2026-12-20")]
    NotADate(String),

    /// The system gave no random numbers to make an id with.
    #[error("no random numbers were available: {0}")]
    Random(String),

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

    /// The study module has no person or place with this id.
    #[error("there is no person or place {0}")]
    EntryNotFound(String),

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

    /// Text that is not a sync key.
    #[error("that is not a sync key: it has 32 letters and digits, in groups of four")]
    NotASyncKey,

    /// Syncing failed: the server could not be reached, or sent something unexpected.
    #[error("sync failed: {0}")]
    Sync(String),

    /// A module was closed without the data it needs to be usable.
    #[error("module is incomplete: {0}")]
    Incomplete(&'static str),
}

/// Shorthand for results in this crate.
pub type Result<T> = std::result::Result<T, Error>;

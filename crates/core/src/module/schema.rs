//! The database layout of a module file.

/// Version of the module format this build reads and writes.
pub const FORMAT_VERSION: u32 = 1;

/// Stamped into the `SQLite` header so a module can be told apart from any other database.
/// The bytes spell "BIBL".
pub(crate) const APPLICATION_ID: i32 = 0x4249_424C;

/// The tables every kind of module has.
pub(super) const CREATE_COMMON: &str = "
    CREATE TABLE meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE books (
        code     TEXT PRIMARY KEY,
        position INTEGER NOT NULL,
        name     TEXT NOT NULL
    ) WITHOUT ROWID;
";

/// The text of a Bible.
pub(super) const CREATE_BIBLE: &str = "
    CREATE TABLE verses (
        book    TEXT NOT NULL REFERENCES books (code),
        chapter INTEGER NOT NULL,
        verse   INTEGER NOT NULL,
        content TEXT NOT NULL,
        PRIMARY KEY (book, chapter, verse)
    );
";

/// The entries of a commentary.
pub(super) const CREATE_COMMENTARY: &str = "
    CREATE TABLE entries (
        book        TEXT NOT NULL REFERENCES books (code),
        chapter     INTEGER NOT NULL,
        verse       INTEGER NOT NULL,
        end_chapter INTEGER NOT NULL,
        end_verse   INTEGER NOT NULL,
        content     TEXT NOT NULL,
        PRIMARY KEY (book, chapter, verse)
    );
";

/// The chapter guides of a guide module: one for each chapter written about.
pub(super) const CREATE_GUIDE: &str = "
    CREATE TABLE guides (
        book    TEXT NOT NULL REFERENCES books (code),
        chapter INTEGER NOT NULL,
        content TEXT NOT NULL,
        PRIMARY KEY (book, chapter)
    ) WITHOUT ROWID;
";

/// The links of a cross-reference module: from a verse to a passage, ranked by readers' votes.
pub(super) const CREATE_CROSS_REFERENCES: &str = "
    CREATE TABLE cross_references (
        book    TEXT NOT NULL REFERENCES books (code),
        chapter INTEGER NOT NULL,
        verse   INTEGER NOT NULL,
        target  TEXT NOT NULL,
        votes   INTEGER NOT NULL,
        PRIMARY KEY (book, chapter, verse, target)
    ) WITHOUT ROWID;
";

/// The topics of a topical index in its order, each with its lines (JSON); what each line that
/// has passages is about; and the passages, chapter by chapter, to find the topics from a verse.
/// It has no books.
pub(super) const CREATE_TOPICS: &str = "
    CREATE TABLE topics (
        id    INTEGER PRIMARY KEY,
        name  TEXT NOT NULL UNIQUE,
        lines TEXT NOT NULL,
        best  TEXT NOT NULL
    );
    CREATE TABLE picked_topics (
        place   INTEGER PRIMARY KEY,
        heading TEXT NOT NULL,
        name    TEXT NOT NULL,
        topic   INTEGER NOT NULL REFERENCES topics (id)
    );
    CREATE TABLE topic_lines (
        topic INTEGER NOT NULL REFERENCES topics (id),
        line  INTEGER NOT NULL,
        about TEXT NOT NULL,
        PRIMARY KEY (topic, line)
    ) WITHOUT ROWID;
    CREATE TABLE topic_passages (
        book      TEXT NOT NULL,
        chapter   INTEGER NOT NULL,
        verse     INTEGER NOT NULL,
        end_verse INTEGER NOT NULL,
        topic     INTEGER NOT NULL,
        line      INTEGER NOT NULL,
        PRIMARY KEY (book, chapter, verse, end_verse, topic, line),
        FOREIGN KEY (topic, line) REFERENCES topic_lines (topic, line)
    ) WITHOUT ROWID;
";

/// The entries of a lexicon: the word behind each Strong's number. A lexicon has no books.
pub(super) const CREATE_LEXICON: &str = "
    CREATE TABLE entries (
        strong          TEXT PRIMARY KEY,
        lemma           TEXT NOT NULL,
        transliteration TEXT NOT NULL,
        pronunciation   TEXT NOT NULL,
        derivation      TEXT NOT NULL,
        definition      TEXT NOT NULL,
        renderings      TEXT NOT NULL
    ) WITHOUT ROWID;
";

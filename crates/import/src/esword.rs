//! Reads Bibles made for e-Sword: `.bblx` files (e-Sword 9 and later) and the `.bbli` files
//! readers make themselves. Both are `SQLite` databases with the same two tables:
//!
//! - `Details`: one row about the Bible. Older files have `Description`, `Abbreviation`,
//!   `Comments`, `Strong` and `RightToLeft`; e-Sword 11 files have `Title`, `Abbreviation`,
//!   `Information`, `Strongs` and `RightToLeft`. Columns are found by name.
//! - `Bible`: `Book`, `Chapter`, `Verse` and `Scripture`, one row a verse. Books are numbered 1
//!   to 66 in the Protestant order, then the Apocrypha (see [`book_code`]).
//!
//! e-Sword 11 files may also have a `Notes` table of footnotes, which the text points to.
//!
//! `Scripture` holds markup. Files up to e-Sword 10 use RTF: `\i` for the translators' added
//! words, a colour (`\cf`) for the words of Jesus, raised text (`\super`) for Strong's numbers,
//! `\par` for a new paragraph, and `\'e5` and `\u229?` for letters outside ASCII. e-Sword 11
//! uses tags like HTML: `<i>`, `<red>`, `<num>`, `<p>`, `<h2>` and `<not>`. One reader handles
//! both, and the tags theWord uses (`<FI>`, `<FR>`, `<WH430>`), which turn up in files
//! converted from it.
//!
//! e-Sword's own Bibles are locked (encrypted or compressed) so that other programs cannot read
//! them. Such a file is refused with [`Error::Locked`], never imported as garbage.

use std::collections::HashMap;
use std::io::Read as _;
use std::path::Path;

use bible_core::canon::{self, BookGroup};
use bible_core::content::{Heading, HeadingKind, Mark, Node, Note, Text};
use bible_core::module::{ModuleInfo, ModuleWriter};
use rusqlite::types::{Value, ValueRef};
use rusqlite::{Connection, OpenFlags};

use crate::{Error, Names, Summary};

/// The books after the 66, as e-Sword numbers them from 67. The additions to Esther and Daniel
/// and the Letter of Jeremiah have no numbers of their own: e-Sword keeps them inside Esther,
/// Daniel and Baruch.
const APOCRYPHA: &[&str] = &[
    "TOB", "JDT", "WIS", "SIR", "BAR", "1MA", "2MA", "1ES", "2ES", "3MA", "4MA", "MAN",
];

/// The USFM code of an e-Sword book number.
pub fn book_code(number: i64) -> Option<&'static str> {
    let index = usize::try_from(number.checked_sub(1)?).ok()?;
    if index < 66 {
        canon::all().nth(index).map(|entry| entry.code)
    } else {
        APOCRYPHA.get(index - 66).copied()
    }
}

/// English book names, as e-Sword files carry none of their own.
const ENGLISH: &[(&str, &str)] = &[
    ("GEN", "Genesis"),
    ("EXO", "Exodus"),
    ("LEV", "Leviticus"),
    ("NUM", "Numbers"),
    ("DEU", "Deuteronomy"),
    ("JOS", "Joshua"),
    ("JDG", "Judges"),
    ("RUT", "Ruth"),
    ("1SA", "1 Samuel"),
    ("2SA", "2 Samuel"),
    ("1KI", "1 Kings"),
    ("2KI", "2 Kings"),
    ("1CH", "1 Chronicles"),
    ("2CH", "2 Chronicles"),
    ("EZR", "Ezra"),
    ("NEH", "Nehemiah"),
    ("EST", "Esther"),
    ("JOB", "Job"),
    ("PSA", "Psalms"),
    ("PRO", "Proverbs"),
    ("ECC", "Ecclesiastes"),
    ("SNG", "Song of Solomon"),
    ("ISA", "Isaiah"),
    ("JER", "Jeremiah"),
    ("LAM", "Lamentations"),
    ("EZK", "Ezekiel"),
    ("DAN", "Daniel"),
    ("HOS", "Hosea"),
    ("JOL", "Joel"),
    ("AMO", "Amos"),
    ("OBA", "Obadiah"),
    ("JON", "Jonah"),
    ("MIC", "Micah"),
    ("NAM", "Nahum"),
    ("HAB", "Habakkuk"),
    ("ZEP", "Zephaniah"),
    ("HAG", "Haggai"),
    ("ZEC", "Zechariah"),
    ("MAL", "Malachi"),
    ("MAT", "Matthew"),
    ("MRK", "Mark"),
    ("LUK", "Luke"),
    ("JHN", "John"),
    ("ACT", "Acts"),
    ("ROM", "Romans"),
    ("1CO", "1 Corinthians"),
    ("2CO", "2 Corinthians"),
    ("GAL", "Galatians"),
    ("EPH", "Ephesians"),
    ("PHP", "Philippians"),
    ("COL", "Colossians"),
    ("1TH", "1 Thessalonians"),
    ("2TH", "2 Thessalonians"),
    ("1TI", "1 Timothy"),
    ("2TI", "2 Timothy"),
    ("TIT", "Titus"),
    ("PHM", "Philemon"),
    ("HEB", "Hebrews"),
    ("JAS", "James"),
    ("1PE", "1 Peter"),
    ("2PE", "2 Peter"),
    ("1JN", "1 John"),
    ("2JN", "2 John"),
    ("3JN", "3 John"),
    ("JUD", "Jude"),
    ("REV", "Revelation"),
    ("TOB", "Tobit"),
    ("JDT", "Judith"),
    ("WIS", "Wisdom"),
    ("SIR", "Sirach"),
    ("BAR", "Baruch"),
    ("1MA", "1 Maccabees"),
    ("2MA", "2 Maccabees"),
    ("1ES", "1 Esdras"),
    ("2ES", "2 Esdras"),
    ("3MA", "3 Maccabees"),
    ("4MA", "4 Maccabees"),
    ("MAN", "Prayer of Manasseh"),
];

fn english_name(code: &str) -> &str {
    ENGLISH
        .iter()
        .find(|(candidate, _)| *candidate == code)
        .map_or(code, |(_, name)| name)
}

/// What a file's `Details` table says about the Bible, with the gaps filled in.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Details {
    /// The file's name, to say where the text came from.
    pub file: String,
    /// The full name: `Title` or `Description`, else the file's name.
    pub name: String,
    /// `Abbreviation`, else the file's name in capitals.
    pub abbreviation: String,
    /// A BCP 47 tag: from a `Language` column if the file has one, else guessed from the text.
    /// `None` when neither tells.
    pub language: Option<String>,
    /// The file says its text carries Strong's numbers.
    pub strong: bool,
}

impl Details {
    /// The module's description, from what the file says. The licence is not in the file, so it
    /// is "Unknown"; an unknown language is `und`.
    pub fn info(&self) -> ModuleInfo {
        ModuleInfo {
            id: crate::identifier(&self.abbreviation),
            name: self.name.clone(),
            abbreviation: self.abbreviation.clone(),
            language: self.language.clone().unwrap_or_else(|| "und".to_owned()),
            license: "Unknown".to_owned(),
            source: Some(format!("e-Sword module {}", self.file)),
        }
    }
}

/// Reads what the file says about itself, and guesses the language from the first verses when
/// the file does not say.
pub fn read_details(path: &Path) -> Result<Details, Error> {
    let file = file_name(path);
    let conn = open(path)?;
    let tables = tables(&conn, &file)?;
    let stem = path
        .file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_default();
    let row = if tables.iter().any(|table| table == "details") {
        first_row(&conn, &file)?
    } else {
        HashMap::new()
    };
    let text = |keys: &[&str]| {
        keys.iter().find_map(|key| {
            let value = match row.get(*key)? {
                Value::Text(text) => plain(text),
                Value::Integer(number) => number.to_string(),
                _ => return None,
            };
            (!value.is_empty()).then_some(value)
        })
    };
    let truthy = |keys: &[&str]| {
        keys.iter().any(|key| match row.get(*key) {
            Some(Value::Integer(number)) => *number != 0,
            Some(Value::Text(text)) => matches!(
                text.trim().to_ascii_lowercase().as_str(),
                "1" | "true" | "yes"
            ),
            _ => false,
        })
    };

    let strong = truthy(&["strong", "strongs"]);
    let language = if let Some(stated) = text(&["language", "lang"]) {
        Some(stated)
    } else {
        let rows = read_rows(&conn, &file, Some(3000))?;
        let texts: Vec<String> = rows.rows.iter().map(|row| plain(&row.scripture)).collect();
        guess_language(texts.iter().map(String::as_str)).map(str::to_owned)
    };
    Ok(Details {
        name: text(&["title", "description"]).unwrap_or_else(|| stem.clone()),
        abbreviation: text(&["abbreviation"]).unwrap_or_else(|| stem.to_uppercase()),
        language,
        strong,
        file,
    })
}

/// Builds a module at `output` from the e-Sword Bible at `path`.
///
/// Book names are English unless `names` gives one. Books e-Sword numbers that are not known
/// here, and verses whose text cannot be read, are left out and listed in the summary.
pub fn import(
    path: &Path,
    output: &Path,
    info: &ModuleInfo,
    names: &Names,
) -> Result<Summary, Error> {
    let file = file_name(path);
    let details = read_details(path)?;
    let conn = open(path)?;
    let tables = tables(&conn, &file)?;
    let read = read_rows(&conn, &file, None)?;
    let footnotes = if tables.iter().any(|table| table == "notes") {
        read_notes(&conn)
    } else {
        HashMap::new()
    };

    let (mut verses, mut skipped) = parse_rows(&read.rows, details.strong);
    if read.unreadable > 0 {
        skipped.push(format!(
            "{} verses whose text could not be read",
            read.unreadable
        ));
    }
    place_paragraphs(&mut verses);
    let books = into_books(verses, &footnotes);
    if books.is_empty() {
        return Err(Error::NoBooks(path.to_owned()));
    }

    if let Some(parent) = output
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
    {
        std::fs::create_dir_all(parent).map_err(|source| Error::Read {
            path: parent.to_owned(),
            source,
        })?;
    }
    let mut writer = ModuleWriter::create(output, info)?;
    let mut count = 0;
    for book in &books {
        let name = names
            .get(book.code)
            .map_or_else(|| english_name(book.code), String::as_str);
        writer.add_book(book.code, name)?;
        for (chapter, verse, nodes) in &book.verses {
            writer.add_verse(book.code, *chapter, *verse, nodes)?;
        }
        count += book.verses.len();
    }
    writer.finish()?;
    Ok(Summary {
        books: books.len(),
        verses: count,
        skipped,
    })
}

/// Reads each row's markup, and says what was left out: books with numbers not known here,
/// and introductions (chapter or verse 0), which the module format has no place for.
fn parse_rows(rows: &[Row], bare_strong: bool) -> (Vec<Parsed>, Vec<String>) {
    let mut unknown_books: Vec<i64> = Vec::new();
    let mut introductions = 0;
    let mut verses: Vec<Parsed> = Vec::new();
    for row in rows {
        let Some(code) = book_code(row.book) else {
            if !unknown_books.contains(&row.book) {
                unknown_books.push(row.book);
            }
            continue;
        };
        let (Ok(chapter @ 1..), Ok(verse @ 1..)) =
            (u16::try_from(row.chapter), u16::try_from(row.verse))
        else {
            introductions += 1;
            continue;
        };
        if verses
            .last()
            .is_some_and(|last| last.code == code && last.chapter == chapter && last.verse == verse)
        {
            continue;
        }
        let prefix =
            if canon::lookup(code).is_some_and(|entry| entry.group == BookGroup::OldTestament) {
                'H'
            } else {
                'G'
            };
        verses.push(Parsed {
            code,
            number: row.book,
            chapter,
            verse,
            pieces: Parser::new(bare_strong, prefix, false).run(&row.scripture),
        });
    }
    let mut skipped: Vec<String> = unknown_books
        .into_iter()
        .map(|book| format!("e-Sword book {book}"))
        .collect();
    if introductions > 0 {
        skipped.push(format!(
            "{introductions} introductions (chapter or verse 0)"
        ));
    }
    (verses, skipped)
}

/// One book's verses, ready to write.
struct BookText {
    position: u16,
    code: &'static str,
    verses: Vec<(u16, u16, Vec<Node>)>,
}

/// Turns the verses into nodes, book by book in canonical order. A verse with no words left
/// is left out.
fn into_books(
    verses: Vec<Parsed>,
    footnotes: &HashMap<(i64, u16, u16, String), String>,
) -> Vec<BookText> {
    let jesus = words_of_jesus_colour(&verses);
    let mut books: Vec<BookText> = Vec::new();
    for parsed in verses {
        let lookup = |id: &str| {
            footnotes
                .get(&(parsed.number, parsed.chapter, parsed.verse, id.to_owned()))
                .cloned()
        };
        let nodes = to_nodes(parsed.pieces, jesus, &lookup);
        let has_words = nodes
            .iter()
            .any(|node| matches!(node, Node::Text(run) if !run.text.trim().is_empty()));
        if !has_words {
            continue;
        }
        let entry = (parsed.chapter, parsed.verse, nodes);
        match books.last_mut() {
            Some(book) if book.code == parsed.code => book.verses.push(entry),
            _ => books.push(BookText {
                position: canon::lookup(parsed.code).map_or(u16::MAX, |entry| entry.position),
                code: parsed.code,
                verses: vec![entry],
            }),
        }
    }
    books.sort_by_key(|book| book.position);
    books
}

fn file_name(path: &Path) -> String {
    path.file_name().map_or_else(
        || path.display().to_string(),
        |name| name.to_string_lossy().into_owned(),
    )
}

/// Opens the file read-only, after making sure it is an `SQLite` database at all. A locked e-Sword
/// file is encrypted as a whole, so its first bytes are not those of `SQLite`.
fn open(path: &Path) -> Result<Connection, Error> {
    let file = file_name(path);
    let mut header = [0u8; 16];
    let read = std::fs::File::open(path).and_then(|mut opened| opened.read_exact(&mut header));
    match read {
        Ok(()) if &header == b"SQLite format 3\0" => {}
        Ok(()) => return Err(Error::Locked(file)),
        Err(error) if error.kind() == std::io::ErrorKind::UnexpectedEof => {
            return Err(Error::Locked(file));
        }
        Err(source) => {
            return Err(Error::Read {
                path: path.to_owned(),
                source,
            });
        }
    }
    Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(sql(&file))
}

/// Turns a database error into ours: a file `SQLite` cannot read as a database is locked.
fn sql(file: &str) -> impl Fn(rusqlite::Error) -> Error + '_ {
    move |error| match error.sqlite_error_code() {
        Some(rusqlite::ErrorCode::NotADatabase) => Error::Locked(file.to_owned()),
        _ => Error::Damaged(format!("{file}: {error}")),
    }
}

/// The names of the file's tables, in lower case. A file without a `Bible` table is not an
/// e-Sword Bible (it may be one of e-Sword's commentaries or dictionaries).
fn tables(conn: &Connection, file: &str) -> Result<Vec<String>, Error> {
    let mut statement = conn
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .map_err(sql(file))?;
    let names: Vec<String> = statement
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(sql(file))?
        .filter_map(Result::ok)
        .map(|name| name.to_ascii_lowercase())
        .collect();
    if !names.iter().any(|name| name == "bible") {
        return Err(Error::NotABible(file.to_owned()));
    }
    Ok(names)
}

/// The first row of `Details`, by lower-case column name.
fn first_row(conn: &Connection, file: &str) -> Result<HashMap<String, Value>, Error> {
    let mut statement = conn
        .prepare("SELECT * FROM Details LIMIT 1")
        .map_err(sql(file))?;
    let columns: Vec<String> = statement
        .column_names()
        .map(str::to_ascii_lowercase)
        .collect();
    let mut rows = statement.query([]).map_err(sql(file))?;
    let mut found = HashMap::new();
    if let Some(row) = rows.next().map_err(sql(file))? {
        for (index, column) in columns.into_iter().enumerate() {
            if let Ok(value) = row.get::<_, Value>(index) {
                found.insert(column, value);
            }
        }
    }
    Ok(found)
}

struct Row {
    book: i64,
    chapter: i64,
    verse: i64,
    scripture: String,
}

struct Rows {
    rows: Vec<Row>,
    /// Verses left out because their text could not be read.
    unreadable: usize,
}

fn integer(value: ValueRef<'_>) -> i64 {
    match value {
        ValueRef::Integer(number) => number,
        ValueRef::Text(text) => std::str::from_utf8(text)
            .ok()
            .and_then(|text| text.trim().parse().ok())
            .unwrap_or(-1),
        _ => -1,
    }
}

/// Reads the verses in order. A verse stored as bytes rather than text, or many verses that are
/// not text at all, mean the file is locked.
fn read_rows(conn: &Connection, file: &str, limit: Option<usize>) -> Result<Rows, Error> {
    let query = format!(
        "SELECT Book, Chapter, Verse, Scripture FROM Bible ORDER BY Book, Chapter, Verse{}",
        limit.map_or_else(String::new, |limit| format!(" LIMIT {limit}"))
    );
    let mut statement = conn.prepare(&query).map_err(sql(file))?;
    let mut rows = statement.query([]).map_err(sql(file))?;
    let mut found = Vec::new();
    let mut unreadable = 0;
    while let Some(row) = rows.next().map_err(sql(file))? {
        let get = |index| row.get_ref(index).map_err(sql(file));
        let scripture = match get(3)? {
            ValueRef::Text(bytes) => decode(bytes),
            ValueRef::Null => Some(String::new()),
            ValueRef::Blob(_) => return Err(Error::Locked(file.to_owned())),
            ValueRef::Integer(number) => Some(number.to_string()),
            ValueRef::Real(number) => Some(number.to_string()),
        };
        let Some(scripture) = scripture else {
            unreadable += 1;
            continue;
        };
        found.push(Row {
            book: integer(get(0)?),
            chapter: integer(get(1)?),
            verse: integer(get(2)?),
            scripture,
        });
    }
    // A stray damaged verse is left out; when more than one verse in fifty cannot be read, the
    // text is locked, not damaged.
    if unreadable > 0 && unreadable * 50 > found.len() + unreadable {
        return Err(Error::Locked(file.to_owned()));
    }
    Ok(Rows {
        rows: found,
        unreadable,
    })
}

/// The footnotes of an e-Sword 11 file, by book number, chapter, verse and id, as plain text.
fn read_notes(conn: &Connection) -> HashMap<(i64, u16, u16, String), String> {
    let mut notes = HashMap::new();
    let Ok(mut statement) = conn.prepare("SELECT Book, Chapter, Verse, ID, Note FROM Notes") else {
        return notes;
    };
    let Ok(mut rows) = statement.query([]) else {
        return notes;
    };
    while let Ok(Some(row)) = rows.next() {
        let text = |index| match row.get_ref(index) {
            Ok(ValueRef::Text(bytes)) => decode(bytes),
            _ => None,
        };
        let number = |index| row.get_ref(index).map_or(-1, integer);
        let (Ok(chapter), Ok(verse)) = (u16::try_from(number(1)), u16::try_from(number(2))) else {
            continue;
        };
        if let (Some(id), Some(note)) = (text(3), text(4)) {
            let note = plain(&note);
            if !note.is_empty() {
                notes.insert((number(0), chapter, verse, id.trim().to_owned()), note);
            }
        }
    }
    notes
}

/// Text as `SQLite` gave it, or `None` when it is not text: control characters, or letters and
/// digits with no space between them, as an encrypted verse written out in base 64 would be.
/// Text that is not UTF-8 is read as Windows-1252, which older modules were made with.
fn decode(bytes: &[u8]) -> Option<String> {
    let text = if let Ok(text) = std::str::from_utf8(bytes) {
        text.to_owned()
    } else {
        let high = bytes.iter().filter(|byte| **byte >= 0x80).count();
        if high * 10 > bytes.len() * 3 {
            return None;
        }
        bytes.iter().map(|&byte| windows_1252(byte)).collect()
    };
    let unreadable = text
        .chars()
        .any(|c| (c.is_control() && !matches!(c, '\t' | '\n' | '\r')) || c == '\u{fffd}');
    let coded = text.len() > 40
        && text
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '/' | '='));
    (!unreadable && !coded).then_some(text)
}

/// A byte in the Windows-1252 code page, which RTF's `\'xx` escapes and older modules use.
fn windows_1252(byte: u8) -> char {
    const HIGH: [char; 32] = [
        '€', '\u{81}', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\u{8d}', 'Ž',
        '\u{8f}', '\u{90}', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\u{9d}',
        'ž', 'Ÿ',
    ];
    match byte {
        0x80..=0x9f => HIGH[usize::from(byte - 0x80)],
        _ => char::from(byte),
    }
}

/// What a verse's markup comes down to, before it becomes nodes.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Piece {
    Text {
        text: String,
        added: bool,
        /// The RTF colour, 0 for none. Which colour marks the words of Jesus is decided over the
        /// whole Bible, in [`words_of_jesus_colour`].
        colour: u16,
        /// Marked as the words of Jesus by a tag.
        red: bool,
    },
    /// Strong's numbers for the word before.
    Strong(Vec<String>),
    Paragraph,
    Line,
    Heading(String),
    Note(String),
    /// A footnote kept in the `Notes` table, by its id.
    NoteRef(String),
}

/// Raised or tagged text that is not read as words: Strong's numbers and the like.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Small {
    /// RTF `\super` or `\sub`: Strong's numbers, with or without their letter.
    Raised,
    /// `<num>`: Strong's numbers.
    Number,
    /// `<sup>`: only numbers with their letter count, others are note markers.
    Sup,
    /// `<tvm>`: grammatical codes, left out.
    Dropped,
}

/// RTF character formatting, kept per group.
#[derive(Debug, Clone, Copy)]
struct Style {
    italic: bool,
    colour: u16,
    raised: bool,
    /// The group is a destination that holds no text (font table, colour table, `\*`).
    skip: bool,
    /// Characters after `\uN` that stand in for it in older readers (`\ucN`).
    fallback: usize,
}

struct Parser {
    style: Style,
    groups: Vec<Style>,
    italic: u32,
    red: u32,
    references: u32,
    small: Option<Small>,
    raised_text: String,
    heading: Option<String>,
    note: Option<String>,
    note_id: Option<String>,
    skip_chars: usize,
    high_surrogate: Option<u16>,
    pieces: Vec<Piece>,
    /// Numbers without a letter are Strong's numbers when raised in RTF.
    bare_strong: bool,
    /// The letter for such numbers: `H` in the Old Testament, `G` elsewhere.
    prefix: char,
    /// Keep the words of cross-references, as a footnote's text does.
    keep_references: bool,
}

impl Parser {
    fn new(bare_strong: bool, prefix: char, keep_references: bool) -> Self {
        Self {
            style: Style {
                italic: false,
                colour: 0,
                raised: false,
                skip: false,
                fallback: 1,
            },
            groups: Vec::new(),
            italic: 0,
            red: 0,
            references: 0,
            small: None,
            raised_text: String::new(),
            heading: None,
            note: None,
            note_id: None,
            skip_chars: 0,
            high_surrogate: None,
            pieces: Vec::new(),
            bare_strong,
            prefix,
            keep_references,
        }
    }

    fn run(mut self, markup: &str) -> Vec<Piece> {
        let chars: Vec<char> = markup.chars().collect();
        let mut at = 0;
        while let Some(&c) = chars.get(at) {
            at += 1;
            match c {
                '{' => self.groups.push(self.style),
                '}' => {
                    let before = self.current_small();
                    if let Some(outer) = self.groups.pop() {
                        self.style = outer;
                    }
                    self.skip_chars = 0;
                    self.small_changed(before);
                }
                '\\' => at = self.control(&chars, at),
                '<' => at = self.tag(&chars, at),
                '&' => at = self.entity(&chars, at),
                '\r' | '\n' => self.push_char(' '),
                '¶' => self.push_break(Piece::Paragraph),
                _ => self.push_char(c),
            }
        }
        let before = self.current_small();
        self.small = None;
        self.style.raised = false;
        self.small_changed(before);
        self.end_heading();
        self.end_note();
        self.pieces
    }

    fn current_small(&self) -> Option<Small> {
        self.small.or(self.style.raised.then_some(Small::Raised))
    }

    /// Reads the raised text gathered so far, once it ends.
    fn small_changed(&mut self, before: Option<Small>) {
        let Some(kind) = before.filter(|kind| self.current_small() != Some(*kind)) else {
            return;
        };
        let text = std::mem::take(&mut self.raised_text);
        let allow_bare = match kind {
            Small::Raised => self.bare_strong,
            Small::Number => true,
            Small::Sup => false,
            Small::Dropped => return,
        };
        let numbers: Vec<String> = text
            .split(|c: char| c.is_whitespace() || c == ',' || c == ';')
            .filter_map(|token| strong(token, allow_bare, self.prefix))
            .collect();
        if !numbers.is_empty() {
            self.pieces.push(Piece::Strong(numbers));
        }
    }

    fn set_raised(&mut self, raised: bool) {
        let before = self.current_small();
        self.style.raised = raised;
        self.small_changed(before);
    }

    fn set_small(&mut self, small: Option<Small>) {
        let before = self.current_small();
        self.small = small;
        self.small_changed(before);
    }

    fn push_char(&mut self, c: char) {
        if self.skip_chars > 0 {
            self.skip_chars -= 1;
            return;
        }
        if self.style.skip {
            return;
        }
        if let Some(id) = &mut self.note_id {
            id.push(c);
        } else if self.current_small().is_some() {
            self.raised_text.push(c);
        } else if self.references > 0 && !self.keep_references {
        } else if let Some(heading) = &mut self.heading {
            heading.push(c);
        } else if let Some(note) = &mut self.note {
            note.push(c);
        } else {
            let added = self.style.italic || self.italic > 0;
            let red = self.red > 0;
            let colour = self.style.colour;
            match self.pieces.last_mut() {
                Some(Piece::Text {
                    text,
                    added: was_added,
                    colour: was_colour,
                    red: was_red,
                }) if *was_added == added && *was_colour == colour && *was_red == red => {
                    text.push(c);
                }
                _ => self.pieces.push(Piece::Text {
                    text: c.to_string(),
                    added,
                    colour,
                    red,
                }),
            }
        }
    }

    fn push_break(&mut self, piece: Piece) {
        if self.style.skip || self.current_small().is_some() || self.note_id.is_some() {
            return;
        }
        if self.heading.is_some() || self.note.is_some() || self.keep_references {
            self.push_char(' ');
        } else {
            self.pieces.push(piece);
        }
    }

    fn end_heading(&mut self) {
        if let Some(text) = self.heading.take() {
            let text = collapse(&text);
            if !text.is_empty() {
                self.pieces.push(Piece::Heading(text));
            }
        }
    }

    fn end_note(&mut self) {
        if let Some(text) = self.note.take() {
            let text = collapse(&text);
            if !text.is_empty() {
                self.pieces.push(Piece::Note(text));
            }
        }
    }

    /// An RTF control word or symbol, after its backslash at `at`. Returns where reading goes
    /// on.
    fn control(&mut self, chars: &[char], mut at: usize) -> usize {
        let Some(&next) = chars.get(at) else {
            return at;
        };
        if !next.is_ascii_alphabetic() {
            at += 1;
            match next {
                '\'' => {
                    let hex: String = chars.get(at..at + 2).unwrap_or_default().iter().collect();
                    if let Ok(byte) = u8::from_str_radix(&hex, 16) {
                        at += 2;
                        let c = windows_1252(byte);
                        if c.is_control() {
                            self.skip_chars = self.skip_chars.saturating_sub(1);
                        } else {
                            self.push_char(c);
                        }
                    }
                }
                '\\' | '{' | '}' => self.push_char(next),
                '~' => self.push_char(' '),
                '_' => self.push_char('-'),
                '*' => self.style.skip = true,
                '\r' | '\n' => self.push_break(Piece::Paragraph),
                // `\-` is an optional hyphen; anything else is not text.
                _ => {}
            }
            return at;
        }
        let start = at;
        while chars.get(at).is_some_and(char::is_ascii_alphabetic) {
            at += 1;
        }
        let word: String = chars[start..at].iter().collect();
        let number_start = at;
        if chars.get(at) == Some(&'-') && chars.get(at + 1).is_some_and(char::is_ascii_digit) {
            at += 1;
        }
        while chars.get(at).is_some_and(char::is_ascii_digit) {
            at += 1;
        }
        let parameter: Option<i32> = chars[number_start..at]
            .iter()
            .collect::<String>()
            .parse()
            .ok();
        if chars.get(at) == Some(&' ') {
            at += 1;
        }
        self.control_word(&word, parameter);
        at
    }

    fn control_word(&mut self, word: &str, parameter: Option<i32>) {
        let symbol = match word {
            "i" => {
                self.style.italic = parameter != Some(0);
                return;
            }
            "cf" => {
                self.style.colour = parameter.and_then(|n| u16::try_from(n).ok()).unwrap_or(0);
                return;
            }
            "super" | "sub" => {
                self.set_raised(true);
                return;
            }
            "nosupersub" => {
                self.set_raised(false);
                return;
            }
            "plain" => {
                self.set_raised(false);
                self.style.italic = false;
                self.style.colour = 0;
                return;
            }
            "par" => {
                self.push_break(Piece::Paragraph);
                return;
            }
            "line" => {
                self.push_break(Piece::Line);
                return;
            }
            "u" => {
                if let Some(unit) = parameter.and_then(|n| u16::try_from(n.rem_euclid(65_536)).ok())
                {
                    self.unicode(unit);
                    self.skip_chars = self.style.fallback;
                }
                return;
            }
            "uc" => {
                self.style.fallback = parameter.and_then(|n| usize::try_from(n).ok()).unwrap_or(1);
                return;
            }
            "fonttbl" | "colortbl" | "stylesheet" | "info" | "pict" | "header" | "footer"
            | "object" | "listtable" | "listoverridetable" | "generator" => {
                self.style.skip = true;
                return;
            }
            "tab" | "enspace" | "emspace" | "qmspace" => ' ',
            "emdash" => '—',
            "endash" => '–',
            "lquote" => '‘',
            "rquote" => '’',
            "ldblquote" => '“',
            "rdblquote" => '”',
            "bullet" => '•',
            _ => return,
        };
        self.push_char(symbol);
    }

    /// One UTF-16 unit from `\uN`; a pair of surrogates makes one character.
    fn unicode(&mut self, unit: u16) {
        if (0xd800..0xdc00).contains(&unit) {
            self.high_surrogate = Some(unit);
            return;
        }
        let units: Vec<u16> = self
            .high_surrogate
            .take()
            .into_iter()
            .chain([unit])
            .collect();
        for decoded in char::decode_utf16(units).flatten() {
            self.push_char(decoded);
        }
    }

    /// A tag such as `<i>` or `<num>`, after its `<` at `at`. Something that only looks a bit
    /// like a tag is text.
    fn tag(&mut self, chars: &[char], at: usize) -> usize {
        let close = chars
            .get(at..chars.len().min(at + 200))
            .and_then(|rest| rest.iter().position(|c| *c == '>' || *c == '<'))
            .map(|offset| at + offset)
            .filter(|close| chars[*close] == '>');
        let raw: String = close.map_or_else(String::new, |close| chars[at..close].iter().collect());
        let body = raw.trim_start_matches('/');
        let Some(close) = close.filter(|_| body.starts_with(|c: char| c.is_ascii_alphabetic()))
        else {
            self.push_char('<');
            return at;
        };
        self.handle_tag(&raw);
        close + 1
    }

    fn handle_tag(&mut self, raw: &str) {
        let closing = raw.starts_with('/');
        let name: String = raw
            .trim_start_matches('/')
            .chars()
            .take_while(char::is_ascii_alphanumeric)
            .collect();
        // theWord's tags tell opening from closing by the case of their second letter.
        match name.as_str() {
            "FI" => self.italic += 1,
            "Fi" => self.italic = self.italic.saturating_sub(1),
            "FR" => self.red += 1,
            "Fr" => self.red = self.red.saturating_sub(1),
            "CM" => self.push_break(Piece::Paragraph),
            "CL" => self.push_break(Piece::Line),
            "TS" => self.heading = Some(String::new()),
            "Ts" => self.end_heading(),
            "RF" => self.note = Some(String::new()),
            "Rf" => self.end_note(),
            _ if name.starts_with("WG") || name.starts_with("WH") => {
                if let Some(number) = strong(&name[1..], false, self.prefix) {
                    self.pieces.push(Piece::Strong(vec![number]));
                }
            }
            _ if name.starts_with("WT") => {}
            _ => self.handle_html_tag(&name.to_ascii_lowercase(), closing),
        }
    }

    fn handle_html_tag(&mut self, name: &str, closing: bool) {
        match (name, closing) {
            ("i" | "em", false) => self.italic += 1,
            ("i" | "em", true) => self.italic = self.italic.saturating_sub(1),
            ("red", false) => self.red += 1,
            ("red", true) => self.red = self.red.saturating_sub(1),
            ("num", false) => self.set_small(Some(Small::Number)),
            ("tvm", false) => self.set_small(Some(Small::Dropped)),
            ("sup", false) => self.set_small(Some(Small::Sup)),
            ("num" | "tvm" | "sup", true) => self.set_small(None),
            ("p", false) => self.push_break(Piece::Paragraph),
            ("br", _) => self.push_break(Piece::Line),
            ("h1" | "h2" | "h3" | "h4" | "h5" | "h6", false) => self.heading = Some(String::new()),
            ("h1" | "h2" | "h3" | "h4" | "h5" | "h6", true) => self.end_heading(),
            ("not", false) => self.note_id = Some(String::new()),
            ("not", true) => {
                if let Some(id) = self.note_id.take() {
                    self.pieces.push(Piece::NoteRef(id.trim().to_owned()));
                }
            }
            ("ref", false) => self.references += 1,
            ("ref", true) => self.references = self.references.saturating_sub(1),
            _ => {}
        }
    }

    /// An entity such as `&amp;`, after its `&` at `at`.
    fn entity(&mut self, chars: &[char], at: usize) -> usize {
        let end = chars
            .get(at..chars.len().min(at + 10))
            .and_then(|rest| rest.iter().position(|c| *c == ';'))
            .map(|offset| at + offset);
        let name: String = end.map_or_else(String::new, |end| chars[at..end].iter().collect());
        let decoded = match name.as_str() {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" => Some('\''),
            "nbsp" => Some(' '),
            _ => name.strip_prefix('#').and_then(|number| {
                let code = match number.strip_prefix(['x', 'X']) {
                    Some(hex) => u32::from_str_radix(hex, 16).ok(),
                    None => number.parse().ok(),
                };
                code.and_then(char::from_u32)
            }),
        };
        if let (Some(c), Some(end)) = (decoded, end) {
            self.push_char(c);
            end + 1
        } else {
            self.push_char('&');
            at
        }
    }
}

/// A Strong's number as the module format writes it (`H430`, `G3056`), from a token such as
/// `H0430`, `G3056a` or `430`. A number without its letter takes `prefix` only if
/// `allow_bare`. Grammatical codes such as `(8804)` are not Strong's numbers.
fn strong(token: &str, allow_bare: bool, prefix: char) -> Option<String> {
    let (letter, rest) = match token.chars().next()? {
        c @ ('G' | 'H' | 'g' | 'h') => (Some(c.to_ascii_uppercase()), &token[1..]),
        _ => (None, token),
    };
    let digits = rest.trim_end_matches(|c: char| c.is_ascii_alphabetic());
    if digits.is_empty()
        || digits.len() > 5
        || rest.len() - digits.len() > 1
        || !digits.chars().all(|c| c.is_ascii_digit())
    {
        return None;
    }
    let letter = letter.or(allow_bare.then_some(prefix))?;
    let number: u32 = digits.parse().ok()?;
    (number > 0).then(|| format!("{letter}{number}"))
}

/// Squeezes white space and trims.
fn collapse(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The words of a piece of markup, without the markup: for names in `Details` and for notes.
fn plain(markup: &str) -> String {
    let mut text = String::new();
    for piece in Parser::new(false, 'H', true).run(markup) {
        match piece {
            Piece::Text { text: words, .. } | Piece::Heading(words) | Piece::Note(words) => {
                text.push_str(&words);
                text.push(' ');
            }
            Piece::Paragraph | Piece::Line => text.push(' '),
            Piece::Strong(_) | Piece::NoteRef(_) => {}
        }
    }
    collapse(&text)
}

/// One verse as read, before it becomes nodes.
struct Parsed {
    code: &'static str,
    /// The book's e-Sword number, which the notes are filed under.
    number: i64,
    chapter: u16,
    verse: u16,
    pieces: Vec<Piece>,
}

fn is_break(piece: &Piece) -> bool {
    matches!(piece, Piece::Paragraph | Piece::Line)
}

/// A break at the end of a verse belongs to the next one, as the module format places breaks
/// before the text they start. Some files end every verse with `\par`, one verse a line; there
/// the breaks say nothing and are dropped.
fn place_paragraphs(verses: &mut [Parsed]) {
    let ending = |parsed: &Parsed| {
        parsed
            .pieces
            .iter()
            .rposition(|piece| !matches!(piece, Piece::Note(_) | Piece::NoteRef(_)))
            .filter(|&at| is_break(&parsed.pieces[at]))
    };
    let ends_with_break = verses
        .iter()
        .filter(|parsed| ending(parsed).is_some())
        .count();
    let every_verse = ends_with_break * 2 > verses.len();
    let mut carried: Option<Piece> = None;
    for parsed in verses.iter_mut() {
        if let Some(piece) = carried.take()
            && !parsed.pieces.first().is_some_and(is_break)
        {
            parsed.pieces.insert(0, piece);
        }
        if let Some(at) = ending(parsed) {
            let piece = parsed.pieces.remove(at);
            if !every_verse {
                carried = Some(piece);
            }
        }
    }
}

/// Which RTF colour marks the words of Jesus, if any. A file's colours are its own, so this is
/// found from the text: the colour that covers part of the Gospels but almost nothing of the
/// Letters and the Old Testament.
fn words_of_jesus_colour(verses: &[Parsed]) -> Option<u16> {
    let mut totals = [0usize; 3];
    let mut by_colour: HashMap<u16, [usize; 3]> = HashMap::new();
    for parsed in verses {
        let part = match parsed.code {
            "MAT" | "MRK" | "LUK" | "JHN" => 0,
            "ACT" | "REV" => continue,
            code => match canon::lookup(code).map(|entry| entry.group) {
                Some(BookGroup::NewTestament) => 1,
                Some(BookGroup::OldTestament) => 2,
                _ => continue,
            },
        };
        for piece in &parsed.pieces {
            if let Piece::Text {
                text, colour, red, ..
            } = piece
            {
                let words = text.split_whitespace().count();
                totals[part] += words;
                if *colour != 0 && !red {
                    by_colour.entry(*colour).or_default()[part] += words;
                }
            }
        }
    }
    let [gospels, letters, old] = totals;
    by_colour
        .into_iter()
        .filter(|(_, [in_gospels, in_letters, in_old])| {
            *in_gospels * 50 >= gospels
                && *in_gospels * 5 <= gospels * 4
                && *in_letters * 20 <= letters
                && *in_old * 50 <= old
        })
        .max_by_key(|(colour, [in_gospels, ..])| (*in_gospels, std::cmp::Reverse(*colour)))
        .filter(|_| gospels > 0)
        .map(|(colour, _)| colour)
}

/// Turns a verse's pieces into nodes.
fn to_nodes(
    pieces: Vec<Piece>,
    jesus: Option<u16>,
    note: &dyn Fn(&str) -> Option<String>,
) -> Vec<Node> {
    let mut nodes = Vec::new();
    for piece in pieces {
        match piece {
            Piece::Text {
                text,
                added,
                colour,
                red,
            } => {
                let mut marks = Vec::new();
                if added {
                    marks.push(Mark::Added);
                }
                if red || (colour != 0 && Some(colour) == jesus) {
                    marks.push(Mark::WordsOfJesus);
                }
                nodes.push(Node::Text(Text {
                    text,
                    strong: Vec::new(),
                    marks,
                    reference: None,
                }));
            }
            Piece::Strong(numbers) => attach(&mut nodes, numbers),
            Piece::Paragraph => nodes.push(Node::paragraph()),
            Piece::Line => nodes.push(Node::line(1)),
            Piece::Heading(text) => nodes.push(Node::Heading(Heading {
                heading: HeadingKind::Section,
                text,
            })),
            Piece::Note(text) => nodes.push(Node::Note(Note { note: text })),
            Piece::NoteRef(id) => {
                if let Some(text) = note(&id) {
                    nodes.push(Node::Note(Note { note: text }));
                }
            }
        }
    }
    crate::usfm::tidy(nodes)
}

/// Gives Strong's numbers to the word just before them. A number with no word before it, such
/// as one for a Hebrew word the translation leaves untranslated, is left out.
fn attach(nodes: &mut Vec<Node>, numbers: Vec<String>) {
    let Some(Node::Text(run)) = nodes.last_mut() else {
        return;
    };
    if !run.strong.is_empty() {
        run.strong.extend(numbers);
        return;
    }
    let Some(end) = run
        .text
        .char_indices()
        .rev()
        .find(|(_, c)| c.is_alphanumeric())
        .map(|(at, c)| at + c.len_utf8())
    else {
        return;
    };
    let start = run.text[..end]
        .char_indices()
        .rev()
        .find(|(_, c)| !(c.is_alphanumeric() || matches!(c, '\'' | '’' | '-')))
        .map_or(0, |(at, c)| at + c.len_utf8());
    let marks = run.marks.clone();
    let after = run.text.split_off(end);
    let word = run.text.split_off(start);
    if run.text.is_empty() {
        nodes.pop();
    }
    nodes.push(Node::Text(Text {
        text: word,
        strong: numbers,
        marks: marks.clone(),
        reference: None,
    }));
    if !after.is_empty() {
        nodes.push(Node::Text(Text {
            text: after,
            strong: Vec::new(),
            marks,
            reference: None,
        }));
    }
}

/// Words common in each language and rare in the others.
const LANGUAGE_WORDS: &[(&str, &[&str])] = &[
    (
        "en",
        &[
            "the", "and", "of", "that", "unto", "shall", "is", "not", "they", "for",
        ],
    ),
    (
        "sv",
        &[
            "och", "att", "som", "icke", "inte", "han", "det", "för", "är", "med",
        ],
    ),
    (
        "de",
        &[
            "und", "der", "die", "das", "nicht", "ist", "zu", "sie", "er", "mit",
        ],
    ),
    (
        "nl",
        &[
            "en", "het", "van", "niet", "zijn", "hij", "een", "ik", "dat", "de",
        ],
    ),
    (
        "es",
        &[
            "y", "que", "los", "las", "el", "del", "por", "con", "su", "no",
        ],
    ),
    (
        "fr",
        &[
            "et", "les", "des", "qui", "il", "est", "dans", "pas", "une", "du",
        ],
    ),
    (
        "pt",
        &[
            "e", "que", "os", "não", "do", "da", "ele", "com", "em", "seu",
        ],
    ),
    (
        "it",
        &[
            "e", "che", "il", "di", "non", "per", "una", "del", "con", "è",
        ],
    ),
];

/// The language of a text, when its commonest words make it plain.
fn guess_language<'a>(texts: impl Iterator<Item = &'a str>) -> Option<&'static str> {
    let mut scores = vec![0usize; LANGUAGE_WORDS.len()];
    let mut total = 0usize;
    for text in texts {
        for word in text.split(|c: char| !c.is_alphabetic()) {
            if word.is_empty() {
                continue;
            }
            total += 1;
            let word = word.to_lowercase();
            for (score, (_, words)) in scores.iter_mut().zip(LANGUAGE_WORDS) {
                if words.contains(&word.as_str()) {
                    *score += 1;
                }
            }
        }
    }
    let mut ranked: Vec<(usize, &str)> = scores
        .into_iter()
        .zip(LANGUAGE_WORDS)
        .map(|(score, (language, _))| (score, *language))
        .collect();
    ranked.sort_by_key(|(score, _)| std::cmp::Reverse(*score));
    let (best, language) = *ranked.first()?;
    let second = ranked.get(1).map_or(0, |(score, _)| *score);
    (best > 0 && best * 8 >= total && best * 4 >= second * 5).then_some(language)
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use bible_core::content::plain_text;
    use bible_core::module::Module;
    use rusqlite::params;
    use tempfile::TempDir;

    use super::*;

    fn convert(markup: &str) -> Vec<Node> {
        to_nodes(Parser::new(true, 'H', false).run(markup), None, &|_| None)
    }

    fn word(text: &str, strong: &[&str], marks: &[Mark]) -> Node {
        Node::Text(Text {
            text: text.into(),
            strong: strong.iter().map(|s| (*s).to_owned()).collect(),
            marks: marks.to_vec(),
            reference: None,
        })
    }

    /// The nodes as the importer's tidying leaves them, for comparing.
    fn tidied(nodes: Vec<Node>) -> Vec<Node> {
        crate::usfm::tidy(nodes)
    }

    #[test]
    fn rtf_strong_numbers_go_with_the_word_before() {
        assert_eq!(
            convert(
                r"In the beginning{\cf6\super  H7225} God{\cf6\super  H430} created{\cf6\super  H1254} {\cf6\super H853} the heaven{\cf6\super  H8064} and the earth.{\cf6\super  H776}"
            ),
            tidied(vec![
                word("In the ", &[], &[]),
                word("beginning", &["H7225"], &[]),
                word(" ", &[], &[]),
                word("God", &["H430"], &[]),
                word(" ", &[], &[]),
                word("created", &["H1254"], &[]),
                word(" the ", &[], &[]),
                word("heaven", &["H8064"], &[]),
                word(" and the ", &[], &[]),
                word("earth", &["H776"], &[]),
                word(".", &[], &[]),
            ])
        );
    }

    #[test]
    fn numbers_raised_without_a_letter_take_the_testament_and_grammar_codes_go() {
        let nodes = convert(r"created\cf6\super 01254 (8804)\cf0\nosupersub  the heaven");
        assert_eq!(nodes[0], word("created", &["H1254"], &[]));
        assert_eq!(plain_text(&nodes), "created the heaven");
        // Without Strong's in the file, a raised bare number is a note marker and goes.
        let nodes = to_nodes(
            Parser::new(false, 'H', false).run(r"word{\super 1}"),
            None,
            &|_| None,
        );
        assert_eq!(nodes, [word("word", &[], &[])]);
    }

    #[test]
    fn italics_are_added_words() {
        assert_eq!(
            convert(
                r"And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters. \i which\i0  was"
            ),
            tidied(vec![
                word(
                    "And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters. ",
                    &[],
                    &[]
                ),
                word("which", &[], &[Mark::Added]),
                word(" was", &[], &[]),
            ])
        );
        assert_eq!(
            convert(r"there {\i was} a man"),
            tidied(vec![
                word("there ", &[], &[]),
                word("was", &[], &[Mark::Added]),
                word(" a man", &[], &[]),
            ])
        );
    }

    #[test]
    fn escapes_become_their_letters() {
        assert_eq!(
            plain_text(&convert(
                r"I begynnelsen skapade Gud himmel och jord. H\'e4r \'e4r {\'f6}de, \u229?r och \u-10187?\u-8956?. \{x\} a\\b \emdash  \ldblquote q\rdblquote"
            )),
            "I begynnelsen skapade Gud himmel och jord. Här är öde, år och 𝔄. {x} a\\b — “q”"
        );
    }

    #[test]
    fn destinations_and_unknown_control_words_leave_no_text() {
        assert_eq!(
            plain_text(&convert(
                r"{\rtf1\ansi\deff0{\fonttbl{\f0 Times;}}{\colortbl;\red255\green0\blue0;}\f0\fs24 Jesus wept.{\*\generator Riched20}}"
            )),
            "Jesus wept."
        );
    }

    #[test]
    fn paragraphs_and_lines_are_breaks() {
        assert_eq!(
            convert(r"¶ And it came to pass\par that he \line went"),
            [
                Node::paragraph(),
                word("And it came to pass", &[], &[]),
                Node::paragraph(),
                word("that he", &[], &[]),
                Node::line(1),
                word("went", &[], &[]),
            ]
        );
    }

    #[test]
    fn e_sword_11_tags() {
        let pieces = Parser::new(false, 'G', false).run(
            "<h2>The Word</h2><p>In<num>G1722</num> <tvm>Prep</tvm>the beginning was <i>the</i> Word.<not>N1</not> <red>Verily &amp; truly</red> <ref>Gen 1:1</ref><br />end &lt;3",
        );
        let nodes = to_nodes(pieces, None, &|id| {
            (id == "N1").then(|| "Or, the first.".to_owned())
        });
        assert_eq!(
            nodes,
            [
                Node::Heading(Heading {
                    heading: HeadingKind::Section,
                    text: "The Word".into()
                }),
                Node::paragraph(),
                word("In", &["G1722"], &[]),
                word(" the beginning was ", &[], &[]),
                word("the", &[], &[Mark::Added]),
                word(" Word.", &[], &[]),
                Node::Note(Note {
                    note: "Or, the first.".into()
                }),
                word(" ", &[], &[]),
                word("Verily & truly", &[], &[Mark::WordsOfJesus]),
                Node::line(1),
                word("end <3", &[], &[]),
            ]
        );
    }

    #[test]
    fn the_word_tags_from_converted_files() {
        assert_eq!(
            convert(
                "In<WG1722> the <FI>very<Fi> beginning<WG746><WTN-DSF> <FR>Follow me<Fr><RF>Or, come.<Rf>"
            ),
            [
                word("In", &["G1722"], &[]),
                word(" the ", &[], &[]),
                word("very", &[], &[Mark::Added]),
                word(" ", &[], &[]),
                word("beginning", &["G746"], &[]),
                word(" ", &[], &[]),
                word("Follow me", &[], &[Mark::WordsOfJesus]),
                Node::Note(Note {
                    note: "Or, come.".into()
                }),
            ]
        );
    }

    #[test]
    fn e_sword_numbers_books_in_the_protestant_order_then_the_apocrypha() {
        assert_eq!(book_code(1), Some("GEN"));
        assert_eq!(book_code(19), Some("PSA"));
        assert_eq!(book_code(39), Some("MAL"));
        assert_eq!(book_code(40), Some("MAT"));
        assert_eq!(book_code(66), Some("REV"));
        assert_eq!(book_code(67), Some("TOB"));
        assert_eq!(book_code(70), Some("SIR"));
        assert_eq!(book_code(78), Some("MAN"));
        assert_eq!(book_code(79), None);
        assert_eq!(book_code(0), None);
        assert_eq!(book_code(-3), None);
        for code in APOCRYPHA {
            assert!(canon::lookup(code).is_some());
            assert_ne!(english_name(code), *code);
        }
    }

    #[test]
    fn strong_numbers_are_written_the_usual_way() {
        assert_eq!(strong("H0430", false, 'G'), Some("H430".into()));
        assert_eq!(strong("g3056a", false, 'H'), Some("G3056".into()));
        assert_eq!(strong("430", true, 'H'), Some("H430".into()));
        assert_eq!(strong("430", false, 'H'), None);
        assert_eq!(strong("(8804)", true, 'H'), None);
        assert_eq!(strong("H", true, 'H'), None);
        assert_eq!(strong("G0", true, 'H'), None);
    }

    #[test]
    fn the_language_is_guessed_from_common_words() {
        let english = [
            "In the beginning God created the heaven and the earth. And the earth was without form, and void; and darkness was upon the face of the deep.",
        ];
        let swedish = [
            "I begynnelsen skapade Gud himmel och jord. Och jorden var öde och tom, och mörker var över djupet, och Guds Ande svävade över vattnet.",
        ];
        assert_eq!(guess_language(english.into_iter()), Some("en"));
        assert_eq!(guess_language(swedish.into_iter()), Some("sv"));
        assert_eq!(guess_language(["Ἐν ἀρχῇ ἦν ὁ λόγος"].into_iter()), None);
    }

    /// Writes an e-Sword file with the older `Details` columns and the given verses.
    fn bblx(
        dir: &TempDir,
        name: &str,
        strong: bool,
        verses: &[(i64, i64, i64, &str)],
    ) -> std::path::PathBuf {
        let path = dir.path().join(name);
        let conn = Connection::open(&path).unwrap();
        conn.execute_batch(
            "CREATE TABLE Details (Description NVARCHAR(255), Abbreviation NVARCHAR(50), Comments TEXT,
                 Version TEXT, Font TEXT, RightToLeft BOOL, OT BOOL, NT BOOL, Apocrypha BOOL, Strong BOOL);
             CREATE TABLE Bible (Book INT, Chapter INT, Verse INT, Scripture TEXT);",
        )
        .unwrap();
        conn.execute(
            "INSERT INTO Details VALUES ('King James Version with Strong''s Numbers', 'KJV+', ?1, '1.0', 'Times', 0, 1, 1, 0, ?2)",
            params![r"{\rtf1 Public domain.}", strong],
        )
        .unwrap();
        for (book, chapter, verse, text) in verses {
            conn.execute(
                "INSERT INTO Bible VALUES (?1, ?2, ?3, ?4)",
                params![book, chapter, verse, text],
            )
            .unwrap();
        }
        path
    }

    fn verse(module: &Module, book: &str, chapter: u16, number: u16) -> Vec<Node> {
        module
            .chapter(book, chapter)
            .unwrap()
            .verses
            .into_iter()
            .find(|verse| verse.number == number)
            .unwrap()
            .nodes
    }

    #[test]
    fn reads_the_details_and_builds_a_module() {
        let dir = TempDir::new().unwrap();
        let path = bblx(
            &dir,
            "kjv+.bblx",
            true,
            &[
                (
                    1,
                    1,
                    1,
                    r"In the beginning{\cf6\super  H7225} God{\cf6\super  H430} created the heaven and the earth.",
                ),
                (
                    1,
                    1,
                    2,
                    r"And the earth was without form, and void; and darkness \i was\i0  upon the face of the deep.\par",
                ),
                (
                    1,
                    1,
                    3,
                    r"And God said, Let there be light: and there was light.",
                ),
                (1, 0, 0, r"An introduction to the book."),
                (
                    40,
                    4,
                    19,
                    r"And he saith unto them, \cf15 Follow me, and I will make you fishers of men.\cf0",
                ),
                (
                    40,
                    4,
                    20,
                    r"And they straightway left their nets, and followed him.",
                ),
                (
                    45,
                    1,
                    1,
                    r"Paul, a servant of Jesus Christ, called to be an apostle.",
                ),
                (67, 1, 1, r"The book of the words of Tobit."),
                (85, 1, 1, r"A book this importer does not know."),
            ],
        );
        let details = read_details(&path).unwrap();
        assert_eq!(details.name, "King James Version with Strong's Numbers");
        assert_eq!(details.abbreviation, "KJV+");
        assert_eq!(details.language.as_deref(), Some("en"));
        assert!(details.strong);
        let info = details.info();
        assert_eq!(info.id, "kjvplus");
        assert_eq!(info.source.as_deref(), Some("e-Sword module kjv+.bblx"));

        let out = dir.path().join("out").join("kjvplus.sqlite");
        let summary = import(&path, &out, &info, &Names::new()).unwrap();
        assert_eq!((summary.books, summary.verses), (4, 7));
        assert_eq!(
            summary.skipped,
            ["e-Sword book 85", "1 introductions (chapter or verse 0)"]
        );

        let module = Module::open(&out).unwrap();
        let books = module.books().unwrap();
        let names: Vec<&str> = books.iter().map(|book| book.name.as_str()).collect();
        assert_eq!(names, ["Genesis", "Matthew", "Romans", "Tobit"]);
        assert_eq!(
            verse(&module, "GEN", 1, 1)[1],
            word("beginning", &["H7225"], &[])
        );
        assert!(verse(&module, "GEN", 1, 2).contains(&word("was", &[], &[Mark::Added])));
        // The paragraph that ends verse 2 starts verse 3.
        assert_eq!(verse(&module, "GEN", 1, 3)[0], Node::paragraph());
        assert_eq!(
            verse(&module, "MAT", 4, 19)[1],
            word(
                "Follow me, and I will make you fishers of men.",
                &[],
                &[Mark::WordsOfJesus]
            )
        );
    }

    #[test]
    fn a_colour_on_every_word_is_not_the_words_of_jesus() {
        let dir = TempDir::new().unwrap();
        let path = bblx(
            &dir,
            "coloured.bblx",
            false,
            &[
                (40, 4, 19, r"\cf1 And he saith unto them, Follow me.\cf0"),
                (45, 1, 1, r"\cf1 Paul, a servant of Jesus Christ.\cf0"),
            ],
        );
        let out = dir.path().join("coloured.sqlite");
        import(
            &path,
            &out,
            &read_details(&path).unwrap().info(),
            &Names::new(),
        )
        .unwrap();
        let module = Module::open(&out).unwrap();
        assert_eq!(
            verse(&module, "MAT", 4, 19),
            [word("And he saith unto them, Follow me.", &[], &[])]
        );
    }

    #[test]
    fn verses_that_all_end_with_a_paragraph_mark_keep_no_breaks() {
        let dir = TempDir::new().unwrap();
        let path = bblx(
            &dir,
            "lines.bbli",
            false,
            &[
                (43, 11, 35, r"Jesus wept.\par"),
                (
                    43,
                    11,
                    36,
                    r"Then said the Jews, Behold how he loved him!\par",
                ),
            ],
        );
        let out = dir.path().join("lines.sqlite");
        import(
            &path,
            &out,
            &read_details(&path).unwrap().info(),
            &Names::new(),
        )
        .unwrap();
        let module = Module::open(&out).unwrap();
        assert_eq!(
            verse(&module, "JHN", 11, 36),
            [word(
                "Then said the Jews, Behold how he loved him!",
                &[],
                &[]
            )]
        );
    }

    #[test]
    fn e_sword_11_details_and_notes_are_read() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("web.bbli");
        let conn = Connection::open(&path).unwrap();
        conn.execute_batch(
            "CREATE TABLE Details (Title NVARCHAR (100), Abbreviation NVARCHAR (50), Information TEXT, Version INT,
                 OldTestament BOOL, NewTestament BOOL, Apocrypha BOOL, Strongs BOOL, RightToLeft BOOL);
             CREATE TABLE Bible (Book INT, Chapter INT, Verse INT, Scripture TEXT);
             CREATE TABLE Notes (Book INT, Chapter INT, Verse INT, ID TEXT, Note TEXT);
             INSERT INTO Details VALUES ('World English Bible', 'WEB', '<p></p>', 4, 0, 1, 0, 1, 0);
             INSERT INTO Bible VALUES (43, 1, 1, '<p>In<num>G1722</num> the beginning was the Word, and the Word was with God.<not>N1</not>');
             INSERT INTO Notes VALUES (43, 1, 1, 'N1', 'Or, <i>the Word</i> was God.');",
        )
        .unwrap();
        drop(conn);
        let details = read_details(&path).unwrap();
        assert_eq!(
            (details.name.as_str(), details.abbreviation.as_str()),
            ("World English Bible", "WEB")
        );
        assert!(details.strong);
        let out = dir.path().join("web.sqlite");
        import(&path, &out, &details.info(), &Names::new()).unwrap();
        let module = Module::open(&out).unwrap();
        let nodes = verse(&module, "JHN", 1, 1);
        assert_eq!(nodes[1], word("In", &["G1722"], &[]));
        assert_eq!(
            nodes.last(),
            Some(&Node::Note(Note {
                note: "Or, the Word was God.".into()
            }))
        );
    }

    #[test]
    fn a_locked_file_is_refused_with_a_plain_message() {
        let dir = TempDir::new().unwrap();

        // Encrypted as a whole: not an SQLite file at all.
        let whole = dir.path().join("locked.bblx");
        std::fs::write(
            &whole,
            (0..4096u32)
                .map(|n| (n * 7919 % 251) as u8)
                .collect::<Vec<u8>>(),
        )
        .unwrap();
        let error = read_details(&whole).unwrap_err();
        assert!(matches!(&error, Error::Locked(file) if file == "locked.bblx"));
        assert_eq!(
            error.to_string(),
            "locked.bblx is locked (encrypted or compressed), so its text cannot be read"
        );

        // Each verse compressed into bytes.
        let blobs = bblx(&dir, "blobs.bblx", true, &[]);
        let conn = Connection::open(&blobs).unwrap();
        conn.execute(
            "INSERT INTO Bible VALUES (1, 1, 1, ?1)",
            params![miniz_oxide::deflate::compress_to_vec_zlib(
                b"In the beginning",
                6
            )],
        )
        .unwrap();
        drop(conn);
        let out = dir.path().join("blobs.sqlite");
        let info = ModuleInfo {
            id: "x".into(),
            name: "x".into(),
            abbreviation: "x".into(),
            language: "en".into(),
            license: "x".into(),
            source: None,
        };
        assert!(matches!(
            import(&blobs, &out, &info, &Names::new()),
            Err(Error::Locked(_))
        ));

        // Encrypted text written out as letters and digits, or with control characters.
        let coded = bblx(
            &dir,
            "coded.bblx",
            false,
            &[
                (
                    1,
                    1,
                    1,
                    "SW4gdGhlIGJlZ2lubmluZyBHb2QgY3JlYXRlZCB0aGUgaGVhdmVu",
                ),
                (1, 1, 2, "\u{1}\u{7f}\u{3}x\u{2}"),
            ],
        );
        assert!(matches!(
            import(&coded, &out, &info, &Names::new()),
            Err(Error::Locked(_))
        ));
    }

    #[test]
    fn a_file_without_verses_is_not_a_bible() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("commentary.cmtx");
        Connection::open(&path)
            .unwrap()
            .execute_batch("CREATE TABLE Details (Title TEXT); CREATE TABLE Commentary (Book INT);")
            .unwrap();
        let error = read_details(&path).unwrap_err();
        assert_eq!(error.to_string(), "commentary.cmtx is not an e-Sword Bible");
    }

    #[test]
    fn text_in_windows_1252_is_read() {
        assert_eq!(
            decode(b"Herren \xe4r min herde \x96 jag"),
            Some("Herren är min herde – jag".into())
        );
        assert_eq!(decode(b"\x01\x02\x03"), None);
    }
}

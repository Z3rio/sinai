//! Reads modules in `CrossWire`'s SWORD format, as published at
//! <https://www.crosswire.org/sword/modules/>: Bibles (the `zText` driver) here, commentaries
//! (`zCom` and `zCom4`) in [`crate::commentary`].
//!
//! Such a module keeps each testament in three files: `*.bzz` holds zlib-compressed blocks of
//! text, `*.bzs` says where each block is, and `*.bzv` has one slot per place in the
//! versification (an introduction to the testament, then for each book an introduction slot and
//! for each chapter a heading slot followed by its verses) pointing into a block. A slot's
//! record is 10 bytes (block, offset, a 2-byte size), or 12 in `zCom4` (a 4-byte size). Slots
//! that share a text, as a commentary's entry on several verses does, have equal records.

use std::path::Path;

use crate::Error;

/// Where a slot's text is: its block, where it starts in the block, and how long it is. Slots
/// linked to one text have the same location.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Location {
    /// The block the text is in.
    pub(crate) block: usize,
    /// Where the text starts in the unpacked block.
    pub(crate) offset: usize,
    /// The length of the text in bytes. An empty slot has none.
    pub(crate) size: usize,
}

/// One testament of a module: the location of every slot, and the blocks, unpacked when first
/// needed.
pub(crate) struct Testament {
    name: String,
    blocks_index: Vec<u8>,
    compressed: Vec<u8>,
    blocks: Vec<Option<Vec<u8>>>,
    /// Every slot of the testament, in order.
    pub(crate) slots: Vec<Location>,
}

impl Testament {
    /// Reads the files of `testament` (`ot` or `nt`) in `dir`, with index records of `record`
    /// bytes: 10, or 12 for `zCom4`.
    pub(crate) fn open(dir: &Path, testament: &str, record: usize) -> Result<Self, Error> {
        let read = |extension: &str| {
            let path = dir.join(format!("{testament}.{extension}"));
            std::fs::read(&path).map_err(|source| Error::Read { path, source })
        };
        let blocks_index = read("bzs")?;
        let slots = read_index(&read("bzv")?, record)
            .ok_or_else(|| Error::Damaged(format!("{testament}: verse index")))?;
        Ok(Self {
            name: testament.to_owned(),
            blocks: vec![None; blocks_index.len() / 12],
            blocks_index,
            compressed: read("bzz")?,
            slots,
        })
    }

    /// The text at a location, unpacking its block if this is the first text read from it.
    pub(crate) fn text(&mut self, at: Location) -> Result<String, Error> {
        if at.size == 0 {
            return Ok(String::new());
        }
        let damaged = |what: &str| Error::Damaged(format!("{}: {what}", self.name));
        let block = match self.blocks.get_mut(at.block) {
            Some(Some(block)) => block,
            Some(slot) => {
                let start = u32_at(&self.blocks_index, at.block * 12)
                    .ok_or_else(|| damaged("block index"))?;
                let length = u32_at(&self.blocks_index, at.block * 12 + 4)
                    .ok_or_else(|| damaged("block index"))?;
                let packed = self
                    .compressed
                    .get(start..start + length)
                    .ok_or_else(|| damaged("a block runs past the end"))?;
                let unpacked = miniz_oxide::inflate::decompress_to_vec_zlib(packed)
                    .map_err(|_| damaged("a block does not decompress"))?;
                slot.insert(unpacked)
            }
            None => return Err(damaged("a verse points to a missing block")),
        };
        let bytes = block
            .get(at.offset..at.offset + at.size)
            .ok_or_else(|| damaged("a verse runs past its block"))?;
        Ok(String::from_utf8_lossy(bytes).into_owned())
    }
}

fn u32_at(bytes: &[u8], at: usize) -> Option<usize> {
    let word: [u8; 4] = bytes.get(at..at + 4)?.try_into().ok()?;
    usize::try_from(u32::from_le_bytes(word)).ok()
}

/// The slots of an index file with records of `record` bytes: a 4-byte block number, a 4-byte
/// offset, and a size in the rest (2 bytes, or 4 in `zCom4`). Nothing if the file does not
/// divide into records.
pub(crate) fn read_index(index: &[u8], record: usize) -> Option<Vec<Location>> {
    if !matches!(record, 10 | 12) || !index.len().is_multiple_of(record) {
        return None;
    }
    index
        .chunks_exact(record)
        .map(|entry| {
            let size = match entry.get(8..)? {
                &[low, high] => usize::from(u16::from_le_bytes([low, high])),
                _ => u32_at(entry, 8)?,
            };
            Some(Location {
                block: u32_at(entry, 0)?,
                offset: u32_at(entry, 4)?,
                size,
            })
        })
        .collect()
}

/// Every slot of one testament of a `zText` module, in order, as text. An empty slot is an
/// empty string.
pub fn read_testament(dir: &Path, testament: &str) -> Result<Vec<String>, Error> {
    let mut read = Testament::open(dir, testament, 10)?;
    let slots = read.slots.clone();
    slots.into_iter().map(|at| read.text(at)).collect()
}

/// OSIS book names, as SWORD modules use them, and their USFM codes.
pub(crate) const BOOKS: &[(&str, &str)] = &[
    ("Gen", "GEN"),
    ("Exod", "EXO"),
    ("Lev", "LEV"),
    ("Num", "NUM"),
    ("Deut", "DEU"),
    ("Josh", "JOS"),
    ("Judg", "JDG"),
    ("Ruth", "RUT"),
    ("1Sam", "1SA"),
    ("2Sam", "2SA"),
    ("1Kgs", "1KI"),
    ("2Kgs", "2KI"),
    ("1Chr", "1CH"),
    ("2Chr", "2CH"),
    ("Ezra", "EZR"),
    ("Neh", "NEH"),
    ("Esth", "EST"),
    ("Job", "JOB"),
    ("Ps", "PSA"),
    ("Prov", "PRO"),
    ("Eccl", "ECC"),
    ("Song", "SNG"),
    ("Isa", "ISA"),
    ("Jer", "JER"),
    ("Lam", "LAM"),
    ("Ezek", "EZK"),
    ("Dan", "DAN"),
    ("Hos", "HOS"),
    ("Joel", "JOL"),
    ("Amos", "AMO"),
    ("Obad", "OBA"),
    ("Jonah", "JON"),
    ("Mic", "MIC"),
    ("Nah", "NAM"),
    ("Hab", "HAB"),
    ("Zeph", "ZEP"),
    ("Hag", "HAG"),
    ("Zech", "ZEC"),
    ("Mal", "MAL"),
    ("Tob", "TOB"),
    ("Jdt", "JDT"),
    ("EsthGr", "ESG"),
    ("AddEsth", "ESG"),
    ("Wis", "WIS"),
    ("Sir", "SIR"),
    ("Bar", "BAR"),
    ("EpJer", "LJE"),
    ("PrAzar", "S3Y"),
    ("Sus", "SUS"),
    ("Bel", "BEL"),
    ("1Macc", "1MA"),
    ("2Macc", "2MA"),
    ("3Macc", "3MA"),
    ("4Macc", "4MA"),
    ("1Esd", "1ES"),
    ("2Esd", "2ES"),
    ("PrMan", "MAN"),
    ("AddPs", "PS2"),
    ("Matt", "MAT"),
    ("Mark", "MRK"),
    ("Luke", "LUK"),
    ("John", "JHN"),
    ("Acts", "ACT"),
    ("Rom", "ROM"),
    ("1Cor", "1CO"),
    ("2Cor", "2CO"),
    ("Gal", "GAL"),
    ("Eph", "EPH"),
    ("Phil", "PHP"),
    ("Col", "COL"),
    ("1Thess", "1TH"),
    ("2Thess", "2TH"),
    ("1Tim", "1TI"),
    ("2Tim", "2TI"),
    ("Titus", "TIT"),
    ("Phlm", "PHM"),
    ("Heb", "HEB"),
    ("Jas", "JAS"),
    ("1Pet", "1PE"),
    ("2Pet", "2PE"),
    ("1John", "1JN"),
    ("2John", "2JN"),
    ("3John", "3JN"),
    ("Jude", "JUD"),
    ("Rev", "REV"),
];

/// How a module is stored, from its `.conf` file's `ModDrv`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Driver {
    /// A compressed Bible.
    ZText,
    /// A compressed commentary with 10-byte index records.
    ZCom,
    /// A compressed commentary with 12-byte index records, for entries over 64 KB.
    ZCom4,
}

/// What the module's `.conf` file says about it, as far as importing needs.
pub(crate) struct Conf {
    /// The folder of the module's data files.
    pub(crate) data: std::path::PathBuf,
    /// How the module is stored.
    pub(crate) driver: Driver,
}

/// The text of the module's `.conf` file, and the file's name.
fn conf_text(root: &Path) -> Result<(String, String), Error> {
    let folder = root.join("mods.d");
    let entries = std::fs::read_dir(&folder).map_err(|source| Error::Read {
        path: folder.clone(),
        source,
    })?;
    let conf = entries
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .find(|path| {
            path.extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("conf"))
        })
        .ok_or_else(|| Error::Damaged(format!("no .conf file in {}", folder.display())))?;
    let text = std::fs::read(&conf).map_err(|source| Error::Read {
        path: conf.clone(),
        source,
    })?;
    let name = conf
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    Ok((name, String::from_utf8_lossy(&text).into_owned()))
}

/// The value of `key` in a `.conf` file's text.
fn conf_value<'a>(text: &'a str, key: &str) -> Option<&'a str> {
    text.lines()
        .find_map(|line| line.strip_prefix(key)?.strip_prefix('='))
        .map(str::trim)
}

/// Reads the `.conf` file in `root/mods.d`. Only OSIS markup, compressed with zip, can be read.
pub(crate) fn read_conf(root: &Path) -> Result<Conf, Error> {
    let (name, text) = conf_text(root)?;
    let value = |key: &str| conf_value(&text, key);
    // A locked module's text is enciphered; with or without the key, it cannot be read here.
    if value("CipherKey").is_some() {
        return Err(Error::Locked(name));
    }
    let driver = match value("ModDrv") {
        Some(found) if found.eq_ignore_ascii_case("zText") => Driver::ZText,
        Some(found) if found.eq_ignore_ascii_case("zCom") => Driver::ZCom,
        Some(found) if found.eq_ignore_ascii_case("zCom4") => Driver::ZCom4,
        found => {
            return Err(Error::Unsupported(format!(
                "ModDrv={}; only zText, zCom and zCom4 can be read so far",
                found.unwrap_or("(none)")
            )));
        }
    };
    match value("SourceType") {
        Some(found) if found.eq_ignore_ascii_case("OSIS") => {}
        found => {
            return Err(Error::Unsupported(format!(
                "SourceType={}; only OSIS can be read so far",
                found.unwrap_or("(none)")
            )));
        }
    }
    if value("CompressType").is_some_and(|found| !found.eq_ignore_ascii_case("ZIP")) {
        return Err(Error::Unsupported(
            "only zip-compressed modules can be read so far".into(),
        ));
    }
    let data = value("DataPath").ok_or_else(|| Error::Damaged("no DataPath".into()))?;
    Ok(Conf {
        data: root.join(data.trim_start_matches("./")),
        driver,
    })
}

/// What a SWORD module's `.conf` file says about the Bible.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Details {
    /// The module's name, such as `Swe1917`: the `[Name]` that opens the file.
    pub module: String,
    /// `Description`, else the module's name.
    pub name: String,
    /// `Abbreviation`, else the module's name.
    pub abbreviation: String,
    /// `Lang`, which SWORD takes to be English when it is missing.
    pub language: String,
    /// `DistributionLicense`, else "Unknown".
    pub license: String,
}

impl Details {
    /// The module's description, from what the `.conf` file says.
    pub fn info(&self) -> bible_core::module::ModuleInfo {
        bible_core::module::ModuleInfo {
            id: crate::identifier(&self.abbreviation),
            name: self.name.clone(),
            abbreviation: self.abbreviation.clone(),
            language: self.language.clone(),
            license: self.license.clone(),
            source: Some(format!("SWORD module {}", self.module)),
        }
    }
}

/// Reads what the `.conf` file of the module unpacked at `root` says about it.
pub fn read_details(root: &Path) -> Result<Details, Error> {
    let (file, text) = conf_text(root)?;
    let module = text
        .lines()
        .find_map(|line| line.trim().strip_prefix('[')?.strip_suffix(']'))
        .map_or_else(
            || file.trim_end_matches(".conf").to_owned(),
            |name| name.trim().to_owned(),
        );
    let stated = |key: &str| {
        conf_value(&text, key)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
    };
    Ok(Details {
        name: stated("Description").unwrap_or_else(|| module.clone()),
        abbreviation: stated("Abbreviation").unwrap_or_else(|| module.clone()),
        language: stated("Lang").unwrap_or_else(|| "en".to_owned()),
        license: stated("DistributionLicense").unwrap_or_else(|| "Unknown".to_owned()),
        module,
    })
}

/// Reads a SWORD Bible module, unpacked at `root` (the folder with `mods.d` and `modules`), as
/// USFM books ready for the USFM importer.
///
/// Verse numbers are counted from the module's own book and chapter marks, so no versification
/// table is needed: each chapter's heading slot is followed by its verses. Headings,
/// paragraphs, Psalm titles and footnotes are kept; cross-references are not, as the USFM
/// importer leaves them out too.
pub fn read_books(root: &Path) -> Result<Vec<String>, Error> {
    let conf = read_conf(root)?;
    if conf.driver != Driver::ZText {
        return Err(Error::Unsupported(
            "this is a commentary, not a Bible: build it with --sword-commentary".into(),
        ));
    }
    let mut books = Vec::new();
    for testament in ["ot", "nt"] {
        if !conf.data.join(format!("{testament}.bzv")).exists() {
            continue;
        }
        let slots = read_testament(&conf.data, testament)?;
        books.extend(convert_testament(&slots));
    }
    Ok(books)
}

/// One book being put together as USFM.
struct Book {
    lines: Vec<String>,
    verses: usize,
    chapter: Option<(u16, usize)>,
    /// Headings and paragraph marks met before the next verse.
    pending: Vec<Piece>,
    psalms: bool,
    /// A paragraph is open, so a verse can go straight into it.
    open: bool,
}

impl Book {
    fn finish(mut self) -> Option<String> {
        if self.verses == 0 {
            return None;
        }
        printed_notes(&mut self.lines);
        Some(self.lines.join("\n") + "\n")
    }
}

/// Turns footnotes kept the printed way into USFM footnotes. Some modules (Swe1917 among them)
/// mark a note with `[1]` after a word and print the notes after the chapter's last verse:
/// `[1] Hebr. adám [2] Hebr. adamá`.
fn printed_notes(lines: &mut Vec<String>) {
    let chapters: Vec<usize> = lines
        .iter()
        .enumerate()
        .filter(|(_, line)| line.starts_with("\\c "))
        .map(|(at, _)| at)
        .collect();
    // From the last chapter back, so that what a chapter loses moves no chapter still to come.
    for (k, &start) in chapters.iter().enumerate().rev() {
        let end = chapters.get(k + 1).copied().unwrap_or(lines.len());
        let chapter = lines[start][3..].trim().parse().unwrap_or(0);
        chapter_notes(lines, start + 1..end, chapter);
    }
}

fn chapter_notes(lines: &mut Vec<String>, range: std::ops::Range<usize>, chapter: u16) {
    let is_text = |line: &str| line != "\\p" && !line.starts_with('\\');
    let is_heading = |line: &str| line.starts_with("\\s1 ") || line.starts_with("\\d ");

    // The printed notes, if the chapter has them: in its last verse.
    let mut block = range
        .clone()
        .rev()
        .find(|&at| lines[at].starts_with("\\v "))
        .and_then(|last_verse| {
            (last_verse..range.end).find_map(|at| {
                let line = &lines[at];
                (at == last_verse || is_text(line))
                    .then(|| notes_start(line))
                    .flatten()
                    .map(|start| (at, start))
            })
        });
    let mut notes = block.map_or_else(Default::default, |(at, start)| {
        split_notes(&lines[at][start..])
    });
    // They count only if a marker in the chapter points to them: after a word, alone in a
    // verse, or in a heading. A verse that merely starts with "[3]" is no block of notes.
    let points = |line: &str, limit: usize| {
        line[..limit].match_indices('[').any(|(i, _)| {
            marker_at(line, i).is_some_and(|(number, end)| {
                notes.contains_key(&number)
                    && (is_heading(line)
                        || !line[..i].ends_with(' ')
                        || line[end..limit].trim().is_empty())
            })
        })
    };
    let pointed_to = range.clone().any(|at| {
        let limit = match block {
            Some((block_at, start)) if block_at == at => start,
            _ => lines[at].len(),
        };
        points(&lines[at], limit)
    });
    if pointed_to {
        if let Some((at, start)) = block {
            lines[at].truncate(start);
            let kept = lines[at].trim_end().len();
            lines[at].truncate(kept);
        }
    } else {
        notes.clear();
        block = None;
    }

    let footnote = |verse: u16, text: &str| format!("\\f + \\fr {chapter}:{verse} \\ft {text}\\f*");
    let mut verse = 0u16;
    let mut first_verse = None;
    let mut heading_notes = Vec::new();
    for at in range.clone() {
        let line = &lines[at];
        if let Some(rest) = line.strip_prefix("\\v ") {
            verse = rest
                .split(' ')
                .next()
                .and_then(|n| n.parse().ok())
                .unwrap_or(verse);
            first_verse.get_or_insert(at);
        }
        if is_heading(line) {
            // A heading cannot hold a footnote: its notes go with the chapter's first verse.
            let mut unmarked = replace_markers(line, |n| {
                if let Some(text) = notes.get(&n)
                    && !heading_notes.contains(text)
                {
                    heading_notes.push(text.clone());
                }
                None
            });
            unmarked.truncate(unmarked.trim_end().len());
            lines[at] = unmarked;
        } else if line.starts_with("\\v ") || is_text(line) {
            // A marker left out (one without a note) leaves a double space behind.
            let mut replaced = tidy(&replace_markers(line, |n| {
                notes.get(&n).map(|text| footnote(verse, text))
            }));
            replaced.truncate(replaced.trim_end().len());
            lines[at] = replaced;
        }
    }
    if let Some(at) = first_verse {
        let number = lines[at][3..]
            .split(' ')
            .next()
            .and_then(|n| n.parse().ok())
            .unwrap_or(1);
        for text in &heading_notes {
            let note = footnote(number, text);
            lines[at].push_str(&note);
        }
    }
    // A paragraph that held only the notes goes, with its paragraph mark.
    if let Some((at, _)) = block
        && lines[at].is_empty()
    {
        lines.remove(at);
        if at > 0 && lines[at - 1] == "\\p" {
            lines.remove(at - 1);
        }
    }
}

/// A note marker such as `[12]` at byte `at`: its number and where it ends.
fn marker_at(text: &str, at: usize) -> Option<(u32, usize)> {
    let rest = text.get(at..)?.strip_prefix('[')?;
    let digits = rest.len() - rest.trim_start_matches(|c: char| c.is_ascii_digit()).len();
    if digits == 0 || digits > 3 || !rest[digits..].starts_with(']') {
        return None;
    }
    Some((rest[..digits].parse().ok()?, at + digits + 2))
}

/// Where the printed notes start in a line: the first marker that stands on its own (after a
/// space or at the start, with a space after it) rather than after a word.
fn notes_start(line: &str) -> Option<usize> {
    let text_from = line.strip_prefix("\\v ").map_or(0, |rest| {
        rest.find(' ').map_or(line.len(), |space| space + 4)
    });
    line.match_indices('[').map(|(at, _)| at).find(|&at| {
        at >= text_from
            && (at == text_from || line[..at].ends_with(' '))
            && marker_at(line, at).is_some_and(|(_, end)| line[end..].starts_with(' '))
    })
}

/// The printed notes, `[1] text [2] text`, by number.
fn split_notes(block: &str) -> std::collections::BTreeMap<u32, String> {
    let mut notes = std::collections::BTreeMap::new();
    let mut current: Option<(u32, usize)> = None;
    let mut at = 0;
    while at < block.len() {
        if let Some((number, end)) = marker_at(block, at).filter(|&(_, end)| {
            at == 0 || block[..at].ends_with(' ') && block[end..].starts_with(' ')
        }) {
            if let Some((previous, from)) = current {
                notes.insert(previous, block[from..at].trim().to_owned());
            }
            current = Some((number, end));
            at = end;
        } else {
            at += block[at..].chars().next().map_or(1, char::len_utf8);
        }
    }
    if let Some((previous, from)) = current {
        notes.insert(previous, block[from..].trim().to_owned());
    }
    notes
}

/// The line with each note marker replaced by what `note` gives for its number. A marker
/// without a note is left out.
fn replace_markers(line: &str, mut note: impl FnMut(u32) -> Option<String>) -> String {
    let mut out = String::with_capacity(line.len());
    let mut at = 0;
    while at < line.len() {
        if let Some((number, end)) = marker_at(line, at) {
            if let Some(text) = note(number) {
                out.push_str(&text);
            }
            at = end;
        } else {
            let character = line[at..].chars().next().unwrap_or(' ');
            out.push(character);
            at += character.len_utf8();
        }
    }
    out
}

fn convert_testament(slots: &[String]) -> Vec<String> {
    let mut books = Vec::new();
    let mut book: Option<Book> = None;
    for (index, slot) in slots.iter().enumerate() {
        if let Some(osis) = start_id(slot, "div").filter(|_| slot.contains("type=\"book\"")) {
            if let Some(done) = book.take().and_then(Book::finish) {
                books.push(done);
            }
            book = BOOKS
                .iter()
                .find(|(name, _)| *name == osis)
                .map(|(_, code)| {
                    let name = milestone(slot, "x-usfm-h").unwrap_or_else(|| (*code).to_owned());
                    Book {
                        lines: vec![
                            format!("\\id {code}"),
                            format!("\\h {name}"),
                            format!("\\mt1 {name}"),
                        ],
                        verses: 0,
                        chapter: None,
                        pending: Vec::new(),
                        psalms: *code == "PSA",
                        open: false,
                    }
                });
            continue;
        }
        let Some(book) = book.as_mut() else { continue };
        if let Some(id) = start_id(slot, "chapter") {
            if let Some(number) = id.rsplit('.').next().and_then(|n| n.parse().ok()) {
                book.chapter = Some((number, index));
                book.lines.push(format!("\\c {number}"));
                book.open = false;
                book.pending = pieces(slot);
            }
            continue;
        }
        let Some((chapter, heading)) = book.chapter else {
            continue;
        };
        let Ok(verse) = u16::try_from(index - heading) else {
            continue;
        };
        let mut found = std::mem::take(&mut book.pending);
        found.extend(pieces(slot));
        write_verse(book, chapter, verse, found);
    }
    if let Some(done) = book.and_then(Book::finish) {
        books.push(done);
    }
    books
}

fn write_verse(book: &mut Book, chapter: u16, verse: u16, mut found: Vec<Piece>) {
    let has_words = found
        .iter()
        .any(|piece| matches!(piece, Piece::Text(text) if !text.trim().is_empty()));
    if !has_words {
        // An empty slot: a verse this translation does not have. Its headings wait for the next.
        book.pending = found
            .into_iter()
            .filter(|piece| !matches!(piece, Piece::Text(_)))
            .collect();
        return;
    }
    if book.psalms && verse == 1 {
        take_psalm_title(book, &mut found);
    }
    let mut started = false;
    let mut verse = verse;
    for piece in found {
        match piece {
            // A verse of this translation's numbering that the module's versification has no
            // place for, kept inside the verse before it: it becomes a verse of its own again.
            Piece::Verse(marked_chapter, marked) if marked_chapter == chapter && marked > verse => {
                if started {
                    if let Some(line) = book.lines.last_mut() {
                        let trimmed = line.trim_end().len();
                        line.truncate(trimmed);
                    }
                    book.verses += 1;
                }
                verse = marked;
                started = false;
            }
            Piece::Heading(text) => {
                add_heading(book, &text);
                book.open = false;
            }
            Piece::Paragraph => {
                if !matches!(book.lines.last(), Some(line) if line == "\\p") {
                    book.lines.push("\\p".into());
                }
                book.open = true;
            }
            Piece::Note(text) if started => {
                if let Some(line) = book.lines.last_mut() {
                    use std::fmt::Write as _;
                    let _ = write!(line, "\\f + \\fr {chapter}:{verse} \\ft {text}\\f*");
                }
            }
            Piece::Note(_) | Piece::Verse(..) => {}
            Piece::Text(text) => {
                let text = tidy(&text);
                let in_text = book
                    .lines
                    .last()
                    .is_some_and(|line| line != "\\p" && !line.starts_with("\\s1 "));
                if started && in_text {
                    if let Some(line) = book.lines.last_mut() {
                        line.push_str(&text);
                    }
                } else if started {
                    // The verse goes on after a heading or a paragraph break inside it.
                    if text.trim().is_empty() {
                        continue;
                    }
                    if !book.open {
                        book.lines.push("\\p".into());
                        book.open = true;
                    }
                    book.lines.push(text.trim_start().to_owned());
                } else if !text.trim().is_empty() {
                    if !book.open {
                        book.lines.push("\\p".into());
                        book.open = true;
                    }
                    book.lines
                        .push(format!("\\v {verse} {}", text.trim_start()));
                    started = true;
                }
            }
        }
    }
    if let Some(line) = book.lines.last_mut() {
        let trimmed = line.trim_end().len();
        line.truncate(trimmed);
    }
    book.verses += 1;
}

/// In the Psalms a title is part of verse 1, ended by the verse's first paragraph break: it
/// goes before the verse as `\\d`.
fn take_psalm_title(book: &mut Book, found: &mut Vec<Piece>) {
    let first_words = found
        .iter()
        .position(|piece| matches!(piece, Piece::Text(text) if !text.trim().is_empty()));
    let first_break = first_words.and_then(|words| {
        found[words..]
            .iter()
            .position(|piece| matches!(piece, Piece::Paragraph))
            .map(|at| words + at)
    });
    if let Some(paragraph) = first_break {
        let mut title = String::new();
        for piece in found.drain(..paragraph) {
            match piece {
                Piece::Text(text) => title.push_str(&text),
                Piece::Heading(text) => add_heading(book, &text),
                _ => {}
            }
        }
        book.lines.push(format!("\\d {}", tidy(&title).trim()));
        book.open = false;
    }
}

/// Adds a section heading. Some modules (Swe1917 among them) keep a long heading as it was
/// wrapped in print, one heading a line: a heading that does not end a sentence is continued by
/// the next one, even across an empty paragraph between them.
fn add_heading(book: &mut Book, text: &str) {
    // Leftovers of the printed page: dividers such as "----", running heads such as
    // "Andra Konungaboken, 7 Kapitlet", and a psalm's number ("23 Psalmen") that the chapter
    // title already gives.
    // Note markers such as "[1]" stay in the heading for now; the chapter's notes use them.
    let unmarked = replace_markers(text, |_| None);
    let unmarked = unmarked.trim();
    let divider = unmarked
        .chars()
        .all(|c| matches!(c, '-' | '[' | ']') || c.is_ascii_digit() || c.is_whitespace());
    let running_head = unmarked.contains(',') && unmarked.ends_with(" Kapitlet");
    let number_only = psalm_number(unmarked).is_some_and(|rest| rest.trim().is_empty());
    if divider || running_head || number_only {
        return;
    }
    let text = text.trim();
    let text = psalm_number(text).map_or(text, str::trim_start);
    let lines = &mut book.lines;
    if let Some(line) = lines.last_mut() {
        let trimmed = line.trim_end().len();
        line.truncate(trimmed);
    }
    let before = match lines.last() {
        Some(line) if line == "\\p" => lines.len().checked_sub(2),
        _ => lines.len().checked_sub(1),
    };
    let unfinished = |line: &String| {
        line.starts_with("\\s1 ")
            && !replace_markers(line, |_| None)
                .trim_end()
                .ends_with(['.', '!', '?', ':', ';', ')'])
    };
    match before.filter(|&at| lines.get(at).is_some_and(unfinished)) {
        Some(at) => {
            lines.truncate(at + 1);
            if let Some(line) = lines.last_mut() {
                line.push(' ');
                line.push_str(text);
            }
        }
        None => lines.push(format!("\\s1 {text}")),
    }
}

/// What follows "23 Psalmen" at the start of a heading, if it starts so.
fn psalm_number(text: &str) -> Option<&str> {
    let rest = text.trim_start_matches(|c: char| c.is_ascii_digit());
    if rest.len() == text.len() {
        return None;
    }
    rest.strip_prefix(" Psalmen")
}

/// What a slot's OSIS markup comes down to.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Piece {
    Text(String),
    /// Where a verse begins, by chapter and verse, inside the slot of another.
    Verse(u16, u16),
    Heading(String),
    Paragraph,
    Note(String),
}

/// Splits a slot into text, headings, paragraph starts and footnotes. Cross-references and all
/// other markup are left out; the words inside other elements are kept.
fn pieces(osis: &str) -> Vec<Piece> {
    let mut found = Vec::new();
    let mut cross_reference = 0usize;
    let mut heading: Option<String> = None;
    let mut note: Option<String> = None;
    let mut rest = osis;
    while !rest.is_empty() {
        let Some(open) = rest.find('<') else {
            push_text(rest, cross_reference, &mut heading, &mut note, &mut found);
            break;
        };
        push_text(
            &rest[..open],
            cross_reference,
            &mut heading,
            &mut note,
            &mut found,
        );
        let Some(close) = rest[open..].find('>') else {
            break;
        };
        let tag = &rest[open + 1..open + close];
        rest = &rest[open + close + 1..];
        let closing = tag.starts_with('/');
        let name: String = tag
            .trim_start_matches('/')
            .chars()
            .take_while(char::is_ascii_alphanumeric)
            .collect();
        let empty = tag.ends_with('/');
        match name.as_str() {
            "note" if closing => {
                if cross_reference > 0 {
                    cross_reference -= 1;
                } else if let Some(text) = note.take() {
                    found.push(Piece::Note(tidy(&text).trim().to_owned()));
                }
            }
            "note" if attribute(tag, "type") == Some("crossReference") => cross_reference += 1,
            "note" => note = Some(String::new()),
            _ if cross_reference > 0 => {}
            "title" if closing => {
                if let Some(text) = heading.take() {
                    found.push(Piece::Heading(tidy(&text).trim().to_owned()));
                }
            }
            "title" if !empty => heading = Some(String::new()),
            "div" if attribute(tag, "type") == Some("x-p") && attribute(tag, "sID").is_some() => {
                found.push(Piece::Paragraph);
            }
            "milestone" if attribute(tag, "type") == Some("x-versemarker") => {
                let number = |name| attribute(tag, name).and_then(|n| n.parse().ok());
                if let (Some(chapter), Some(verse)) = (number("cnum"), number("vnum")) {
                    found.push(Piece::Verse(chapter, verse));
                }
            }
            _ => {}
        }
    }
    found
}

fn push_text(
    text: &str,
    cross_reference: usize,
    heading: &mut Option<String>,
    note: &mut Option<String>,
    found: &mut Vec<Piece>,
) {
    if text.is_empty() || cross_reference > 0 {
        return;
    }
    let text = unescape(text);
    if let Some(heading) = heading {
        heading.push_str(&text);
    } else if let Some(note) = note {
        note.push_str(&text);
    } else {
        found.push(Piece::Text(text));
    }
}

pub(crate) fn attribute<'a>(tag: &'a str, name: &str) -> Option<&'a str> {
    let needle = format!(" {name}=\"");
    let start = tag.find(&needle)? + needle.len();
    let end = tag[start..].find('"')?;
    Some(&tag[start..start + end])
}

/// The `osisID` of an element in a slot that starts there (has an `sID`).
fn start_id<'a>(slot: &'a str, element: &str) -> Option<&'a str> {
    let open = format!("<{element} ");
    slot.match_indices(&open).find_map(|(at, _)| {
        let tag = &slot[at..at + slot[at..].find('>')?];
        attribute(tag, "sID")?;
        attribute(tag, "osisID")
    })
}

/// The `n` of a milestone of the given type, such as the book's running header.
fn milestone(slot: &str, kind: &str) -> Option<String> {
    slot.match_indices("<milestone ").find_map(|(at, _)| {
        let tag = &slot[at..at + slot[at..].find('>')?];
        if attribute(tag, "type")? != kind {
            return None;
        }
        Some(unescape(attribute(tag, "n")?).trim().to_owned())
    })
}

pub(crate) fn unescape(text: &str) -> String {
    text.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

/// Runs of white space as one space, as USFM and the text expect.
pub(crate) fn tidy(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut space = false;
    for character in text.chars() {
        if character.is_whitespace() {
            space = true;
        } else {
            if space {
                out.push(' ');
                space = false;
            }
            out.push(character);
        }
    }
    if space {
        out.push(' ');
    }
    out
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    fn slots(texts: &[&str]) -> Vec<String> {
        texts.iter().map(|text| (*text).to_owned()).collect()
    }

    #[test]
    fn verses_are_counted_from_the_chapter_marks() {
        let books = convert_testament(&slots(&[
            "",
            "<milestone type=\"x-importer\"/>",
            "<div osisID=\"Gen\" sID=\"g1\" type=\"book\"/><milestone n=\"Första Mosebok\" type=\"x-usfm-h\"/>",
            "<chapter n=\"1\" osisID=\"Gen.1\" sID=\"Gen.1\"/>",
            "<title>Skapelsen.</title><div sID=\"p1\" type=\"x-p\"/>I begynnelsen skapade Gud himmel och jord. ",
            "Och jorden var öde och tom.<note type=\"crossReference\"><reference>Jer. 4:23</reference></note> ",
            "<chapter n=\"2\" osisID=\"Gen.2\" sID=\"Gen.2\"/> <title>Den sjunde dagen.</title> <div sID=\"p2\" type=\"x-p\"/>",
            "Så blevo himmelen och jorden fullbordade.<note placement=\"foot\">Eller: <reference>hela</reference> härskaran.</note> ",
            "",
            "Och Gud vilade.",
        ]));
        assert_eq!(
            books,
            [concat!(
                "\\id GEN\n\\h Första Mosebok\n\\mt1 Första Mosebok\n",
                "\\c 1\n\\s1 Skapelsen.\n\\p\n\\v 1 I begynnelsen skapade Gud himmel och jord.\n",
                "\\v 2 Och jorden var öde och tom.\n",
                "\\c 2\n\\s1 Den sjunde dagen.\n\\p\n",
                "\\v 1 Så blevo himmelen och jorden fullbordade.",
                "\\f + \\fr 2:1 \\ft Eller: hela härskaran.\\f*\n",
                "\\v 3 Och Gud vilade.\n",
            )]
        );
    }

    #[test]
    fn a_psalm_title_comes_out_of_verse_one() {
        let books = convert_testament(&slots(&[
            "<div osisID=\"Ps\" sID=\"p\" type=\"book\"/><milestone n=\"Psaltaren\" type=\"x-usfm-h\"/>",
            "<chapter osisID=\"Ps.23\" sID=\"Ps.23\"/><title>23 Psalmen</title>",
            "<title>Den gode herden.</title>En psalm av David.<div eID=\"a\" type=\"x-p\"/> <div sID=\"b\" type=\"x-p\"/> HERREN är min herde.",
        ]));
        assert!(
            books[0].contains("\\c 23\n\\s1 Den gode herden.\n\\d En psalm av David.\n\\p\n\\v 1 HERREN är min herde.\n")
        );
    }

    #[test]
    fn a_verse_kept_inside_another_becomes_its_own_again() {
        let books = convert_testament(&slots(&[
            "<div osisID=\"Job\" sID=\"j\" type=\"book\"/>",
            "<chapter osisID=\"Job.39\" sID=\"Job.39\"/><div sID=\"p\" type=\"x-p\"/>",
            "Vet du tiden?",
            "Kan du räkna månaderna? <milestone type=\"x-versemarker\" cnum=\"39\" vnum=\"3\"/>Och HERREN svarade Job.",
        ]));
        assert!(books[0].ends_with(
            "\\v 1 Vet du tiden?\n\\v 2 Kan du räkna månaderna?\n\\v 3 Och HERREN svarade Job.\n"
        ));
    }

    #[test]
    fn a_heading_wrapped_over_lines_is_one_heading() {
        let books = convert_testament(&slots(&[
            "<div osisID=\"John\" sID=\"j\" type=\"book\"/>",
            "<chapter osisID=\"John.20\" sID=\"John.20\"/> <title>Jesus uppenbarar sig efter sin</title> <div sID=\"a\" type=\"x-p\"/><div eID=\"a\" type=\"x-p\"/>",
            "<title>uppståndelse för Maria.</title> <title>Tomas tvivlar.</title><div sID=\"b\" type=\"x-p\"/>Men på första veckodagen.",
        ]));
        assert!(books[0].ends_with(concat!(
            "\\c 20\n\\s1 Jesus uppenbarar sig efter sin uppståndelse för Maria.\n",
            "\\s1 Tomas tvivlar.\n\\p\n\\v 1 Men på första veckodagen.\n",
        )));
    }

    #[test]
    fn a_verse_goes_on_after_a_heading_inside_it() {
        let books = convert_testament(&slots(&[
            "<div osisID=\"2Sam\" sID=\"s\" type=\"book\"/>",
            "<chapter osisID=\"2Sam.1\" sID=\"2Sam.1\"/>",
            "<div sID=\"a\" type=\"x-p\"/>Davids klagosång <title>----</title><title>över Saul.</title><div sID=\"b\" type=\"x-p\"/>Efter Sauls död.",
        ]));
        assert_eq!(
            books[0].rsplit_once("\\c 1\n").map(|(_, chapter)| chapter),
            Some("\\p\n\\v 1 Davids klagosång\n\\s1 över Saul.\n\\p\nEfter Sauls död.\n")
        );
    }

    #[test]
    fn printed_notes_become_footnotes() {
        let books = convert_testament(&slots(&[
            "<div osisID=\"Gen\" sID=\"g\" type=\"book\"/>",
            "<chapter osisID=\"Gen.2\" sID=\"Gen.2\"/><title>Paradiset[3]</title>",
            "<div sID=\"a\" type=\"x-p\"/>Gud danade människan[1] av stoft från jorden[2].",
            "Och de voro nakna.<div eID=\"a\" type=\"x-p\"/><div sID=\"b\" type=\"x-p\"/>[1] Hebr. adám [2] Hebr. adamá [3] Se Eden.",
            "<chapter osisID=\"Gen.3\" sID=\"Gen.3\"/>",
            "<div sID=\"c\" type=\"x-p\"/>[3] Ormen var listigare.",
        ]));
        assert_eq!(
            books[0].split_once("\\c 2\n").map(|(_, rest)| rest),
            Some(concat!(
                "\\s1 Paradiset\n\\p\n",
                "\\v 1 Gud danade människan\\f + \\fr 2:1 \\ft Hebr. adám\\f* av stoft från ",
                "jorden\\f + \\fr 2:1 \\ft Hebr. adamá\\f*.\\f + \\fr 2:1 \\ft Se Eden.\\f*\n",
                "\\v 2 Och de voro nakna.\n",
                "\\c 3\n\\p\n\\v 1 Ormen var listigare.\n",
            ))
        );
    }

    fn module_with_conf(conf: &str) -> tempfile::TempDir {
        let dir = tempfile::TempDir::new().unwrap();
        std::fs::create_dir_all(dir.path().join("mods.d")).unwrap();
        std::fs::write(dir.path().join("mods.d").join("kjva.conf"), conf).unwrap();
        dir
    }

    #[test]
    fn details_come_from_the_conf_file() {
        let dir = module_with_conf(
            "[KJVA]\nDataPath=./modules/texts/ztext/kjva/\nModDrv=zText\nDescription=King James Version with Apocrypha\nLang=en\nDistributionLicense=Public Domain\n",
        );
        let details = read_details(dir.path()).unwrap();
        assert_eq!(details.module, "KJVA");
        assert_eq!(details.name, "King James Version with Apocrypha");
        assert_eq!(details.abbreviation, "KJVA");
        let info = details.info();
        assert_eq!((info.id.as_str(), info.language.as_str()), ("kjva", "en"));
        assert_eq!(info.license, "Public Domain");
    }

    #[test]
    fn a_locked_module_is_refused() {
        let dir = module_with_conf(
            "[NIV]\nDataPath=./modules/texts/ztext/niv/\nModDrv=zText\nSourceType=OSIS\nCipherKey=\n",
        );
        assert!(matches!(read_books(dir.path()), Err(Error::Locked(name)) if name == "kjva.conf"));
    }

    #[test]
    fn index_records_of_ten_and_twelve_bytes_are_read() {
        let mut ten = Vec::new();
        let mut twelve = Vec::new();
        for (block, offset, size) in [
            (0u32, 0u32, 0u32),
            (1, 222, 3735),
            (1, 222, 3735),
            (2, 7, 70_000),
        ] {
            ten.extend(block.to_le_bytes());
            ten.extend(offset.to_le_bytes());
            ten.extend(u16::try_from(size % 65_536).unwrap().to_le_bytes());
            twelve.extend(block.to_le_bytes());
            twelve.extend(offset.to_le_bytes());
            twelve.extend(size.to_le_bytes());
        }
        let at = |block, offset, size| Location {
            block,
            offset,
            size,
        };
        assert_eq!(
            read_index(&ten, 10).unwrap(),
            [
                at(0, 0, 0),
                at(1, 222, 3735),
                at(1, 222, 3735),
                at(2, 7, 4464)
            ]
        );
        // Only 12-byte records hold an entry over 64 KB.
        assert_eq!(
            read_index(&twelve, 12).unwrap(),
            [
                at(0, 0, 0),
                at(1, 222, 3735),
                at(1, 222, 3735),
                at(2, 7, 70_000)
            ]
        );
        assert!(read_index(&twelve[..13], 12).is_none());
        assert!(read_index(&ten, 11).is_none());
    }

    #[test]
    fn a_book_without_a_verse_is_left_out() {
        let books = convert_testament(&slots(&[
            "<div osisID=\"3Macc\" sID=\"m\" type=\"book\"/>",
            "<chapter osisID=\"3Macc.1\" sID=\"3Macc.1\"/>",
            "",
            "",
        ]));
        assert!(books.is_empty());
    }
}

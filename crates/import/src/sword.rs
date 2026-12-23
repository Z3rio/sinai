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
/// importer leaves them out too. In a module whose headings are chapter summaries (see
/// [`prints_chapter_summaries`]) they become `\cd`, one for each chapter.
pub fn read_books(root: &Path) -> Result<Vec<String>, Error> {
    let conf = read_conf(root)?;
    if conf.driver != Driver::ZText {
        return Err(Error::Unsupported(
            "this is a commentary, not a Bible: build it with --sword-commentary".into(),
        ));
    }
    let mut testaments = Vec::new();
    for testament in ["ot", "nt"] {
        if conf.data.join(format!("{testament}.bzv")).exists() {
            testaments.push(read_testament(&conf.data, testament)?);
        }
    }
    let summaries = prints_chapter_summaries(&testaments);
    Ok(testaments
        .iter()
        .flat_map(|slots| convert_testament(slots, summaries))
        .collect())
}

/// Whether the module's headings say what each chapter is about, as the Swedish 1917 edition
/// prints at the head of every chapter, rather than being section headings: most chapters
/// open with one, and they are seldom found anywhere else. (Where they are, a chapter of the
/// translation starts at another verse than the versification's chapter does.) A Bible with
/// section headings has them inside its chapters too, usually more than one a chapter.
///
/// Only headings without a `type` count; a psalm's title, say, is something else.
fn prints_chapter_summaries(testaments: &[Vec<String>]) -> bool {
    let (mut chapters, mut opening, mut elsewhere) = (0usize, 0usize, 0usize);
    for slots in testaments {
        let titled: Vec<bool> = slots
            .iter()
            .map(|slot| {
                pieces(slot, true)
                    .iter()
                    .any(|piece| matches!(piece, Piece::Summary(text) if !text.is_empty()))
            })
            .collect();
        // The opening of a chapter is its own slot and its first verse's.
        let mut opens = false;
        let mut first_verse = false;
        for (slot, &titled) in slots.iter().zip(&titled) {
            if start_id(slot, "chapter").is_some() {
                chapters += 1;
                opens = titled;
                first_verse = true;
                opening += usize::from(titled);
            } else if first_verse {
                opening += usize::from(titled && !opens);
                first_verse = false;
            } else {
                elsewhere += usize::from(titled);
            }
        }
    }
    chapters > 0 && opening * 2 >= chapters && elsewhere * 4 <= chapters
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
    /// The chapter summary being put together from its printed lines, written as one `\cd`
    /// before whatever comes next.
    summary: String,
    /// The book's name, as its running head gives it.
    name: String,
}

impl Book {
    fn finish(mut self) -> Option<String> {
        if self.verses == 0 {
            return None;
        }
        printed_notes(&mut self.lines);
        numbers_in_text(&mut self.lines);
        Some(self.lines.join("\n") + "\n")
    }
}

/// Gives a verse back to its own number where the number was left standing in the words of the
/// verse before, as Swe1917 has it in some forty places: "... till Job och sade: 2; Omgjorda ...".
fn numbers_in_text(lines: &mut Vec<String>) {
    let number =
        |line: &str| -> Option<u16> { line.strip_prefix("\\v ")?.split(' ').next()?.parse().ok() };
    let mut there = Vec::new();
    let mut verse = None;
    let mut at = 0;
    while at < lines.len() {
        if lines[at].starts_with("\\c ") {
            let chapter = lines[at + 1..].iter();
            there = chapter
                .take_while(|line| !line.starts_with("\\c "))
                .filter_map(|line| number(line))
                .collect();
            verse = None;
        }
        verse = number(&lines[at]).or(verse);
        let is_text = number(&lines[at]).is_some() || !lines[at].starts_with('\\');
        if let Some(verse) = verse.filter(|_| is_text)
            && let Some((end, next, start)) = number_left(&lines[at], verse, &there)
        {
            let rest = format!("\\v {next} {}", &lines[at][start..]);
            lines[at].truncate(end);
            if lines[at].is_empty() {
                lines[at] = rest;
            } else {
                lines.insert(at + 1, rest);
            }
            // The rest may hold another, so it is read next.
            continue;
        }
        at += 1;
    }
}

/// The first number in a line of `verse` that is the number of a verse the chapter lacks (it has
/// the verses in `there`) among the next three: where the words before it end, the number, and
/// where its own words start. It stands between two sentences, never in a footnote.
fn number_left(line: &str, verse: u16, there: &[u16]) -> Option<(usize, u16, usize)> {
    let mut from = 0;
    while let Some(found) = line[from..].find(|c: char| c.is_ascii_digit()) {
        let at = from + found;
        let digits = line[at..].bytes().take_while(u8::is_ascii_digit).count();
        from = at + digits;
        let Ok(number) = line[at..from].parse::<u16>() else {
            continue;
        };
        let before = line[..at].trim_end();
        let words = line[from..].trim_start_matches([';', '}']);
        let missing = (verse + 1..=number).all(|n| !there.contains(&n));
        let in_note = line[..at]
            .rfind("\\f")
            .is_some_and(|note| !line[note..].starts_with("\\f*"));
        if (verse + 1..=verse + 3).contains(&number)
            && missing
            && !in_note
            && (before.is_empty() || before.ends_with(['.', ':', ';', '?', '!', '»', '’', '*']))
            && words.starts_with(' ')
            && words[1..].starts_with(|c: char| c.is_uppercase() || "»’'".contains(c))
        {
            return Some((before.len(), number, line.len() - words.len() + 1));
        }
    }
    None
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

/// A line of plain text in a book being put together: not a marker such as `\\p` or `\\s1`.
fn is_text(line: &str) -> bool {
    line != "\\p" && !line.starts_with('\\')
}

/// A heading's line: a section, a psalm's title or a chapter's summary.
fn is_heading(line: &str) -> bool {
    line.starts_with("\\s1 ") || line.starts_with("\\d ") || line.starts_with("\\cd ")
}

fn chapter_notes(lines: &mut Vec<String>, range: std::ops::Range<usize>, chapter: u16) {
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

    put_notes(lines, range, chapter, &notes);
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

/// Puts each note where its marker is, as a USFM footnote. A heading cannot hold a footnote:
/// the notes of its markers go with the verse after it.
fn put_notes(
    lines: &mut [String],
    range: std::ops::Range<usize>,
    chapter: u16,
    notes: &std::collections::BTreeMap<u32, String>,
) {
    let footnote = |verse: u16, text: &str| format!("\\f + \\fr {chapter}:{verse} \\ft {text}\\f*");
    let mut verse = 0u16;
    let mut first_verse = None;
    // Notes of the headings: all of them, and those waiting for the verse after their heading.
    let mut heading_notes: Vec<String> = Vec::new();
    let mut waiting: Vec<String> = Vec::new();
    for at in range.clone() {
        let line = &lines[at];
        let starts_verse = line.starts_with("\\v ");
        if let Some(rest) = line.strip_prefix("\\v ") {
            verse = rest
                .split(' ')
                .next()
                .and_then(|n| n.parse().ok())
                .unwrap_or(verse);
            first_verse.get_or_insert((at, verse));
        }
        if is_heading(line) {
            let mut unmarked = replace_markers(line, |n| {
                if let Some(text) = notes.get(&n)
                    && !heading_notes.contains(text)
                {
                    heading_notes.push(text.clone());
                    waiting.push(text.clone());
                }
                None
            });
            unmarked.truncate(unmarked.trim_end().len());
            lines[at] = unmarked;
        } else if starts_verse || is_text(line) {
            // A marker left out (one without a note) leaves a double space behind.
            let mut replaced = tidy(&replace_markers(line, |n| {
                notes.get(&n).map(|text| footnote(verse, text))
            }));
            replaced.truncate(replaced.trim_end().len());
            if starts_verse {
                for text in waiting.drain(..) {
                    replaced.push_str(&footnote(verse, &text));
                }
            }
            lines[at] = replaced;
        }
    }
    // A heading after the last verse: its notes go with the chapter's first verse.
    if let Some((at, number)) = first_verse {
        for text in &waiting {
            let note = footnote(number, text);
            lines[at].push_str(&note);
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

/// Turns one testament's slots into USFM books. `summaries` says the module's headings are
/// chapter summaries.
fn convert_testament(slots: &[String], summaries: bool) -> Vec<String> {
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
                        summary: String::new(),
                        name,
                    }
                });
            continue;
        }
        let Some(book) = book.as_mut() else { continue };
        if let Some(id) = start_id(slot, "chapter") {
            if let Some(number) = id.rsplit('.').next().and_then(|n| n.parse().ok()) {
                let mut found = pieces(slot, summaries);
                // Words before the chapter starts end the chapter before.
                if summaries && let Some(at) = start_at(slot, "chapter") {
                    let mut before = pieces(&slot[..at], true);
                    let words = words_of(&before);
                    if words.is_empty() || continue_previous(book, &words) {
                        before.retain(|piece| !matches!(piece, Piece::Text(_) | Piece::Loose(_)));
                        before.extend(pieces(&slot[at..], true));
                        found = before;
                    }
                }
                book.chapter = Some((number, index));
                book.lines.push(format!("\\c {number}"));
                book.open = false;
                book.pending = found;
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
        found.extend(pieces(slot, summaries));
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
    // For each piece, whether a line of a summary comes next, before any words or paragraph.
    let mut summary_follows = vec![false; found.len()];
    let mut follows = false;
    for (at, piece) in found.iter().enumerate().rev() {
        summary_follows[at] = follows;
        match piece {
            Piece::Summary(_) => follows = true,
            Piece::Text(text) | Piece::Loose(text) if !text.trim().is_empty() => follows = false,
            Piece::Paragraph => follows = false,
            _ => {}
        }
    }
    let mut started = false;
    let mut verse = verse;
    for (at, piece) in found.into_iter().enumerate() {
        let Some(piece) = summary_or_verse(book, piece, started, summary_follows[at]) else {
            continue;
        };
        match piece {
            Piece::Summary(text) => add_summary(book, &text),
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
                flush_summary(book);
                add_heading(book, &text);
                book.open = false;
            }
            // A paragraph inside a summary is only where a printed line of it was broken.
            Piece::Paragraph if !book.summary.is_empty() => {}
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
            Piece::Note(_) | Piece::Verse(..) | Piece::Loose(_) => {}
            Piece::Text(text) => {
                let text = tidy(&text);
                if !text.trim().is_empty() {
                    flush_summary(book);
                }
                let in_text = book.lines.last().is_some_and(|line| {
                    line != "\\p" && !line.starts_with("\\s1 ") && !line.starts_with("\\cd ")
                });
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

/// Decides whether words where a chapter's summary goes are the summary or the verse, given
/// whether the verse has `started` and whether a line of the summary `follows` at once. Nothing
/// if the words went to the verse before.
fn summary_or_verse(book: &mut Book, piece: Piece, started: bool, follows: bool) -> Option<Piece> {
    Some(match piece {
        // Words in the summary's place belong to it if more of it follows, if what came before
        // does not end a sentence, or if it is all there is (some chapters print their summary
        // without a heading). Otherwise the verse has begun early.
        Piece::Loose(text)
            if !started
                && (follows || book.summary.is_empty() || !ends_sentence(&book.summary)) =>
        {
            Piece::Summary(text)
        }
        Piece::Loose(text) => Piece::Text(text),
        // A line that starts with a small letter and does not go on from a summary is the
        // verse's own words, marked as a heading by mistake.
        Piece::Summary(text)
            if text.chars().next().is_some_and(char::is_lowercase)
                && ends_sentence(&book.summary) =>
        {
            if !started && continue_previous(book, &tidy(&text)) {
                return None;
            }
            Piece::Text(format!(" {text}"))
        }
        piece => piece,
    })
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
                // What the psalm is about comes before its title.
                Piece::Summary(text) | Piece::Loose(text) => add_summary(book, &text),
                _ => {}
            }
        }
        flush_summary(book);
        book.lines.push(format!("\\d {}", tidy(&title).trim()));
        book.open = false;
    }
}

/// A heading without what is left of the printed page in it, or nothing if that is all it is:
/// dividers such as "----", running heads such as "Andra Konungaboken, 7 Kapitlet", and a
/// psalm's number ("23 Psalmen") that the chapter title already gives.
///
/// Note markers such as "[1]" stay in the heading for now; the chapter's notes use them.
fn printed_heading(text: &str) -> Option<&str> {
    let unmarked = replace_markers(text, |_| None);
    let unmarked = unmarked.trim();
    let divider = unmarked
        .chars()
        .all(|c| matches!(c, '-' | '[' | ']') || c.is_ascii_digit() || c.is_whitespace());
    let running_head = unmarked.contains(',') && unmarked.ends_with(" Kapitlet");
    let number_only = psalm_number(unmarked).is_some_and(|rest| rest.trim().is_empty());
    if divider || running_head || number_only {
        return None;
    }
    let text = text.trim();
    Some(psalm_number(text).map_or(text, str::trim_start))
}

/// Whether a summary so far ends a sentence, so that the next printed line does not go on
/// from it. A summary is a list of phrases, so a semicolon, a colon or a bracket closed on a
/// word leaves it open: "Sakarja konung i Israel;" goes on "dödad av Sallum". An empty one
/// counts as ended.
fn ends_sentence(text: &str) -> bool {
    let text = replace_markers(text, |_| None);
    let text = text
        .trim_end()
        .trim_end_matches([')', ']', '»', '”', '’', '\'', '"']);
    text.is_empty() || text.ends_with(['.', '!', '?'])
}

/// Adds a printed line of a chapter's summary to the summary being put together. A line that
/// is only what is left of the printed page, or only the book's name as a running head, is
/// left out, but not its note markers: the chapter's notes need them.
fn add_summary(book: &mut Book, text: &str) {
    let unmarked = replace_markers(text, |_| None);
    // The Psalter's five books ("Tredje boken") are sections, before the psalm's summary.
    let psalter_book = ["Första", "Andra", "Tredje", "Fjärde", "Femte"]
        .iter()
        .any(|number| unmarked.trim().strip_prefix(number) == Some(" boken"));
    if book.psalms && psalter_book {
        flush_summary(book);
        add_heading(book, text);
        book.open = false;
        return;
    }
    let kept = printed_heading(text).filter(|_| unmarked.trim() != book.name);
    let markers: String;
    let text = if let Some(kept) = kept {
        kept
    } else {
        markers = text
            .match_indices('[')
            .filter_map(|(at, _)| marker_at(text, at).map(|(_, end)| &text[at..end]))
            .collect();
        &markers
    };
    if text.is_empty() {
        return;
    }
    if !book.summary.is_empty() {
        book.summary.push(' ');
    }
    book.summary.push_str(text);
}

/// Writes the summary put together so far as one `\cd`, if there is one. A paragraph mark
/// with nothing in it before the summary goes.
fn flush_summary(book: &mut Book) {
    if book.summary.is_empty() {
        return;
    }
    let summary = tidy(&std::mem::take(&mut book.summary));
    let lines = &mut book.lines;
    if let Some(line) = lines.last_mut() {
        let trimmed = line.trim_end().len();
        line.truncate(trimmed);
    }
    if lines.last().is_some_and(|line| line == "\\p") {
        lines.pop();
    }
    lines.push(format!("\\cd {}", summary.trim()));
    book.open = false;
}

/// Adds words to the end of the verse before, in the same chapter: words the module put after
/// it. False if there is no such verse.
fn continue_previous(book: &mut Book, text: &str) -> bool {
    let text = text.trim();
    let last = book.lines.iter().rposition(|line| {
        line.starts_with("\\v ") || line.starts_with("\\c ") || !line.starts_with('\\')
    });
    match last {
        Some(at) if !book.lines[at].starts_with("\\c ") => {
            let line = &mut book.lines[at];
            line.truncate(line.trim_end().len());
            line.push(' ');
            line.push_str(text);
            true
        }
        _ => false,
    }
}

/// The words among some pieces, as they read.
fn words_of(found: &[Piece]) -> String {
    let words: String = found
        .iter()
        .filter_map(|piece| match piece {
            Piece::Text(text) | Piece::Loose(text) => Some(text.as_str()),
            _ => None,
        })
        .collect();
    tidy(&words).trim().to_owned()
}

/// Adds a section heading. Some modules (Swe1917 among them) keep a long heading as it was
/// wrapped in print, one heading a line: a heading that does not end a sentence is continued by
/// the next one, even across an empty paragraph between them.
fn add_heading(book: &mut Book, text: &str) {
    let Some(text) = printed_heading(text) else {
        return;
    };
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
    /// A printed line of a chapter's summary, in a module that prints them.
    Summary(String),
    /// Words where a chapter's summary goes (after the chapter starts, or before a verse with
    /// the summary's headings), which may be part of the summary or the verse begun early.
    Loose(String),
    Paragraph,
    Note(String),
}

/// What [`pieces`] keeps track of as it reads a slot.
struct Reading {
    found: Vec<Piece>,
    cross_reference: usize,
    /// The heading being read, and whether it has a `type`.
    heading: Option<(String, bool)>,
    note: Option<String>,
    /// Inside the place before a verse, or after a chapter's start, in a module that prints
    /// chapter summaries.
    summary_place: bool,
}

/// Splits a slot into text, headings, paragraph starts and footnotes. Cross-references and all
/// other markup are left out; the words inside other elements are kept.
///
/// In a module that prints chapter summaries (`summaries`), a heading without a `type` is a line
/// of one, and words before a verse (in `CrossWire`'s pre-verse place) or after a chapter's
/// start are [`Piece::Loose`].
fn pieces(osis: &str, summaries: bool) -> Vec<Piece> {
    let mut reading = Reading {
        found: Vec::new(),
        cross_reference: 0,
        heading: None,
        note: None,
        summary_place: false,
    };
    let mut rest = osis;
    while !rest.is_empty() {
        let Some(open) = rest.find('<') else {
            reading.push_text(rest);
            break;
        };
        reading.push_text(&rest[..open]);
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
        let found = &mut reading.found;
        match name.as_str() {
            "note" if closing => {
                if reading.cross_reference > 0 {
                    reading.cross_reference -= 1;
                } else if let Some(text) = reading.note.take() {
                    found.push(Piece::Note(tidy(&text).trim().to_owned()));
                }
            }
            "note" if attribute(tag, "type") == Some("crossReference") => {
                reading.cross_reference += 1;
            }
            "note" => reading.note = Some(String::new()),
            _ if reading.cross_reference > 0 => {}
            "title" if closing => {
                if let Some((text, typed)) = reading.heading.take() {
                    let text = tidy(&text).trim().to_owned();
                    found.push(if summaries && !typed {
                        Piece::Summary(text)
                    } else {
                        Piece::Heading(text)
                    });
                }
            }
            "title" if !empty => {
                reading.heading = Some((String::new(), attribute(tag, "type").is_some()));
            }
            "div" if attribute(tag, "type") == Some("x-p") && attribute(tag, "sID").is_some() => {
                found.push(Piece::Paragraph);
            }
            "div" | "milestone"
                if summaries
                    && (attribute(tag, "subType") == Some("x-preverse")
                        || attribute(tag, "type") == Some("x-preverse")) =>
            {
                reading.summary_place = attribute(tag, "sID").is_some();
            }
            "chapter" if summaries && attribute(tag, "sID").is_some() => {
                reading.summary_place = true;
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
    reading.found
}

impl Reading {
    fn push_text(&mut self, text: &str) {
        if text.is_empty() || self.cross_reference > 0 {
            return;
        }
        let text = unescape(text);
        if let Some((heading, _)) = &mut self.heading {
            heading.push_str(&text);
        } else if let Some(note) = &mut self.note {
            note.push_str(&text);
        } else if self.summary_place && !text.trim().is_empty() {
            self.found.push(Piece::Loose(text));
        } else {
            self.found.push(Piece::Text(text));
        }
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

/// Where the tag starting an element (one with an `sID`) is in a slot.
fn start_at(slot: &str, element: &str) -> Option<usize> {
    let open = format!("<{element} ");
    slot.match_indices(&open).map(|(at, _)| at).find(|&at| {
        slot[at..]
            .find('>')
            .is_some_and(|end| attribute(&slot[at..at + end], "sID").is_some())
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
        let books = convert_testament(
            &slots(&[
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
            ]),
            false,
        );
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
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"Ps\" sID=\"p\" type=\"book\"/><milestone n=\"Psaltaren\" type=\"x-usfm-h\"/>",
                "<chapter osisID=\"Ps.23\" sID=\"Ps.23\"/><title>23 Psalmen</title>",
                "<title>Den gode herden.</title>En psalm av David.<div eID=\"a\" type=\"x-p\"/> <div sID=\"b\" type=\"x-p\"/> HERREN är min herde.",
            ]),
            false,
        );
        assert!(
            books[0].contains("\\c 23\n\\s1 Den gode herden.\n\\d En psalm av David.\n\\p\n\\v 1 HERREN är min herde.\n")
        );
    }

    #[test]
    fn a_verse_kept_inside_another_becomes_its_own_again() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"Job\" sID=\"j\" type=\"book\"/>",
                "<chapter osisID=\"Job.39\" sID=\"Job.39\"/><div sID=\"p\" type=\"x-p\"/>",
                "Vet du tiden?",
                "Kan du räkna månaderna? <milestone type=\"x-versemarker\" cnum=\"39\" vnum=\"3\"/>Och HERREN svarade Job.",
            ]),
            false,
        );
        assert!(books[0].ends_with(
            "\\v 1 Vet du tiden?\n\\v 2 Kan du räkna månaderna?\n\\v 3 Och HERREN svarade Job.\n"
        ));
    }

    #[test]
    fn a_verse_whose_number_was_left_in_the_text_becomes_its_own_again() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"Job\" sID=\"j\" type=\"book\"/>",
                "<chapter osisID=\"Job.40\" sID=\"Job.40\"/><div sID=\"p\" type=\"x-p\"/>",
                "Och HERREN sade: 2; Omgjorda dina länder i 7 dagar.",
                "",
                "Då sade han:<note>Se 4: 5 Och.</note><div sID=\"q\" type=\"x-p\"/>4 »Vill du? 5 »Ja.",
                "",
                "",
                "År 170: 7 män kommo. 8 Och de sågo.",
                "Den sjunde. 9",
                "Den åttonde.",
            ]),
            false,
        );
        assert!(
            books[0].ends_with(concat!(
                "\\v 1 Och HERREN sade:\n\\v 2 Omgjorda dina länder i 7 dagar.\n",
                "\\v 3 Då sade han:\\f + \\fr 40:3 \\ft Se 4: 5 Och.\\f*\n\\p\n",
                "\\v 4 »Vill du?\n\\v 5 »Ja.\n",
                // Verses 7 and 8 are there already, so these numbers are the text's own.
                "\\v 6 År 170: 7 män kommo. 8 Och de sågo.\n",
                "\\v 7 Den sjunde. 9\n\\v 8 Den åttonde.\n",
            )),
            "{}",
            books[0]
        );
    }

    #[test]
    fn a_heading_wrapped_over_lines_is_one_heading() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"John\" sID=\"j\" type=\"book\"/>",
                "<chapter osisID=\"John.20\" sID=\"John.20\"/> <title>Jesus uppenbarar sig efter sin</title> <div sID=\"a\" type=\"x-p\"/><div eID=\"a\" type=\"x-p\"/>",
                "<title>uppståndelse för Maria.</title> <title>Tomas tvivlar.</title><div sID=\"b\" type=\"x-p\"/>Men på första veckodagen.",
            ]),
            false,
        );
        assert!(books[0].ends_with(concat!(
            "\\c 20\n\\s1 Jesus uppenbarar sig efter sin uppståndelse för Maria.\n",
            "\\s1 Tomas tvivlar.\n\\p\n\\v 1 Men på första veckodagen.\n",
        )));
    }

    #[test]
    fn a_verse_goes_on_after_a_heading_inside_it() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"2Sam\" sID=\"s\" type=\"book\"/>",
                "<chapter osisID=\"2Sam.1\" sID=\"2Sam.1\"/>",
                "<div sID=\"a\" type=\"x-p\"/>Davids klagosång <title>----</title><title>över Saul.</title><div sID=\"b\" type=\"x-p\"/>Efter Sauls död.",
            ]),
            false,
        );
        assert_eq!(
            books[0].rsplit_once("\\c 1\n").map(|(_, chapter)| chapter),
            Some("\\p\n\\v 1 Davids klagosång\n\\s1 över Saul.\n\\p\nEfter Sauls död.\n")
        );
    }

    #[test]
    fn printed_notes_become_footnotes() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"Gen\" sID=\"g\" type=\"book\"/>",
                "<chapter osisID=\"Gen.2\" sID=\"Gen.2\"/><title>Paradiset[3]</title>",
                "<div sID=\"a\" type=\"x-p\"/>Gud danade människan[1] av stoft från jorden[2].",
                "Och de voro nakna.<div eID=\"a\" type=\"x-p\"/><div sID=\"b\" type=\"x-p\"/>[1] Hebr. adám [2] Hebr. adamá [3] Se Eden.",
                "<chapter osisID=\"Gen.3\" sID=\"Gen.3\"/>",
                "<div sID=\"c\" type=\"x-p\"/>[3] Ormen var listigare.",
            ]),
            false,
        );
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

    /// The opening of Mark 1 in Swe1917: the chapter's summary, one heading a printed line, with
    /// a word of it left loose between them.
    const MARK_1: &[&str] = &[
        "<div osisID=\"Mark\" sID=\"m\" type=\"book\"/>",
        "<chapter n=\"1\" osisID=\"Mark.1\" sID=\"Mark.1\"/> ",
        concat!(
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv5942\"/>",
            "<div sID=\"gen12794\" type=\"section\"/> <title>Johannes predikar och döper.</title> ",
            "<div sID=\"gen12795\" type=\"x-p\"/> Jesus<div eID=\"gen12795\" type=\"x-p\"/> ",
            "<div eID=\"gen12794\" type=\"section\"/> <div sID=\"gen12796\" type=\"section\"/> ",
            "<title>döpes, frestas av djävulen, begynner</title> <div eID=\"gen12796\" type=\"section\"/> ",
            "<div sID=\"gen12797\" type=\"section\"/> <title>predika, kallar lärjungar, driver ut en</title> ",
            "<div eID=\"gen12797\" type=\"section\"/> <div sID=\"gen12798\" type=\"section\"/> ",
            "<title>oren ande, botar Simons svärmoder och</title> <div eID=\"gen12798\" type=\"section\"/> ",
            "<div sID=\"gen12799\" type=\"section\"/> <title>andra sjuka, predikar i Galileens</title> ",
            "<div eID=\"gen12799\" type=\"section\"/> <div sID=\"gen12800\" type=\"section\"/> ",
            "<title>synagogor, botar en spetälsk man.</title> <div sID=\"gen12801\" type=\"x-p\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv5942\"/>",
            "Detta är begynnelsen av evangelium om Jesus Kristus, Guds Son. <div eID=\"gen12801\" type=\"x-p\"/>",
        ),
        concat!(
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv5943\"/><div sID=\"gen12802\" type=\"x-p\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv5943\"/>Så är skrivet hos profeten Esaias.",
        ),
    ];

    #[test]
    fn a_chapter_summary_printed_line_by_line_is_one_summary() {
        let books = convert_testament(&slots(MARK_1), true);
        assert_eq!(
            books[0].split_once("\\c 1\n").map(|(_, rest)| rest),
            Some(concat!(
                "\\cd Johannes predikar och döper. Jesus döpes, frestas av djävulen, begynner ",
                "predika, kallar lärjungar, driver ut en oren ande, botar Simons svärmoder och ",
                "andra sjuka, predikar i Galileens synagogor, botar en spetälsk man.\n",
                "\\p\n\\v 1 Detta är begynnelsen av evangelium om Jesus Kristus, Guds Son.\n",
                "\\p\n\\v 2 Så är skrivet hos profeten Esaias.\n",
            ))
        );
    }

    /// A Bible with section headings in the usual OSIS shape: a section that holds a heading and
    /// the verses under it, the first in verse 1's pre-verse place.
    const SECTIONS: &[&str] = &[
        "<div osisID=\"Gen\" sID=\"g\" type=\"book\"/>",
        "<chapter n=\"1\" osisID=\"Gen.1\" sID=\"Gen.1\"/>",
        concat!(
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv1\"/><div sID=\"s1\" type=\"section\"/>",
            "<title>The Creation</title><div sID=\"p1\" type=\"x-p\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv1\"/>In the beginning God created.",
        ),
        "And the earth was without form.",
        concat!(
            "<div eID=\"p1\" type=\"x-p\"/><div eID=\"s1\" type=\"section\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv3\"/><div sID=\"s2\" type=\"section\"/>",
            "<title>The Light</title><div sID=\"p2\" type=\"x-p\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv3\"/>And God said, Let there be light.",
        ),
        "<chapter n=\"2\" osisID=\"Gen.2\" sID=\"Gen.2\"/>",
        concat!(
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv4\"/><div sID=\"s3\" type=\"section\"/>",
            "<title>The Seventh Day</title><div sID=\"p3\" type=\"x-p\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv4\"/>Thus the heavens were finished.",
        ),
        concat!(
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv5\"/><div sID=\"s4\" type=\"section\"/>",
            "<title>Man and Woman</title><div sID=\"p4\" type=\"x-p\"/>",
            "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv5\"/>And on the seventh day.",
        ),
    ];

    #[test]
    fn section_headings_are_told_from_chapter_summaries() {
        assert!(!prints_chapter_summaries(&[slots(SECTIONS)]));
        assert!(prints_chapter_summaries(&[slots(MARK_1)]));
        // A Bible with no headings at all has no summaries either.
        assert!(!prints_chapter_summaries(&[slots(&[
            "<div osisID=\"Gen\" sID=\"g\" type=\"book\"/>",
            "<chapter n=\"1\" osisID=\"Gen.1\" sID=\"Gen.1\"/>",
            "In the beginning.",
        ])]));
    }

    #[test]
    fn section_headings_stay_section_headings() {
        let books = convert_testament(&slots(SECTIONS), false);
        assert!(books[0].ends_with(concat!(
            "\\c 1\n\\s1 The Creation\n\\p\n\\v 1 In the beginning God created.\n",
            "\\v 2 And the earth was without form.\n",
            "\\s1 The Light\n\\p\n\\v 3 And God said, Let there be light.\n",
            "\\c 2\n\\s1 The Seventh Day\n\\p\n\\v 1 Thus the heavens were finished.\n",
            "\\s1 Man and Woman\n\\p\n\\v 2 And on the seventh day.\n",
        )));
    }

    #[test]
    fn a_summary_where_the_translation_starts_its_chapter_goes_there() {
        // Leviticus 6:8 in KJV numbering is where Swe1917's sixth chapter starts. Its summary
        // begins after verse 7's words, in verse 7's slot, and ends before verse 8. A line that
        // starts with a small letter and goes on from nothing is the verse's own words.
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"Lev\" sID=\"l\" type=\"book\"/>",
                "<chapter n=\"6\" osisID=\"Lev.6\" sID=\"Lev.6\"/><div sID=\"p\" type=\"x-p\"/>",
                "Om någon syndar, så att det bliver slut på",
                concat!(
                    "<div eID=\"a\" type=\"section\"/> <div sID=\"b\" type=\"section\"/> ",
                    "<title>edra syner.</title> När prästen bringar försoning.<div eID=\"p\" type=\"x-p\"/> ",
                    "<div sID=\"q\" type=\"x-p\"/><div eID=\"q\" type=\"x-p\"/> <div sID=\"c\" type=\"section\"/> ",
                    "<title>Tillägg till lagarna om brännoffer,</title> <div eID=\"c\" type=\"section\"/> ",
                    "<div sID=\"d\" type=\"section\"/> <title>spisoffer och syndoffer.</title>",
                ),
                concat!(
                    "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv446\"/><div sID=\"e\" type=\"section\"/> ",
                    "<title>Invigningsoffret.[1]</title> <div sID=\"r\" type=\"x-p\"/>",
                    "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv446\"/>Och Herren talade till Mose.",
                ),
                "Så sade han. <div sID=\"s\" type=\"x-p\"/>[1] Hebr. millúim.",
            ]),
            true,
        );
        assert!(books[0].ends_with(concat!(
            "\\c 6\n\\p\n\\v 1 Om någon syndar, så att det bliver slut på edra syner.\n",
            "\\v 2 När prästen bringar försoning.\n",
            "\\cd Tillägg till lagarna om brännoffer, spisoffer och syndoffer. Invigningsoffret.\n",
            "\\p\n\\v 3 Och Herren talade till Mose.\\f + \\fr 6:3 \\ft Hebr. millúim.\\f*\n",
            "\\v 4 Så sade han.\n",
        )));
    }

    #[test]
    fn words_in_the_summarys_place_are_the_summary_or_the_verse() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"2Kgs\" sID=\"k\" type=\"book\"/>",
                "<chapter n=\"24\" osisID=\"2Kgs.24\" sID=\"2Kgs.24\"/>",
                "<div sID=\"p\" type=\"x-p\"/>Ty på grund av HERRENS vrede skedde det.",
                // Words before the chapter starts end the chapter before. A summary printed
                // without a heading is the words alone.
                concat!(
                    "till dess att han kastade dem bort. <div sID=\"q\" type=\"x-p\"/>",
                    "<chapter n=\"25\" osisID=\"2Kgs.25\" sID=\"2Kgs.25\"/> <title/> ",
                    "<div sID=\"r\" type=\"x-p\"/> Jerusalems förstöring.<div eID=\"r\" type=\"x-p\"/>",
                ),
                // Words after a finished summary are the verse, begun early.
                concat!(
                    "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv1\"/><div sID=\"s\" type=\"section\"/> ",
                    "<title>Gedalja.</title> <div sID=\"t\" type=\"x-p\"/> Och Sidkia avföll.",
                    "<div eID=\"t\" type=\"x-p\"/> <div sID=\"u\" type=\"x-p\"/>",
                    "<div type=\"x-milestone\" subType=\"x-preverse\" eID=\"pv1\"/>Då kom Nebukadnessar.",
                ),
            ]),
            true,
        );
        assert!(books[0].ends_with(concat!(
            "\\c 24\n\\p\n\\v 1 Ty på grund av HERRENS vrede skedde det. till dess att han kastade ",
            "dem bort.\n",
            "\\c 25\n\\cd Jerusalems förstöring. Gedalja.\n",
            "\\p\n\\v 1 Och Sidkia avföll.\n\\p\nDå kom Nebukadnessar.\n",
        )));
    }

    #[test]
    fn a_psalm_has_its_summary_before_its_title() {
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"Ps\" sID=\"p\" type=\"book\"/><milestone n=\"Psaltaren\" type=\"x-usfm-h\"/>",
                concat!(
                    "<title>Fjärde boken</title> <chapter n=\"90\" osisID=\"Ps.90\" sID=\"Ps.90\"/> ",
                    "<title>90 Psalmen Guds evighet och människans förgänglighet.</title> ",
                    "<div sID=\"a\" type=\"x-p\"/>",
                ),
                "En bön av gudsmannen Mose.<div eID=\"a\" type=\"x-p\"/> <div sID=\"b\" type=\"x-p\"/> Herre, du har varit vår tillflykt.",
            ]),
            true,
        );
        assert!(books[0].ends_with(concat!(
            "\\c 90\n\\s1 Fjärde boken\n\\cd Guds evighet och människans förgänglighet.\n",
            "\\d En bön av gudsmannen Mose.\n\\p\n\\v 1 Herre, du har varit vår tillflykt.\n",
        )));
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
        let books = convert_testament(
            &slots(&[
                "<div osisID=\"3Macc\" sID=\"m\" type=\"book\"/>",
                "<chapter osisID=\"3Macc.1\" sID=\"3Macc.1\"/>",
                "",
                "",
            ]),
            false,
        );
        assert!(books.is_empty());
    }
}

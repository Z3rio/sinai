//! Reads OpenBible.info's cross-references (`cross_references.txt`) into a module.
//!
//! The file is tab-separated, `From Verse`, `To Verse` and `Votes`, under a header line. A verse
//! is written as OSIS writes it (`Gen.1.1`), a passage as two (`Prov.8.22-Prov.8.30`). Most of
//! the links come from the public-domain Treasury of Scripture Knowledge, and readers' votes rank
//! them. Verses are numbered as the KJV numbers them, all but one (below).
//!
//! Cross References by OpenBible.info, CC BY 4.0.

use std::collections::BTreeMap;
use std::path::Path;

use bible_core::canon;
use bible_core::content::Reference;
use bible_core::module::{CrossReferenceWriter, ModuleInfo};

use crate::{Error, sword};

/// What was kept of the file, and what was not.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Summary {
    /// The links written.
    pub links: usize,
    /// The links readers voted down, or not at all, left out.
    pub unwanted: usize,
}

/// A verse: its book's place in the canon, its book, chapter and verse.
type Verse = (u16, &'static str, u16, u16);

/// Builds the module at `out` from the text of `cross_references.txt`.
pub fn import(text: &str, out: &Path, info: &ModuleInfo) -> Result<Summary, Error> {
    let mut links: BTreeMap<(Verse, String), (Reference, u32)> = BTreeMap::new();
    let mut unwanted = 0;
    for (number, line) in text.lines().enumerate() {
        if number == 0 || line.trim().is_empty() {
            continue;
        }
        let wrong = || {
            Error::Damaged(format!(
                "line {} is not a cross-reference: {line}",
                number + 1
            ))
        };
        let mut fields = line.split('\t');
        let (Some(from), Some(to), Some(votes)) = (fields.next(), fields.next(), fields.next())
        else {
            return Err(wrong());
        };
        let votes: i64 = votes.trim().parse().map_err(|_| wrong())?;
        let Ok(votes @ 1..) = u32::try_from(votes) else {
            unwanted += 1;
            continue;
        };
        let from = verse(from).ok_or_else(wrong)?;
        let to = passage(to).ok_or_else(wrong)?;
        // Where a verse links to one passage twice (3 John 1:14 and 1:15, now one), keep the
        // better ranked.
        let kept = links.entry((from, to.to_string())).or_insert((to, votes));
        kept.1 = kept.1.max(votes);
    }

    let mut writer = CrossReferenceWriter::create(out, info)?;
    let mut book = "";
    for (((_, code, chapter, verse), _), (to, votes)) in &links {
        if *code != book {
            book = code;
            writer.add_book(code, osis_name(code))?;
        }
        writer.add(code, *chapter, *verse, to, *votes)?;
    }
    writer.finish()?;
    Ok(Summary {
        links: links.len(),
        unwanted,
    })
}

/// A verse written as OSIS writes it: `Gen.1.1`.
pub(crate) fn verse(text: &str) -> Option<Verse> {
    let mut parts = text.trim().split('.');
    let (name, chapter, verse) = (parts.next()?, parts.next()?, parts.next()?);
    if parts.next().is_some() {
        return None;
    }
    let code = sword::BOOKS
        .iter()
        .find(|(osis, _)| *osis == name)
        .map(|(_, code)| *code)?;
    let entry = canon::lookup(code)?;
    let (chapter, mut verse) = (chapter.parse().ok()?, verse.parse().ok()?);
    // English Bibles after the KJV split its 3 John 1:14 in two; the KJV has no verse 15.
    if (code, chapter, verse) == ("3JN", 1, 15) {
        verse = 14;
    }
    Some((entry.position, entry.code, chapter, verse))
}

/// A passage: one verse, or two joined by `-`. A passage that runs on into the next book (the
/// decree of Cyrus, which ends Second Chronicles and begins Ezra) is cut to its first verse, as
/// a reference stays in one book.
pub(crate) fn passage(text: &str) -> Option<Reference> {
    let (first, last) = text.split_once('-').unwrap_or((text, text));
    let (_, book, chapter, verse) = self::verse(first)?;
    let (_, end_book, end_chapter, end_verse) = self::verse(last)?;
    let (end_chapter, end_verse) =
        if end_book == book && (end_chapter, end_verse) >= (chapter, verse) {
            (end_chapter, end_verse)
        } else {
            (chapter, verse)
        };
    Some(Reference {
        book: book.to_owned(),
        chapter,
        verse,
        end_chapter,
        end_verse,
    })
}

/// The name OSIS gives a book, which is all the file calls it.
fn osis_name(code: &str) -> &'static str {
    sword::BOOKS
        .iter()
        .find(|(_, usfm)| *usfm == code)
        .map_or("", |(osis, _)| osis)
}

#[cfg(test)]
mod tests {
    use bible_core::module::CrossReferences;
    use tempfile::TempDir;

    use super::*;

    const FILE: &str = "From Verse\tTo Verse\tVotes\t#www.openbible.info CC-BY 2026-12-21
Gen.1.1\tJer.51.15\t92
Gen.1.1\tProv.8.22-Prov.8.30\t79
Gen.1.1\tHeb.1.10\t195
Gen.1.1\tRom.1.19-Rom.1.20\t0
Gen.1.2\tJob.26.13\t-3
Isa.44.28\t2Chr.36.22-Ezra.1.3\t13
3John.1.14\tJohn.10.3\t4
3John.1.15\tJohn.10.3\t9
";

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "cross-references".into(),
            name: "Cross-references".into(),
            abbreviation: "OpenBible".into(),
            language: "zxx".into(),
            license: "CC BY 4.0".into(),
            source: None,
        }
    }

    fn links(module: &CrossReferences, book: &str, chapter: u16) -> Vec<(u16, String, u32)> {
        module
            .chapter(book, chapter)
            .unwrap()
            .into_iter()
            .map(|link| (link.verse, link.to.to_string(), link.votes))
            .collect()
    }

    #[test]
    fn reads_the_links_readers_found_useful() {
        let dir = TempDir::new().unwrap();
        let out = dir.path().join("cross-references.sqlite");
        let summary = import(FILE, &out, &info()).unwrap();
        assert_eq!(
            summary,
            Summary {
                links: 5,
                unwanted: 2
            }
        );

        let module = CrossReferences::open(&out).unwrap();
        assert_eq!(
            links(&module, "GEN", 1),
            [
                (1, "HEB 1:10".into(), 195),
                (1, "JER 51:15".into(), 92),
                (1, "PRO 8:22-30".into(), 79),
            ]
        );
        // Into the next book: only the first verse.
        assert_eq!(links(&module, "ISA", 44), [(28, "2CH 36:22".into(), 13)]);
        // 3 John 1:15 is the KJV's 1:14, and one link stays, ranked the higher.
        assert_eq!(links(&module, "3JN", 1), [(14, "JHN 10:3".into(), 9)]);
    }

    #[test]
    fn a_line_it_cannot_read_is_an_error() {
        let dir = TempDir::new().unwrap();
        let out = dir.path().join("cross-references.sqlite");
        let file = "From Verse\tTo Verse\tVotes\nGen.1.1\tNowhere.1.1\t5\n";
        assert!(matches!(
            import(file, &out, &info()),
            Err(Error::Damaged(_))
        ));
    }
}

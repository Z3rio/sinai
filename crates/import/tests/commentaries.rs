//! Imports the two commentaries kept in `data/sources` and checks the result against what they
//! are known to say, so a change to the importer that damages real entries is caught.

#![allow(
    clippy::unwrap_used,
    reason = "a test should stop at the first thing that is not as expected"
)]

use std::path::PathBuf;
use std::sync::OnceLock;

use bible_core::content::{Mark, Node, plain_text};
use bible_core::module::{Commentary, Entry, ModuleInfo};
use bible_import::{CommentarySummary, import_sword_commentary};
use tempfile::TempDir;

struct Imported {
    _dir: TempDir,
    path: PathBuf,
    summary: CommentarySummary,
}

fn import(folder: &str, id: &str) -> Imported {
    let source = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../data/sources/sword-commentaries")
        .join(folder);
    let dir = TempDir::new().unwrap();
    let path = dir.path().join(format!("{id}.sqlite"));
    let info = ModuleInfo {
        id: id.into(),
        name: folder.into(),
        abbreviation: folder.into(),
        language: "en".into(),
        license: "Public Domain".into(),
        source: None,
    };
    let summary = import_sword_commentary(&source, &path, &info).unwrap();
    Imported {
        _dir: dir,
        path,
        summary,
    }
}

/// Matthew Henry's Concise (zCom), imported once and shared between tests.
fn mhcc() -> &'static Imported {
    static IMPORTED: OnceLock<Imported> = OnceLock::new();
    IMPORTED.get_or_init(|| import("MHCC", "mhcc"))
}

/// Jamieson-Fausset-Brown (zCom4), imported once and shared between tests.
fn jfb() -> &'static Imported {
    static IMPORTED: OnceLock<Imported> = OnceLock::new();
    IMPORTED.get_or_init(|| import("JFB", "jfb"))
}

fn range(entry: &Entry) -> (u16, u16, u16, u16) {
    (
        entry.chapter,
        entry.verse,
        entry.end_chapter,
        entry.end_verse,
    )
}

#[test]
fn matthew_henry_covers_the_whole_bible() {
    let summary = &mhcc().summary;
    assert_eq!(summary.books, 66);
    assert!(summary.entries > 4_000, "{} entries", summary.entries);
    let commentary = Commentary::open(&mhcc().path).unwrap();
    let books = commentary.books().unwrap();
    assert_eq!(
        books.first().map(|book| book.name.as_str()),
        Some("Genesis")
    );
    assert_eq!(books.last().map(|book| book.code.as_str()), Some("REV"));
}

#[test]
fn what_matthew_henry_says_on_genesis_1_1() {
    let commentary = Commentary::open(&mhcc().path).unwrap();
    let found = commentary.covering("GEN", 1, 1).unwrap();
    assert_eq!(found.len(), 1);
    let entry = &found[0];
    // One entry over two verses, stored once and linked: the same entry for verse 2.
    assert_eq!(range(entry), (1, 1, 1, 2));
    assert_eq!(commentary.covering("GEN", 1, 2).unwrap(), found);
    let text = plain_text(&entry.nodes);
    assert!(
        text.starts_with(
            "The first verse of the Bible gives us a satisfying and useful account of the \
             origin of the earth and the heavens."
        ),
        "{text}"
    );
    // The label "Verses 1-2" that opens it in the module is left to the entry's place.
    assert!(!text.contains("Verses 1-2"));
}

#[test]
fn a_range_entry_appears_once_in_its_chapter() {
    let commentary = Commentary::open(&mhcc().path).unwrap();
    let chapter = commentary.chapter("GEN", 1).unwrap();
    let light: Vec<&Entry> = chapter
        .iter()
        .filter(|entry| plain_text(&entry.nodes).contains("God said, Let there be light"))
        .collect();
    assert_eq!(light.len(), 1);
    assert_eq!(range(light[0]), (1, 3, 1, 5));

    // The chapter opens with its introduction, verse 0: the book's introduction and the
    // chapter's outline, split off from the entry on the first verses.
    let introduction = &chapter[0];
    assert_eq!((introduction.chapter, introduction.verse), (1, 0));
    let text = plain_text(&introduction.nodes);
    assert!(
        text.starts_with("Genesis is a name taken from the Greek"),
        "{text}"
    );
    assert!(
        text.contains("God creates heaven and earth. (1-2)"),
        "{text}"
    );
    assert!(
        introduction.nodes.iter().any(
            |node| matches!(node, Node::Heading(heading) if heading.text == "Chapter Outline")
        )
    );
    // Then the entries in order, each starting where the one before ended.
    let starts: Vec<u16> = chapter.iter().map(|entry| entry.verse).collect();
    assert_eq!(starts, [0, 1, 3, 6, 14, 20, 26, 29, 31]);
}

#[test]
fn entries_carry_no_markup() {
    for imported in [mhcc(), jfb()] {
        let commentary = Commentary::open(&imported.path).unwrap();
        for book in commentary.books().unwrap() {
            for chapter in &book.chapters {
                for entry in commentary.chapter(&book.code, *chapter).unwrap() {
                    let text = plain_text(&entry.nodes);
                    assert!(
                        !text.contains(['<', '>']) && !text.contains("&amp;"),
                        "{} {}:{} still has markup: {text}",
                        book.code,
                        entry.chapter,
                        entry.verse,
                    );
                    assert!(!text.is_empty());
                }
            }
        }
    }
}

#[test]
fn jamieson_fausset_brown_keeps_long_entries_bold_words_and_references() {
    let commentary = Commentary::open(&jfb().path).unwrap();
    // The introduction to the Pentateuch is over 64 KB, more than a 10-byte record can hold.
    let chapter = commentary.chapter("GEN", 1).unwrap();
    let introduction = plain_text(&chapter[0].nodes);
    assert!(introduction.len() > 65_536, "{} bytes", introduction.len());
    assert!(introduction.contains("The Pentateuch, the name by which"));

    let verse_2 = &commentary.covering("GEN", 1, 2).unwrap()[0];
    assert_eq!(range(verse_2), (1, 2, 1, 2));
    assert!(matches!(
        &verse_2.nodes[0],
        Node::Text(run) if run.text == "2. the earth was without form and void--"
            && run.marks == [Mark::Bold]
    ));
    let reference = verse_2
        .nodes
        .iter()
        .find_map(|node| match node {
            Node::Text(run) => run.reference.as_ref().map(|to| (run.text.as_str(), to)),
            _ => None,
        })
        .unwrap();
    assert_eq!(reference.0, "Is 34:11");
    assert_eq!(reference.1.to_string(), "ISA 34:11");

    // A section title that comes before a verse stays at the top of its entry.
    let verse_3 = &commentary.covering("GEN", 1, 3).unwrap()[0];
    assert!(matches!(
        &verse_3.nodes[0],
        Node::Heading(heading) if heading.text.starts_with("Ge 1:3-5. The First Day.")
    ));
}

#[test]
fn what_cannot_be_kept_is_listed() {
    let dropped = |imported: &Imported| -> Vec<String> {
        imported
            .summary
            .dropped
            .iter()
            .map(|(what, _)| what.clone())
            .collect()
    };
    assert_eq!(dropped(mhcc()), ["table (each row kept as a paragraph)"]);
    assert!(
        dropped(jfb()).contains(&"reference inside a title (words kept, link left out)".into())
    );
}

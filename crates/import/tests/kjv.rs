//! Imports the King James Version kept in `data/sources` and checks the result against verses
//! everyone knows, so a change to the importer that damages real text is caught.

#![allow(
    clippy::unwrap_used,
    reason = "a test should stop at the first thing that is not as expected"
)]

use std::path::PathBuf;
use std::sync::OnceLock;

use bible_core::canon::BookGroup;
use bible_core::content::{BreakKind, Mark, Node, plain_text};
use bible_core::module::{Module, ModuleInfo};
use bible_core::search::SearchIndex;
use bible_import::{Summary, import_usfm_dir};
use tempfile::TempDir;

struct Imported {
    _dir: TempDir,
    path: PathBuf,
    summary: Summary,
}

/// Imports once and shares the module between tests: the whole Bible takes a moment.
fn imported() -> &'static Imported {
    static IMPORTED: OnceLock<Imported> = OnceLock::new();
    IMPORTED.get_or_init(|| {
        let source =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../data/sources/eng-kjv/usfm");
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("kjv.sqlite");
        let info = ModuleInfo {
            id: "kjv".into(),
            name: "King James Version".into(),
            abbreviation: "KJV".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        };
        let summary = import_usfm_dir(&source, &path, &info, true).unwrap();
        Imported {
            _dir: dir,
            path,
            summary,
        }
    })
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
fn has_every_book_and_verse_of_the_protestant_canon() {
    let module = Module::open(&imported().path).unwrap();
    let books = module.books().unwrap();

    let count = |group| books.iter().filter(|book| book.group == group).count();
    assert_eq!(count(BookGroup::OldTestament), 39);
    assert_eq!(count(BookGroup::NewTestament), 27);

    // The King James Version has 31,102 verses in its 66 books.
    let mut verses = 0;
    for book in books.iter().filter(|b| b.group != BookGroup::Deuterocanon) {
        for chapter in &book.chapters {
            verses += module.chapter(&book.code, *chapter).unwrap().verses.len();
        }
    }
    assert_eq!(verses, 31_102);

    let psalms = books.iter().find(|book| book.code == "PSA").unwrap();
    assert_eq!(psalms.name, "Psalms");
    assert_eq!(psalms.chapters, (1..=150).collect::<Vec<u16>>());
}

#[test]
fn a_book_that_starts_late_lists_its_real_chapters() {
    let module = Module::open(&imported().path).unwrap();
    let books = module.books().unwrap();

    // The Greek additions to Esther pick up where the Hebrew book ends, at chapter 10.
    let additions = books.iter().find(|book| book.code == "ESG").unwrap();
    assert_eq!(additions.chapters.first(), Some(&10));
}

#[test]
fn only_the_preface_is_left_out() {
    assert_eq!(imported().summary.skipped, vec!["00-FRTeng-kjv.usfm"]);
}

#[test]
fn well_known_verses_read_correctly() {
    let module = Module::open(&imported().path).unwrap();
    let read = |book, chapter, number| plain_text(&verse(&module, book, chapter, number));

    assert_eq!(
        read("GEN", 1, 1),
        "In the beginning God created the heaven and the earth."
    );
    assert_eq!(
        read("PSA", 23, 1),
        "The LORD is my shepherd; I shall not want."
    );
    assert_eq!(
        read("JHN", 3, 16),
        "For God so loved the world, that he gave his only begotten Son, that whosoever \
         believeth in him should not perish, but have everlasting life."
    );
    assert_eq!(read("JHN", 11, 35), "Jesus wept.");
    assert_eq!(
        read("REV", 22, 21),
        "The grace of our Lord Jesus Christ be with you all. Amen."
    );
}

#[test]
fn the_text_keeps_its_annotations() {
    let module = Module::open(&imported().path).unwrap();

    let has_strong = |nodes: &[Node], number: &str| {
        nodes.iter().any(|node| {
            matches!(node, Node::Text(run) if run.strong.iter().any(|strong| strong == number))
        })
    };
    let has_mark = |nodes: &[Node], mark: Mark| {
        nodes
            .iter()
            .any(|node| matches!(node, Node::Text(run) if run.marks.contains(&mark)))
    };

    let john_1_1 = verse(&module, "JHN", 1, 1);
    assert!(
        has_strong(&john_1_1, "G3056"),
        "logos is tagged in John 1:1"
    );
    assert!(
        matches!(john_1_1.first(), Some(Node::Break(b)) if b.kind == BreakKind::Paragraph),
        "John 1 opens with a paragraph"
    );

    assert!(has_mark(&verse(&module, "PSA", 23, 1), Mark::DivineName));
    assert!(has_mark(&verse(&module, "JHN", 3, 16), Mark::WordsOfJesus));
    assert!(has_mark(&verse(&module, "JHN", 1, 6), Mark::Added));
}

#[test]
fn no_markup_leaks_into_the_text() {
    let module = Module::open(&imported().path).unwrap();
    for book in module.books().unwrap() {
        for chapter in &book.chapters {
            for verse in module.chapter(&book.code, *chapter).unwrap().verses {
                let text = plain_text(&verse.nodes);
                assert!(
                    !text.contains(['\\', '|', '¶']) && !text.contains("strong="),
                    "{} {chapter}:{} still has markup: {text}",
                    book.code,
                    verse.number
                );
                assert!(!text.is_empty());
            }
        }
    }
}

#[test]
fn search_finds_verses_everyone_knows() {
    let module = Module::open(&imported().path).unwrap();
    let index = SearchIndex::build(&module).unwrap();
    let places = |query: &str| -> Vec<String> {
        index
            .search(&module, query, 0, 1000)
            .unwrap()
            .verses
            .iter()
            .map(|found| format!("{} {}:{}", found.book, found.chapter, found.verse))
            .collect()
    };

    assert_eq!(places(r#""the LORD is my shepherd""#), ["PSA 23:1"]);
    assert!(places(r#""only begotten Son""#).contains(&"JHN 3:16".to_owned()));
    assert_eq!(places(r#""Jesus wept""#), ["JHN 11:35"]);
    // The divine name is written LORD in the text and found however it is typed.
    assert_eq!(places("lord").len(), places("LORD").len());
    // A word's beginning finds more than the word alone.
    assert!(places("shepherd*").len() > places("shepherd").len());
    // The Apocrypha is searched too, after the New Testament.
    assert_eq!(places("Tobit").first().map(String::as_str), Some("TOB 1:1"));
}

/// The files' misprints are put right from `corrections.tsv`.
#[test]
fn the_apocrypha_reads_as_it_was_printed() {
    let module = Module::open(&imported().path).unwrap();
    let text = |book, chapter, number| plain_text(&verse(&module, book, chapter, number));
    assert!(text("SIR", 5, 1).starts_with("Set not thy heart upon thy goods;"));
    assert!(text("1MA", 11, 2).contains("into Syria in peaceable manner"));
    assert!(text("SUS", 1, 26).contains("at a privy door"));
}

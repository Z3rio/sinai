//! Module files: one `SQLite` database per Bible translation or commentary.
//!
//! [`ModuleWriter`] builds a Bible and [`Module`] reads one; [`CommentaryWriter`] and
//! [`Commentary`] do the same for a commentary, and [`GuideWriter`] and [`Guides`] for a guide to
//! the chapters. The layout of the file is described in `docs/module-format.md`.

mod commentary;
mod cross_references;
mod guide;
mod lexicon;
mod reader;
mod schema;
mod stored;
mod topics;
mod writer;

use serde::{Deserialize, Serialize};

use crate::canon::BookGroup;
use crate::content::{HeadingKind, Node};

pub use commentary::{Commentary, CommentaryWriter, Entry, OutlinePart};
pub use cross_references::{CrossReference, CrossReferenceWriter, CrossReferences};
pub use guide::{Guide, GuideWriter, Guides};
pub use lexicon::{Lexicon, LexiconEntry, LexiconWriter, is_strong_number};
pub use reader::{Module, WordUse, kind_of};
pub(crate) use schema::APPLICATION_ID;
pub use schema::FORMAT_VERSION;
pub use topics::{
    PickedTopic, Topic, TopicGroup, TopicLine, TopicMention, TopicWords, TopicWriter, Topics,
};
pub use writer::ModuleWriter;

/// What a module holds.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    /// The text of a Bible translation, verse by verse.
    Bible,
    /// A commentary: entries on passages, each covering one verse or several.
    Commentary,
    /// A guide to the chapters: a short explanation of each, written for the reader.
    Guide,
    /// Cross-references: for each verse, other passages on the same thing.
    CrossReferences,
    /// A lexicon: the Hebrew, Aramaic or Greek word behind each Strong's number.
    Lexicon,
    /// A topical index: what the Bible says on each of many things, with the passages.
    Topics,
    /// A study module, such as the people and places the text names (`crate::study`).
    Study,
}

impl Kind {
    /// The name the module's `kind` setting gives it.
    pub fn name(self) -> &'static str {
        match self {
            Self::Bible => "bible",
            Self::Commentary => "commentary",
            Self::Guide => "guide",
            Self::CrossReferences => "cross_references",
            Self::Lexicon => "lexicon",
            Self::Topics => "topics",
            Self::Study => crate::study::KIND,
        }
    }
}

/// What a module says about itself.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ModuleInfo {
    /// Short identifier, unique among installed modules, such as `kjv`.
    pub id: String,
    /// Full name, such as "King James Version".
    pub name: String,
    /// Abbreviation shown in tight spaces, such as "KJV".
    pub abbreviation: String,
    /// Language of the text as a BCP 47 tag, such as `en` or `sv`.
    pub language: String,
    /// Licence the text is distributed under, such as "Public Domain".
    pub license: String,
    /// Where the text came from, if known.
    pub source: Option<String>,
}

/// A book as it appears in one module.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Book {
    /// The USFM book code, such as `JHN`.
    pub code: String,
    /// The book's name in the module's own language.
    pub name: String,
    /// The part of the canon the book belongs to.
    pub group: BookGroup,
    /// The chapter numbers the module has for this book, in ascending order and never empty.
    /// Not every book starts at chapter 1: the Greek additions to Esther begin at chapter 10.
    pub chapters: Vec<u16>,
}

/// How long one chapter of a module is, in verses.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChapterLength {
    /// The USFM book code.
    pub book: String,
    /// The chapter number.
    pub chapter: u16,
    /// How many verses the module has in it.
    pub verses: u16,
}

/// One verse of a chapter.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Verse {
    /// The verse number.
    pub number: u16,
    /// What the verse is made of.
    pub nodes: Vec<Node>,
}

/// A whole chapter, ready to display.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Chapter {
    /// The USFM book code.
    pub book: String,
    /// The chapter number.
    pub chapter: u16,
    /// The verses in order.
    pub verses: Vec<Verse>,
}

impl Chapter {
    /// Whether any verse has a section heading of its own.
    pub fn has_section_headings(&self) -> bool {
        self.verses
            .iter()
            .flat_map(|verse| &verse.nodes)
            .any(is_section_heading)
    }

    /// Takes the section headings of the same chapter in another translation, `from`, for a
    /// chapter that has none of its own (the KJV has none; the Berean Standard Bible has about
    /// 3,000). Each goes at the head of the verse with the same number, as headings stand in
    /// `from`. The interface starts a new paragraph under a heading, and leaves the headings out
    /// when the reader hides them, so the text keeps its own paragraphs then. Returns whether
    /// any heading was taken.
    pub fn borrow_headings(&mut self, from: &Chapter) -> bool {
        if self.has_section_headings() {
            return false;
        }
        let mut borrowed = false;
        for lender in &from.verses {
            let headings: Vec<Node> = lender
                .nodes
                .iter()
                .take_while(|node| matches!(node, Node::Heading(_)))
                .filter(|node| is_section_heading(node))
                .cloned()
                .collect();
            let Some(verse) = self
                .verses
                .iter_mut()
                .find(|verse| verse.number == lender.number)
            else {
                continue;
            };
            if headings.is_empty() {
                continue;
            }
            let mut nodes = headings;
            nodes.append(&mut verse.nodes);
            verse.nodes = nodes;
            borrowed = true;
        }
        borrowed
    }
}

fn is_section_heading(node: &Node) -> bool {
    matches!(node, Node::Heading(heading) if heading.heading == HeadingKind::Section)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::Heading;

    fn heading(kind: HeadingKind, text: &str) -> Node {
        Node::Heading(Heading {
            heading: kind,
            text: text.into(),
        })
    }

    fn chapter(verses: Vec<Vec<Node>>) -> Chapter {
        Chapter {
            book: "MAT".into(),
            chapter: 4,
            verses: verses
                .into_iter()
                .zip(1..)
                .map(|(nodes, number)| Verse { number, nodes })
                .collect(),
        }
    }

    #[test]
    fn a_chapter_without_headings_takes_another_translations_at_the_same_verses() {
        let mut kjv = chapter(vec![
            vec![Node::paragraph(), Node::text("Then was Jesus led up.")],
            vec![Node::text("And when he had fasted.")],
            vec![
                heading(HeadingKind::Title, "A Psalm."),
                Node::text("The LORD."),
            ],
        ]);
        let bsb = chapter(vec![
            vec![
                heading(HeadingKind::Section, "The Temptation of Jesus"),
                Node::paragraph(),
                Node::text("Then Jesus was led."),
            ],
            vec![
                heading(HeadingKind::Section, "Fasting"),
                Node::text("After fasting."),
                heading(HeadingKind::Section, "Not at the head"),
            ],
            vec![
                heading(HeadingKind::Section, "The Shepherd"),
                heading(HeadingKind::Title, "A Psalm of David."),
                Node::text("The LORD."),
            ],
        ]);

        assert!(kjv.borrow_headings(&bsb));
        assert_eq!(
            kjv.verses[0].nodes,
            vec![
                heading(HeadingKind::Section, "The Temptation of Jesus"),
                Node::paragraph(),
                Node::text("Then was Jesus led up."),
            ]
        );
        assert_eq!(
            kjv.verses[1].nodes,
            vec![
                heading(HeadingKind::Section, "Fasting"),
                Node::text("And when he had fasted."),
            ]
        );
        // Only section headings are taken: a psalm's title is the translation's own.
        assert_eq!(
            kjv.verses[2].nodes,
            vec![
                heading(HeadingKind::Section, "The Shepherd"),
                heading(HeadingKind::Title, "A Psalm."),
                Node::text("The LORD."),
            ]
        );
    }

    #[test]
    fn a_chapter_with_headings_of_its_own_keeps_them_alone() {
        let own = vec![
            heading(HeadingKind::Section, "ALEPH."),
            Node::text("Blessed."),
        ];
        let mut kjv = chapter(vec![own.clone()]);
        let bsb = chapter(vec![vec![
            heading(HeadingKind::Section, "Aleph"),
            Node::text("x"),
        ]]);
        assert!(!kjv.borrow_headings(&bsb));
        assert_eq!(kjv.verses[0].nodes, own);
    }
}

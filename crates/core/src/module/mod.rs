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
mod writer;

use serde::{Deserialize, Serialize};

use crate::canon::BookGroup;
use crate::content::Node;

pub use commentary::{Commentary, CommentaryWriter, Entry, OutlinePart};
pub use cross_references::{CrossReference, CrossReferenceWriter, CrossReferences};
pub use guide::{Guide, GuideWriter, Guides};
pub use lexicon::{Lexicon, LexiconEntry, LexiconWriter, is_strong_number};
pub use reader::{Module, kind_of};
pub(crate) use schema::APPLICATION_ID;
pub use schema::FORMAT_VERSION;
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

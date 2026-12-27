//! The content model: what a verse is made of.
//!
//! A verse is a flat list of [`Node`]s. Text carries its own spacing, so joining the text nodes
//! of a verse gives its plain reading. Structure that a printed Bible shows with layout, such as
//! a new paragraph or a line of poetry, is a [`Break`] placed where the layout changes.
//!
//! Interfaces receive nodes as JSON, where each kind is told apart by its key. (Module files
//! write the same nodes in a shorter form; see `module::stored`.)
//!
//! ```json
//! [
//!   {"break": "paragraph"},
//!   {"text": "In", "strong": ["G1722"]},
//!   {"text": " the "},
//!   {"text": "was", "marks": ["added"]},
//!   {"note": "Or, the Word."}
//! ]
//! ```

use serde::{Deserialize, Serialize};

/// One piece of a verse.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Node {
    /// A run of text.
    Text(Text),
    /// A change of layout before the text that follows.
    Break(Break),
    /// A heading that sits above the text that follows.
    Heading(Heading),
    /// A translator's footnote attached at this point.
    Note(Note),
}

/// The words in a verse's text, without its headings and notes, as the interface counts them to
/// say how long a chapter takes (`wordsIn` in `apps/desktop/src/today.ts`): change them together,
/// and their tests, which count the same pieces. A word is a piece between spaces with a letter
/// or a digit in it: a full stop that stands as a run of text of its own, after a word tagged
/// with its Strong's number, is none.
pub fn words(nodes: &[Node]) -> u32 {
    let count: usize = nodes
        .iter()
        .map(|node| match node {
            Node::Text(text) => text
                .text
                .split_whitespace()
                .filter(|piece| piece.chars().any(char::is_alphanumeric))
                .count(),
            Node::Break(_) | Node::Heading(_) | Node::Note(_) => 0,
        })
        .sum();
    u32::try_from(count).unwrap_or(u32::MAX)
}

/// A run of text with optional annotations.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Text {
    /// The characters to show, including any spaces and punctuation.
    pub text: String,
    /// Strong's numbers for the original word or words behind this text, such as `G3056`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub strong: Vec<String>,
    /// How the text should be set apart.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub marks: Vec<Mark>,
    /// The passage this text refers to, for a reference that goes there, as in a commentary.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reference: Option<Reference>,
}

/// A way a run of text is set apart from its surroundings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Mark {
    /// Words supplied by the translators, traditionally printed in italics.
    Added,
    /// The divine name, traditionally printed in small capitals (LORD).
    DivineName,
    /// Words spoken by Jesus, printed in red in red-letter editions.
    WordsOfJesus,
    /// Words left in their original language, such as "Eli, Eli, lama sabachthani".
    Foreign,
    /// Printed in italics for emphasis or as a title, as in a commentary.
    Italic,
    /// Printed in bold, as a commentary prints the words it is about to explain.
    Bold,
}

/// A passage of the Bible: from one verse to another, in one book.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Reference {
    /// The USFM book code.
    pub book: String,
    /// The chapter of the first verse.
    pub chapter: u16,
    /// The first verse.
    pub verse: u16,
    /// The chapter of the last verse.
    pub end_chapter: u16,
    /// The last verse. The same as `verse` for a single verse.
    pub end_verse: u16,
}

impl std::fmt::Display for Reference {
    /// `GEN 1:3`, `GEN 1:3-5` or `GEN 1:31-2:3`, the form a module stores.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{} {}:{}", self.book, self.chapter, self.verse)?;
        if self.end_chapter != self.chapter {
            write!(f, "-{}:{}", self.end_chapter, self.end_verse)
        } else if self.end_verse != self.verse {
            write!(f, "-{}", self.end_verse)
        } else {
            Ok(())
        }
    }
}

impl std::str::FromStr for Reference {
    type Err = String;

    /// Reads the form [`Reference`] is displayed in.
    fn from_str(text: &str) -> Result<Self, String> {
        let wrong = || format!("{text:?} is not a reference such as GEN 1:3-5");
        let (book, place) = text.split_once(' ').ok_or_else(wrong)?;
        let (first, last) = place.split_once('-').unwrap_or((place, ""));
        let (chapter, verse) = first.split_once(':').ok_or_else(wrong)?;
        let number = |digits: &str| digits.parse::<u16>().map_err(|_| wrong());
        let (chapter, verse) = (number(chapter)?, number(verse)?);
        let (end_chapter, end_verse) = match last.split_once(':') {
            _ if last.is_empty() => (chapter, verse),
            Some((end_chapter, end_verse)) => (number(end_chapter)?, number(end_verse)?),
            None => (chapter, number(last)?),
        };
        if book.is_empty() || (end_chapter, end_verse) < (chapter, verse) {
            return Err(wrong());
        }
        Ok(Self {
            book: book.to_owned(),
            chapter,
            verse,
            end_chapter,
            end_verse,
        })
    }
}

/// A change of layout.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Break {
    /// What kind of break this is.
    #[serde(rename = "break")]
    pub kind: BreakKind,
    /// Indentation level for a line of poetry, starting at 1. Absent for other breaks.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<u8>,
}

/// The kinds of layout change.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BreakKind {
    /// A new prose paragraph starts here.
    Paragraph,
    /// A new line of poetry starts here.
    Line,
    /// A blank line, as between stanzas.
    Blank,
}

/// A heading above the text.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Heading {
    /// What kind of heading this is.
    pub heading: HeadingKind,
    /// The words of the heading.
    pub text: String,
}

/// The kinds of heading.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum HeadingKind {
    /// An editorial section heading. Not part of the text itself.
    Section,
    /// A title that belongs to the text, such as the superscription of a psalm.
    Title,
    /// What a chapter is about, as some editions print it at the head of every chapter
    /// ("Johannes predikar och döper. Jesus döpes, frestas av djävulen …"). Not part of the text
    /// itself. It sits in the first verse of the chapter it describes, which is not always
    /// verse 1 when the translation divides its chapters differently from the versification.
    Summary,
}

/// A translator's footnote.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Note {
    /// The words of the footnote.
    pub note: String,
}

impl Node {
    /// A plain run of text with no annotations.
    pub fn text(text: impl Into<String>) -> Self {
        Self::Text(Text {
            text: text.into(),
            ..Text::default()
        })
    }

    /// The start of a new paragraph.
    pub fn paragraph() -> Self {
        Self::Break(Break {
            kind: BreakKind::Paragraph,
            level: None,
        })
    }

    /// The start of a line of poetry at the given indentation level.
    pub fn line(level: u8) -> Self {
        Self::Break(Break {
            kind: BreakKind::Line,
            level: Some(level),
        })
    }
}

/// Joins the text of a verse into its plain reading, with whitespace tidied.
///
/// Headings and footnotes are left out, because they are not part of the verse itself.
pub fn plain_text(nodes: &[Node]) -> String {
    let mut joined = String::new();
    for node in nodes {
        match node {
            Node::Text(run) => joined.push_str(&run.text),
            // A break separates words even when the source has no space around it.
            Node::Break(_) => joined.push(' '),
            Node::Heading(_) | Node::Note(_) => {}
        }
    }
    joined.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Vec<Node> {
        vec![
            Node::paragraph(),
            Node::Text(Text {
                text: "In".into(),
                strong: vec!["G1722".into()],
                ..Text::default()
            }),
            Node::text(" the beginning "),
            Node::Text(Text {
                text: "was".into(),
                marks: vec![Mark::Added],
                ..Text::default()
            }),
            Node::Note(Note {
                note: "Or, the Word.".into(),
            }),
            Node::line(2),
            Node::Heading(Heading {
                heading: HeadingKind::Title,
                text: "A Psalm of David.".into(),
            }),
        ]
    }

    /// The same pieces, counted the same, as `wordsIn` is tested with in
    /// `apps/desktop/src/today.test.ts`: a change to one list is a change to the other.
    #[test]
    fn a_word_has_a_letter_or_a_digit_in_it() {
        for (text, count) in [
            ("In the  beginning", 3),
            ("created", 1),
            (".", 0),
            (" , ", 0),
            ("; and", 1),
            ("heaven — and the earth .", 4),
            ("(and", 1),
            ("LORD’s", 1),
            ("“ ” … ¶", 0),
            ("40 days", 2),
            ("3:16", 1),
            ("på jorden är öde", 4),
            ("ἐν ἀρχῇ", 2),
            ("בְּרֵאשִׁית", 1),
            ("", 0),
        ] {
            assert_eq!(words(&[Node::text(text)]), count, "{text:?}");
        }
        // A tagged word and the full stop after it, as the King James Version is stored.
        assert_eq!(words(&sample()), 4);
        assert_eq!(words(&[Node::text("earth"), Node::text(".")]), 1);
    }

    #[test]
    fn stored_form_is_keyed_by_kind() {
        let json = serde_json::to_string(&sample()).unwrap();
        assert_eq!(
            json,
            concat!(
                r#"[{"break":"paragraph"},"#,
                r#"{"text":"In","strong":["G1722"]},"#,
                r#"{"text":" the beginning "},"#,
                r#"{"text":"was","marks":["added"]},"#,
                r#"{"note":"Or, the Word."},"#,
                r#"{"break":"line","level":2},"#,
                r#"{"heading":"title","text":"A Psalm of David."}]"#,
            )
        );
    }

    #[test]
    fn stored_form_reads_back_unchanged() {
        let nodes = sample();
        let json = serde_json::to_string(&nodes).unwrap();
        let back: Vec<Node> = serde_json::from_str(&json).unwrap();
        assert_eq!(back, nodes);
    }

    #[test]
    fn unknown_shapes_are_rejected() {
        assert!(serde_json::from_str::<Node>(r#"{"text":"a","colour":"red"}"#).is_err());
        assert!(serde_json::from_str::<Node>(r#"{"break":"sideways"}"#).is_err());
    }

    #[test]
    fn plain_text_keeps_words_and_drops_apparatus() {
        assert_eq!(plain_text(&sample()), "In the beginning was");
    }

    #[test]
    fn a_reference_goes_to_its_passage() {
        let node = Node::Text(Text {
            text: "Is 34:11".into(),
            marks: vec![Mark::Italic],
            reference: Some("ISA 34:11".parse().unwrap()),
            ..Text::default()
        });
        let json = serde_json::to_string(&node).unwrap();
        assert_eq!(
            json,
            concat!(
                r#"{"text":"Is 34:11","marks":["italic"],"reference":{"book":"ISA","#,
                r#""chapter":34,"verse":11,"end_chapter":34,"end_verse":11}}"#
            )
        );
        assert_eq!(serde_json::from_str::<Node>(&json).unwrap(), node);
    }

    #[test]
    fn a_reference_is_written_as_short_as_it_can_be() {
        for text in ["GEN 1:3", "GEN 1:3-5", "GEN 1:31-2:3"] {
            assert_eq!(text.parse::<Reference>().unwrap().to_string(), text);
        }
        for wrong in [
            "GEN",
            "GEN 1",
            "GEN 1:5-3",
            "GEN 2:1-1:9",
            "GEN a:1",
            " 1:1",
        ] {
            assert!(wrong.parse::<Reference>().is_err(), "{wrong}");
        }
    }

    #[test]
    fn a_chapter_summary_is_a_heading_of_its_own_kind() {
        let summary = Node::Heading(Heading {
            heading: HeadingKind::Summary,
            text: "Syndafallet.".into(),
        });
        let json = serde_json::to_string(&summary).unwrap();
        assert_eq!(json, r#"{"heading":"summary","text":"Syndafallet."}"#);
        assert_eq!(serde_json::from_str::<Node>(&json).unwrap(), summary);
        assert_eq!(plain_text(&[summary, Node::text("Men ormen")]), "Men ormen");
    }

    #[test]
    fn plain_text_separates_poetry_lines() {
        let nodes = vec![
            Node::line(1),
            Node::text("The LORD is my shepherd;"),
            Node::line(1),
            Node::text("I shall not want."),
        ];
        assert_eq!(
            plain_text(&nodes),
            "The LORD is my shepherd; I shall not want."
        );
    }
}

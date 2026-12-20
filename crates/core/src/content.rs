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
                marks: vec![],
            }),
            Node::text(" the beginning "),
            Node::Text(Text {
                text: "was".into(),
                strong: vec![],
                marks: vec![Mark::Added],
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

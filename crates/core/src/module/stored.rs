//! How verse content is written inside a module file.
//!
//! A verse with Strong's numbers is mostly annotation, so the stored form is kept short: plain
//! text is a bare string and everything else uses one-letter keys. This is only the form on
//! disk. Interfaces receive [`Node`]s in their longer, self-describing form.
//!
//! ```json
//! [
//!   {"b": "paragraph"},
//!   {"t": "In", "s": ["G1722"]},
//!   " the beginning ",
//!   {"t": "was", "m": ["added"]},
//!   {"n": "Or, the Word."},
//!   {"b": "line", "l": 2},
//!   {"h": "title", "t": "A Psalm of David."}
//! ]
//! ```

use serde::{Deserialize, Serialize};

use crate::Result;
use crate::content::{Break, BreakKind, Heading, HeadingKind, Mark, Node, Note, Text};

/// One node as it is written to disk.
///
/// The order matters when reading: a heading and an annotated run both have a `t`, so the
/// heading, which also needs an `h`, has to be tried first.
#[derive(Serialize, Deserialize)]
#[serde(untagged)]
enum Stored {
    Plain(String),
    Break {
        b: BreakKind,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        l: Option<u8>,
    },
    Heading {
        h: HeadingKind,
        t: String,
    },
    Note {
        n: String,
    },
    Run {
        t: String,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        s: Vec<String>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        m: Vec<Mark>,
    },
}

impl From<&Node> for Stored {
    fn from(node: &Node) -> Self {
        match node {
            Node::Text(run) if run.strong.is_empty() && run.marks.is_empty() => {
                Self::Plain(run.text.clone())
            }
            Node::Text(run) => Self::Run {
                t: run.text.clone(),
                s: run.strong.clone(),
                m: run.marks.clone(),
            },
            Node::Break(br) => Self::Break {
                b: br.kind,
                l: br.level,
            },
            Node::Heading(heading) => Self::Heading {
                h: heading.heading,
                t: heading.text.clone(),
            },
            Node::Note(footnote) => Self::Note {
                n: footnote.note.clone(),
            },
        }
    }
}

impl From<Stored> for Node {
    fn from(stored: Stored) -> Self {
        match stored {
            Stored::Plain(text) => Self::text(text),
            Stored::Run { t, s, m } => Self::Text(Text {
                text: t,
                strong: s,
                marks: m,
            }),
            Stored::Break { b, l } => Self::Break(Break { kind: b, level: l }),
            Stored::Heading { h, t } => Self::Heading(Heading {
                heading: h,
                text: t,
            }),
            Stored::Note { n } => Self::Note(Note { note: n }),
        }
    }
}

/// Writes a verse's nodes in their stored form.
pub(super) fn encode(nodes: &[Node]) -> Result<String> {
    let stored: Vec<Stored> = nodes.iter().map(Stored::from).collect();
    Ok(serde_json::to_string(&stored)?)
}

/// Reads a verse's nodes back from their stored form.
pub(super) fn decode(content: &str) -> Result<Vec<Node>> {
    let stored: Vec<Stored> = serde_json::from_str(content)?;
    Ok(stored.into_iter().map(Node::from).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn every_kind() -> Vec<Node> {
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
    fn stored_form_is_short() {
        assert_eq!(
            encode(&every_kind()).unwrap(),
            concat!(
                r#"[{"b":"paragraph"},"#,
                r#"{"t":"In","s":["G1722"]},"#,
                r#"" the beginning ","#,
                r#"{"t":"was","m":["added"]},"#,
                r#"{"n":"Or, the Word."},"#,
                r#"{"b":"line","l":2},"#,
                r#"{"h":"title","t":"A Psalm of David."}]"#,
            )
        );
    }

    #[test]
    fn every_kind_of_node_reads_back_unchanged() {
        let nodes = every_kind();
        assert_eq!(decode(&encode(&nodes).unwrap()).unwrap(), nodes);
    }

    #[test]
    fn damaged_content_is_an_error() {
        assert!(decode(r#"[{"b":"sideways"}]"#).is_err());
        assert!(decode("not json").is_err());
    }
}

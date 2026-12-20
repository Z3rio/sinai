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

use std::fmt;

use serde::de::{self, MapAccess, Visitor};
use serde::{Deserialize, Deserializer, Serialize};

use crate::Result;
use crate::content::{Break, BreakKind, Heading, HeadingKind, Mark, Node, Note, Text};

/// One node as it is written to disk.
///
/// Reading is written by hand: a module holds hundreds of thousands of nodes, and trying each
/// kind of node in turn, as serde's untagged enums do, made reading the whole Bible several
/// times slower than looking at the keys once.
#[derive(Serialize)]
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

/// The keys a stored node may have.
#[derive(Deserialize)]
#[serde(field_identifier, rename_all = "lowercase")]
enum Key {
    B,
    L,
    H,
    T,
    N,
    S,
    M,
}

impl<'de> Deserialize<'de> for Stored {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> std::result::Result<Self, D::Error> {
        deserializer.deserialize_any(StoredVisitor)
    }
}

struct StoredVisitor;

impl<'de> Visitor<'de> for StoredVisitor {
    type Value = Stored;

    fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a string, or an object with one of the keys b, h, n or t")
    }

    fn visit_str<E: de::Error>(self, text: &str) -> std::result::Result<Stored, E> {
        Ok(Stored::Plain(text.to_owned()))
    }

    fn visit_string<E: de::Error>(self, text: String) -> std::result::Result<Stored, E> {
        Ok(Stored::Plain(text))
    }

    fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> std::result::Result<Stored, A::Error> {
        let mut kind = None;
        let mut level = None;
        let mut heading = None;
        let mut text = None;
        let mut note = None;
        let mut strong: Option<Vec<String>> = None;
        let mut marks: Option<Vec<Mark>> = None;
        while let Some(key) = map.next_key()? {
            match key {
                Key::B => kind = Some(map.next_value()?),
                Key::L => level = Some(map.next_value()?),
                Key::H => heading = Some(map.next_value()?),
                Key::T => text = Some(map.next_value()?),
                Key::N => note = Some(map.next_value()?),
                Key::S => strong = Some(map.next_value()?),
                Key::M => marks = Some(map.next_value()?),
            }
        }
        let annotated = strong.is_some() || marks.is_some();
        match (kind, heading, note, text) {
            (Some(b), None, None, None) if !annotated => Ok(Stored::Break { b, l: level }),
            (None, Some(h), None, Some(t)) if !annotated && level.is_none() => {
                Ok(Stored::Heading { h, t })
            }
            (None, None, Some(n), None) if !annotated && level.is_none() => Ok(Stored::Note { n }),
            (None, None, None, Some(t)) if level.is_none() => Ok(Stored::Run {
                t,
                s: strong.unwrap_or_default(),
                m: marks.unwrap_or_default(),
            }),
            _ => Err(de::Error::custom(
                "a stored node has a mixture of keys that belong to different kinds of node",
            )),
        }
    }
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
        assert!(decode(r#"[{"b":"line","t":"two kinds at once"}]"#).is_err());
        assert!(decode(r#"[{"x":"unknown"}]"#).is_err());
        assert!(decode("[{}]").is_err());
        assert!(decode("not json").is_err());
    }
}

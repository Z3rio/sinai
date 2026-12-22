//! Topical modules: what the Bible says on each of many things (forgiveness, temptation, Aaron),
//! as a topical index such as Nave's has it. A topic is lines, each about one side of it and
//! leading to its passages; a line may lead to another topic instead ("See Sin").

use std::path::Path;

use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};

use super::reader::open_file;
use super::writer::start;
use super::{Kind, ModuleInfo};
use crate::content::Reference;
use crate::{Error, Result};

/// A topic of the index.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Topic {
    /// Its name, as it is shown: "Forgiveness", "Jesus, the Christ".
    pub name: String,
    /// Its lines, in the index's order.
    pub lines: Vec<TopicLine>,
    /// The passages to show first: those that say most of it, from all its lines, the best
    /// first.
    pub best: Vec<Reference>,
}

/// Topics most readers look for, under one heading, as the module puts them first.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TopicGroup {
    /// What they have in common: "Hard times".
    pub heading: String,
    pub topics: Vec<PickedTopic>,
}

/// A topic among those put first.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PickedTopic {
    /// What it is called there, in the words of today: "Greed".
    pub name: String,
    /// The topic's own name: "Covetousness".
    pub topic: String,
}

/// A line of a topic: what it is about, and the passages it leads to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TopicLine {
    /// Whether it heads the lines under it ("Instances of"), rather than being one of them
    /// ("Esau forgives Jacob").
    pub heading: bool,
    /// What it is about, in runs of words. Empty when the line is passages alone.
    pub words: Vec<TopicWords>,
    /// The passages, as the King James Version numbers its verses.
    pub passages: Vec<Reference>,
}

impl TopicLine {
    /// What the line is about, as plain text.
    pub fn text(&self) -> String {
        self.words.iter().map(|run| run.text.as_str()).collect()
    }
}

/// A run of a line's words. One with a topic leads to it: "See" then "Sin".
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TopicWords {
    pub text: String,
    /// The name of the topic the words lead to.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub topic: Option<String>,
}

/// A topic that names verses of the chapter asked for.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TopicMention {
    /// The first verse it names in the chapter.
    pub verse: u16,
    /// The last, or [`u16::MAX`] when the passage runs on into the next chapter.
    pub end_verse: u16,
    /// The topic's name.
    pub topic: String,
    /// What the line that names the passage is about ("Joseph forgives his brothers"). Empty
    /// when it says nothing but the passages.
    pub about: String,
}

/// A line as the module keeps it: its passages in the short form (`EXO 23:4-5`).
#[derive(Serialize, Deserialize)]
struct StoredLine {
    #[serde(rename = "h", default, skip_serializing_if = "std::ops::Not::not")]
    heading: bool,
    #[serde(rename = "w", default, skip_serializing_if = "Vec::is_empty")]
    words: Vec<TopicWords>,
    #[serde(rename = "p", default, skip_serializing_if = "Vec::is_empty")]
    passages: Vec<String>,
}

/// Writes a new topical module, in one transaction: call [`TopicWriter::finish`] to keep it.
pub struct TopicWriter {
    conn: Connection,
    topics: u32,
    picked: u32,
}

impl TopicWriter {
    /// Starts a new topical module at `path`, replacing any file already there.
    pub fn create(path: &Path, info: &ModuleInfo) -> Result<Self> {
        Ok(Self {
            conn: start(path, info, Kind::Topics)?,
            topics: 0,
            picked: 0,
        })
    }

    /// Puts a topic already added among those shown first, after those put there before it. The
    /// topics of one heading are given one after another.
    pub fn pick(&mut self, heading: &str, picked: &PickedTopic) -> Result<()> {
        let written = self
            .conn
            .prepare_cached(
                "INSERT INTO picked_topics (place, heading, name, topic)
                 SELECT ?1, ?2, ?3, id FROM topics WHERE name = ?4",
            )?
            .execute(params![self.picked, heading, picked.name, picked.topic])?;
        if written == 0 {
            return Err(Error::Incomplete("a topic was picked that is not there"));
        }
        self.picked += 1;
        Ok(())
    }

    /// Adds a topic, after those added before it. A name is used once. Each passage is indexed
    /// in every chapter it covers, so the topic is found from any of its verses.
    pub fn add(&mut self, topic: &Topic) -> Result<()> {
        if topic.name.is_empty() {
            return Err(Error::Incomplete("a topic without a name"));
        }
        let stored: Vec<StoredLine> = topic
            .lines
            .iter()
            .map(|line| StoredLine {
                heading: line.heading,
                words: line.words.clone(),
                passages: line.passages.iter().map(ToString::to_string).collect(),
            })
            .collect();
        let best: Vec<String> = topic.best.iter().map(ToString::to_string).collect();
        let id = self.topics;
        self.conn
            .prepare_cached("INSERT INTO topics (id, name, lines, best) VALUES (?1, ?2, ?3, ?4)")?
            .execute(params![
                id,
                topic.name,
                serde_json::to_string(&stored)?,
                serde_json::to_string(&best)?
            ])?;
        self.topics += 1;
        let mut about = self
            .conn
            .prepare_cached("INSERT INTO topic_lines (topic, line, about) VALUES (?1, ?2, ?3)")?;
        let mut index = self.conn.prepare_cached(
            "INSERT OR IGNORE INTO topic_passages (book, chapter, verse, end_verse, topic, line)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        )?;
        for (number, line) in (0_u32..).zip(&topic.lines) {
            if !line.passages.is_empty() {
                about.execute(params![id, number, line.text()])?;
            }
            for passage in &line.passages {
                if (passage.end_chapter, passage.end_verse) < (passage.chapter, passage.verse) {
                    return Err(Error::Incomplete(
                        "a topic's passage that ends before it starts",
                    ));
                }
                for chapter in passage.chapter..=passage.end_chapter {
                    let verse = if chapter == passage.chapter {
                        passage.verse
                    } else {
                        1
                    };
                    let end_verse = if chapter == passage.end_chapter {
                        passage.end_verse
                    } else {
                        u16::MAX
                    };
                    index.execute(params![passage.book, chapter, verse, end_verse, id, number])?;
                }
            }
        }
        Ok(())
    }

    /// Completes the module and closes the file. It has no books, but must have topics.
    pub fn finish(self) -> Result<()> {
        if self.topics == 0 {
            return Err(Error::Incomplete("the topical index has no topics"));
        }
        self.conn.execute_batch("COMMIT;")?;
        self.conn.close().map_err(|(_, error)| error)?;
        Ok(())
    }
}

/// An open topical module.
pub struct Topics {
    conn: Connection,
    info: ModuleInfo,
}

impl Topics {
    /// Opens the module at `path` for reading. A module of another kind is refused.
    pub fn open(path: &Path) -> Result<Self> {
        let (conn, info) = open_file(path, Kind::Topics)?;
        Ok(Self { conn, info })
    }

    /// What the module says about itself.
    pub fn info(&self) -> &ModuleInfo {
        &self.info
    }

    /// The names of all its topics, in the index's order.
    pub fn names(&self) -> Result<Vec<String>> {
        let mut statement = self
            .conn
            .prepare_cached("SELECT name FROM topics ORDER BY id")?;
        let names = statement.query_map([], |row| row.get(0))?;
        Ok(names.collect::<rusqlite::Result<_>>()?)
    }

    /// The topics the module puts first, under their headings, in its order.
    pub fn picked(&self) -> Result<Vec<TopicGroup>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT heading, picked_topics.name, topics.name FROM picked_topics
             JOIN topics ON topics.id = picked_topics.topic
             ORDER BY place",
        )?;
        let mut rows = statement.query([])?;
        let mut groups: Vec<TopicGroup> = Vec::new();
        while let Some(row) = rows.next()? {
            let heading: String = row.get(0)?;
            let picked = PickedTopic {
                name: row.get(1)?,
                topic: row.get(2)?,
            };
            match groups.last_mut() {
                Some(group) if group.heading == heading => group.topics.push(picked),
                _ => groups.push(TopicGroup {
                    heading,
                    topics: vec![picked],
                }),
            }
        }
        Ok(groups)
    }

    /// The topic with this name, if there is one.
    pub fn topic(&self, name: &str) -> Result<Option<Topic>> {
        let found: Option<(String, String)> = self
            .conn
            .prepare_cached("SELECT lines, best FROM topics WHERE name = ?1")?
            .query_row([name], |row| Ok((row.get(0)?, row.get(1)?)))
            .optional()?;
        let Some((lines, best)) = found else {
            return Ok(None);
        };
        let passages = |said: &[String]| -> Result<Vec<Reference>> {
            said.iter()
                .map(|at| at.parse())
                .collect::<std::result::Result<_, _>>()
                .map_err(|_| Error::Incomplete("a topic's passage leads nowhere"))
        };
        let stored: Vec<StoredLine> = serde_json::from_str(&lines)?;
        let lines = stored
            .into_iter()
            .map(|line| {
                Ok(TopicLine {
                    heading: line.heading,
                    words: line.words,
                    passages: passages(&line.passages)?,
                })
            })
            .collect::<Result<_>>()?;
        Ok(Some(Topic {
            name: name.to_owned(),
            lines,
            best: passages(&serde_json::from_str::<Vec<String>>(&best)?)?,
        }))
    }

    /// The topics that name verses of a chapter: verse by verse, and for each verse those that
    /// name it most narrowly first, then in the index's order.
    pub fn chapter(&self, book: &str, chapter: u16) -> Result<Vec<TopicMention>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT verse, end_verse, name, about FROM topic_passages
             JOIN topics ON topics.id = topic_passages.topic
             JOIN topic_lines USING (topic, line)
             WHERE book = ?1 AND chapter = ?2
             ORDER BY verse, end_verse - verse, topic_passages.topic, line",
        )?;
        let mentions = statement.query_map(params![book, chapter], |row| {
            Ok(TopicMention {
                verse: row.get(0)?,
                end_verse: row.get(1)?,
                topic: row.get(2)?,
                about: row.get(3)?,
            })
        })?;
        Ok(mentions.collect::<rusqlite::Result<_>>()?)
    }
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;
    use crate::module::{Module, kind_of};

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "nave".into(),
            name: "Nave's Topical Bible".into(),
            abbreviation: "Nave".into(),
            language: "en".into(),
            license: "Public domain".into(),
            source: None,
        }
    }

    fn line(heading: bool, text: &str, passages: &[&str]) -> TopicLine {
        TopicLine {
            heading,
            words: if text.is_empty() {
                vec![]
            } else {
                vec![TopicWords {
                    text: text.into(),
                    topic: None,
                }]
            },
            passages: passages.iter().map(|at| at.parse().unwrap()).collect(),
        }
    }

    #[test]
    fn a_topic_is_found_by_name_and_from_every_verse_it_names() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("topics.sqlite");
        let forgiveness = Topic {
            name: "Forgiveness".into(),
            lines: vec![
                line(true, "Of enemies", &["MAT 6:12", "MAT 6:14-15"]),
                line(true, "Instances of", &[]),
                line(
                    false,
                    "Joseph forgives his brothers",
                    &["GEN 45:5-15", "GEN 50:19-21"],
                ),
                TopicLine {
                    heading: false,
                    words: vec![
                        TopicWords {
                            text: "See ".into(),
                            topic: None,
                        },
                        TopicWords {
                            text: "Sin".into(),
                            topic: Some("Sin".into()),
                        },
                    ],
                    passages: vec![],
                },
            ],
            best: vec![
                "MAT 6:14-15".parse().unwrap(),
                "GEN 50:19-21".parse().unwrap(),
            ],
        };
        let prayer = Topic {
            name: "Prayer".into(),
            lines: vec![
                line(true, "", &["MAT 6:5-7:11"]),
                line(false, "Of Jesus", &["MAT 6:9-13"]),
            ],
            best: vec![],
        };
        let mut writer = TopicWriter::create(&path, &info()).unwrap();
        writer.add(&forgiveness).unwrap();
        writer.add(&prayer).unwrap();
        let picked = |name: &str, topic: &str| PickedTopic {
            name: name.into(),
            topic: topic.into(),
        };
        let (forgiving, praying) = (
            picked("Forgiving", "Forgiveness"),
            picked("Prayer", "Prayer"),
        );
        writer.pick("A good heart", &forgiving).unwrap();
        writer.pick("God and faith", &praying).unwrap();
        assert!(
            writer
                .pick("God and faith", &picked("Grace", "Grace"))
                .is_err()
        );
        writer.finish().unwrap();

        assert_eq!(kind_of(&path).unwrap(), Kind::Topics);
        let topics = Topics::open(&path).unwrap();
        assert_eq!(topics.info().id, "nave");
        assert_eq!(topics.names().unwrap(), ["Forgiveness", "Prayer"]);
        assert_eq!(topics.topic("Forgiveness").unwrap(), Some(forgiveness));
        assert_eq!(topics.topic("Grace").unwrap(), None);
        assert_eq!(
            topics.picked().unwrap(),
            [
                TopicGroup {
                    heading: "A good heart".into(),
                    topics: vec![forgiving],
                },
                TopicGroup {
                    heading: "God and faith".into(),
                    topics: vec![praying],
                },
            ]
        );

        let named = |book, chapter| -> Vec<(u16, u16, String, String)> {
            topics
                .chapter(book, chapter)
                .unwrap()
                .into_iter()
                .map(|at| (at.verse, at.end_verse, at.topic, at.about))
                .collect()
        };
        assert_eq!(
            named("MAT", 6),
            [
                (5, u16::MAX, "Prayer".into(), String::new()),
                (9, 13, "Prayer".into(), "Of Jesus".into()),
                (12, 12, "Forgiveness".into(), "Of enemies".into()),
                (14, 15, "Forgiveness".into(), "Of enemies".into()),
            ]
        );
        // A passage that runs on into the next chapter is found there too.
        assert_eq!(named("MAT", 7), [(1, 11, "Prayer".into(), String::new())]);
        assert_eq!(named("GEN", 45).len(), 1);
        // Nor is it a Bible, though it sits in the same folder.
        assert!(Module::open(&path).is_err());
    }

    #[test]
    fn an_index_without_topics_is_refused() {
        let dir = TempDir::new().unwrap();
        let writer = TopicWriter::create(&dir.path().join("topics.sqlite"), &info()).unwrap();
        assert!(writer.finish().is_err());
    }
}

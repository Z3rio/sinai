//! Builds a topical module from Nave's Topical Bible, as `CrossWire` keeps it (a zLD dictionary in
//! TEI, read by [`crate::zld`]).
//!
//! An entry is a topic. Its `<lb/>` lines head what follows them ("→ INSTANCES OF"), and the
//! `<item>`s of a `<list>` are lines under them; a `<ref osisRef>` is a passage and a
//! `<ref target="Nave:…">` another topic. Nave writes the topics and headings in capitals: they
//! are set in sentence case here, a word keeping its capital where the King James Version only
//! ever prints it with one (Aaron, Israel), and God, Christ and the Holy Spirit keeping theirs.
//! What a line says after its passages ("; with 42:12") is left out.

use std::collections::{HashMap, HashSet};
use std::path::Path;

use bible_core::content::{Node as Content, Reference};
use bible_core::module::{
    CrossReferences, Module, ModuleInfo, PickedTopic, Topic, TopicLine, TopicWords, TopicWriter,
};
use roxmltree::{Document, Node};

use crate::cross_references::passage;
use crate::themes::{Picked, Weights};
use crate::{Error, sword, zld};

/// What was imported.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Summary {
    /// Topics written.
    pub topics: usize,
    /// Passages written, after passages that run on from each other became one.
    pub passages: usize,
    /// Passages left out because the King James Version has no such verse.
    pub unknown: usize,
    /// Links to a topic Nave does not have, kept as words.
    pub unlinked: usize,
}

/// Words that keep their capital wherever they stand.
const CAPITALISED: &[&str] = &["god", "jesus", "christ", "lord", "messiah", "jehovah"];

/// Imports the entries of Nave's Topical Bible, checking and casing them against `bible`, the
/// King James Version, whose verse numbers Nave follows. The cross-`references` say which of a topic's
/// verses to show first, after those chosen for the `picked` topics, which the module puts
/// first; a picked topic Nave does not have becomes one, of the verses chosen for it.
pub fn import(
    entries: &[zld::Entry],
    bible: &Module,
    references: &CrossReferences,
    picked: &[Picked],
    out: &Path,
    info: &ModuleInfo,
) -> Result<Summary, Error> {
    let words = Words::from(bible)?;
    let names: HashMap<&str, String> = entries
        .iter()
        .map(|entry| (entry.key.as_str(), words.sentence(&entry.key, true)))
        .collect();
    let mut summary = Summary {
        topics: 0,
        passages: 0,
        unknown: 0,
        unlinked: 0,
    };
    // A name Nave gives twice (SIN, REVERENCE) is one topic, with the lines of both.
    let mut topics: Vec<Topic> = Vec::new();
    for entry in entries {
        let document = Document::parse(&entry.text)
            .map_err(|error| Error::Damaged(format!("Nave's {}: {error}", entry.key)))?;
        let mut reader = Reader {
            words: &words,
            names: &names,
            summary: &mut summary,
            lines: Vec::new(),
        };
        for def in document.root_element().children() {
            reader.read(def, true);
        }
        let lines: Vec<TopicLine> = reader.lines.into_iter().filter_map(Line::finish).collect();
        summary.passages += lines.iter().map(|line| line.passages.len()).sum::<usize>();
        let name = &names[entry.key.as_str()];
        match topics.iter_mut().find(|topic| &topic.name == name) {
            Some(topic) => topic.lines.extend(lines),
            None => topics.push(Topic {
                name: name.clone(),
                lines,
                best: Vec::new(),
            }),
        }
    }
    let weights = Weights::from(bible, references)?;
    for theme in picked {
        if let Some(verse) = theme.verses.iter().find(|verse| !weights.has(verse)) {
            return Err(Error::Damaged(format!("{}: no {verse}", theme.name)));
        }
        if topics.iter().any(|topic| topic.name == theme.topic) {
            continue;
        }
        if theme.topic != theme.name {
            let Picked { name, topic, .. } = theme;
            return Err(Error::Damaged(format!("{name}: no topic {topic:?}")));
        }
        let place = theme.name.to_lowercase();
        let place = topics
            .iter()
            .position(|topic| topic.name.to_lowercase() > place)
            .unwrap_or(topics.len());
        topics.insert(
            place,
            Topic {
                name: theme.name.clone(),
                lines: vec![TopicLine {
                    heading: true,
                    words: Vec::new(),
                    passages: theme.verses.clone(),
                }],
                best: Vec::new(),
            },
        );
    }
    let mut writer = TopicWriter::create(out, info)?;
    for topic in &mut topics {
        let chosen = picked.iter().find(|theme| theme.topic == topic.name);
        topic.best = weights.best(topic, chosen.map_or(&[], |theme| &theme.verses));
        writer.add(topic)?;
    }
    for Picked {
        heading,
        name,
        topic,
        ..
    } in picked
    {
        let (name, topic) = (name.clone(), topic.clone());
        writer.pick(heading, &PickedTopic { name, topic })?;
    }
    writer.finish()?;
    summary.topics = topics.len();
    Ok(summary)
}

/// A line as it is read: its words until its first passage, then its passages.
struct Line {
    heading: bool,
    words: Vec<TopicWords>,
    passages: Vec<Reference>,
}

impl Line {
    /// The line as it is kept, without the spaces and stops at its ends; none if it is empty.
    fn finish(mut self) -> Option<TopicLine> {
        if let Some(first) = self.words.first_mut() {
            first.text = first.text.trim_start_matches(['→', ' ']).to_owned();
        }
        if let Some(last) = self.words.last_mut() {
            last.text = last.text.trim_end_matches([' ', ',', ';', ':']).to_owned();
        }
        self.words.retain(|run| !run.text.is_empty());
        (!self.words.is_empty() || !self.passages.is_empty()).then_some(TopicLine {
            heading: self.heading,
            words: self.words,
            passages: self.passages,
        })
    }
}

struct Reader<'a> {
    words: &'a Words,
    names: &'a HashMap<&'a str, String>,
    summary: &'a mut Summary,
    lines: Vec<Line>,
}

impl Reader<'_> {
    /// Reads a node of an entry's `<def>` into lines, `heading` saying what a new line is.
    fn read(&mut self, node: Node, heading: bool) {
        match node.tag_name().name() {
            "def" | "list" => {
                for child in node.children() {
                    self.read(child, heading);
                }
            }
            "lb" => self.start(true),
            "item" => {
                self.start(false);
                for child in node.children() {
                    self.read(child, false);
                }
            }
            "ref" => {
                if let Some(osis) = node.attribute("osisRef") {
                    self.passage(osis, node.next_sibling(), heading);
                } else if let Some(target) = node.attribute("target") {
                    let text = node.text().unwrap_or_default();
                    self.link(target.trim_start_matches("Nave:"), text, heading);
                }
            }
            _ if node.is_text() => self.text(node.text().unwrap_or_default(), heading),
            _ => {}
        }
    }

    fn start(&mut self, heading: bool) {
        self.lines.push(Line {
            heading,
            words: Vec::new(),
            passages: Vec::new(),
        });
    }

    /// The line being read, a new one if none is.
    fn line(&mut self, heading: bool) -> &mut Line {
        if self.lines.is_empty() {
            self.start(heading);
        }
        self.lines.last_mut().expect("a line was just started")
    }

    fn text(&mut self, raw: &str, heading: bool) {
        // Spaces run together, but one is kept at either end, between a run and a link.
        let mut text = raw.split_whitespace().collect::<Vec<_>>().join(" ");
        if raw.starts_with(char::is_whitespace) && !text.is_empty() {
            text.insert(0, ' ');
        }
        if raw.ends_with(char::is_whitespace) {
            text.push(' ');
        }
        let words = self.words;
        let line = self.line(heading);
        if !line.passages.is_empty() || text.is_empty() {
            return;
        }
        let cased = words.sentence(&text, line.words.is_empty());
        match line.words.last_mut() {
            Some(last) if last.topic.is_none() => last.text.push_str(&cased),
            _ => line.words.push(TopicWords {
                text: cased,
                topic: None,
            }),
        }
    }

    fn link(&mut self, target: &str, text: &str, heading: bool) {
        let topic = resolve(self.names, target);
        let first = self.line(heading).words.is_empty();
        let shown = match topic {
            // "See SIN" reads as the topic is named.
            Some(name) if text.eq_ignore_ascii_case(target) => name.clone(),
            _ => self.words.sentence(text, first),
        };
        if topic.is_none() {
            self.summary.unlinked += 1;
        }
        let line = self.line(heading);
        if !line.passages.is_empty() {
            return;
        }
        line.words.push(TopicWords {
            text: shown,
            topic: topic.cloned(),
        });
    }

    fn passage(&mut self, osis: &str, after: Option<Node>, heading: bool) {
        let Some(mut found) = passage(osis).or_else(|| self.words.chapter(osis)) else {
            self.summary.unknown += 1;
            return;
        };
        // A book of one chapter is often `<ref osisRef="2John.1.1">2Jo 1</ref>:6`.
        let verses = after
            .filter(|_| (found.chapter, found.verse, found.end_verse) == (1, 1, 1))
            .and_then(|node| node.text())
            .and_then(|text| text.strip_prefix(':'))
            .map(|text| {
                text.split(|c: char| !c.is_ascii_digit() && c != '-')
                    .next()
                    .unwrap_or_default()
            });
        if let Some(verses) = verses {
            let (first, last) = verses.split_once('-').unwrap_or((verses, verses));
            if let (Ok(first), Ok(last)) = (first.parse(), last.parse()) {
                (found.verse, found.end_verse) = (first, last);
            }
        }
        if !self.words.has(&found) {
            self.summary.unknown += 1;
            return;
        }
        let line = self.line(heading);
        match line.passages.last_mut() {
            Some(last) if *last == found => {}
            // Verses that follow on from each other are one passage: 23:4, 5 is 23:4-5.
            Some(last)
                if last.book == found.book
                    && last.end_chapter == found.chapter
                    && last.end_verse.checked_add(1) == Some(found.verse) =>
            {
                (last.end_chapter, last.end_verse) = (found.end_chapter, found.end_verse);
            }
            _ => line.passages.push(found),
        }
    }
}

/// The topic a link leads to: the one with its name, or with its name in the plural or the
/// singular, or the first whose name starts with it ("JESUS" is "JESUS, THE CHRIST").
fn resolve<'a>(names: &'a HashMap<&str, String>, target: &str) -> Option<&'a String> {
    let plural = format!("{target}S");
    names
        .get(target)
        .or_else(|| names.get(plural.as_str()))
        .or_else(|| target.strip_suffix('S').and_then(|one| names.get(one)))
        .or_else(|| {
            let mut longer: Vec<_> = names
                .iter()
                .filter(|(key, _)| {
                    [" (", ", ", " AND "]
                        .iter()
                        .any(|joint| key.starts_with(&format!("{target}{joint}")))
                })
                .collect();
            longer.sort();
            longer.first().map(|(_, name)| *name)
        })
}

/// What the King James Version says about its words and verses.
struct Words {
    /// Words it prints in small letters, in small letters.
    small: HashSet<String>,
    /// Words it prints with a capital, in small letters.
    capital: HashSet<String>,
    /// The last verse of each chapter.
    chapters: HashMap<(String, u16), u16>,
}

impl Words {
    fn from(bible: &Module) -> Result<Self, Error> {
        let mut words = Self {
            small: HashSet::new(),
            capital: HashSet::new(),
            chapters: HashMap::new(),
        };
        bible.each_verse(|book, chapter, verse, nodes| {
            let last = words
                .chapters
                .entry((book.to_owned(), chapter))
                .or_default();
            *last = (*last).max(verse);
            for node in &nodes {
                let Content::Text(run) = node else { continue };
                for word in run.text.split(|c: char| !c.is_alphabetic()) {
                    match word.chars().next() {
                        Some(first) if first.is_lowercase() => {
                            words.small.insert(word.to_owned());
                        }
                        Some(_) => {
                            words.capital.insert(word.to_lowercase());
                        }
                        None => {}
                    }
                }
            }
        })?;
        Ok(words)
    }

    /// Whether the Bible has the passage's verses.
    fn has(&self, passage: &Reference) -> bool {
        let last = |chapter| self.chapters.get(&(passage.book.clone(), chapter)).copied();
        passage.verse >= 1
            && last(passage.chapter).is_some_and(|last| passage.verse <= last)
            && last(passage.end_chapter).is_some_and(|last| passage.end_verse <= last)
    }

    /// A whole chapter, as Nave writes it: `1Chr.24`.
    fn chapter(&self, osis: &str) -> Option<Reference> {
        let (name, chapter) = osis.split_once('.')?;
        let chapter: u16 = chapter.parse().ok()?;
        let (_, book) = sword::BOOKS.iter().find(|(osis, _)| *osis == name)?;
        let last = *self.chapters.get(&((*book).to_owned(), chapter))?;
        Some(Reference {
            book: (*book).to_owned(),
            chapter,
            verse: 1,
            end_chapter: chapter,
            end_verse: last,
        })
    }

    /// Text in capitals set in sentence case, `first` saying whether it starts the sentence;
    /// text already in small letters as it is. In brackets after a name, a word the KJV does not
    /// have is another spelling of it, and keeps its capital: "Bartimeus (Bartimaeus)".
    fn sentence(&self, text: &str, first: bool) -> String {
        let text = text
            .replace("0F ", "OF ")
            .replace("' S", "'S")
            .replace("' s", "'s");
        if text.chars().any(char::is_lowercase) {
            return text;
        }
        let mut cased = String::with_capacity(text.len());
        let mut start = first;
        let mut word = String::new();
        // Before the word: the character, and the name the brackets it is in follow.
        let (mut before, mut last_char) = (None, None);
        // The last name, joined by hyphens: set with a capital, a name in the KJV, its first word.
        let mut name = (false, false, String::new());
        let mut bracketed: Option<(bool, bool, String)> = None;
        for c in text.chars().chain(['\0']) {
            if c.is_alphabetic() {
                if word.is_empty() {
                    before = last_char;
                }
                word.push(c);
                last_char = Some(c);
                continue;
            }
            if !word.is_empty() {
                let small = word.to_lowercase();
                let known = self.small.contains(&small) || self.capital.contains(&small);
                let proper = CAPITALISED.contains(&small.as_str())
                    || (!self.small.contains(&small) && self.capital.contains(&small));
                let spelling = !known
                    && bracketed.as_ref().is_some_and(|(capital, proper, head)| {
                        *capital && (*proper || small.chars().take(3).eq(head.chars().take(3)))
                    });
                let capital = start || proper || spelling;
                let mut chars = small.chars();
                if capital && let Some(head) = chars.next() {
                    cased.extend(head.to_uppercase());
                    cased.push_str(chars.as_str());
                } else {
                    cased.push_str(&small);
                }
                if !matches!(before, Some('-' | '\'')) {
                    name = (capital, proper, small);
                }
                (word, start) = (String::new(), false);
            }
            match c {
                '(' => bracketed = Some(name.clone()),
                ')' => bracketed = None,
                _ => {}
            }
            if c != '\0' {
                cased.push(c);
            }
            last_char = Some(c);
        }
        let mut cased = cased
            .replace("Holy spirit", "Holy Spirit")
            .replace("holy spirit", "Holy Spirit")
            .replace("Holy ghost", "Holy Ghost")
            .replace("holy ghost", "Holy Ghost");
        // The Revised and the Authorised Version.
        for version in ["r. v.", "r. V.", "a. v.", "a. V.", "a.v.", "a.V."] {
            cased = cased.replace(version, &version.to_uppercase());
        }
        cased
    }
}

#[cfg(test)]
mod tests {
    use bible_core::module::{CrossReferenceWriter, ModuleWriter, Topics};
    use tempfile::TempDir;

    use super::*;
    use crate::themes::read_picked;

    fn info(id: &str) -> ModuleInfo {
        ModuleInfo {
            id: id.into(),
            name: id.into(),
            abbreviation: id.into(),
            language: "en".into(),
            license: "Public domain".into(),
            source: None,
        }
    }

    fn bible(dir: &TempDir) -> Module {
        let path = dir.path().join("kjv.sqlite");
        let mut writer = ModuleWriter::create(&path, &info("kjv")).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        for verse in 1..=31 {
            let text = match verse {
                1 => "In the beginning God created the heaven and the earth.",
                2 => "And Esau ran to meet him, and Aaron forgave the enemy of the god.",
                _ => "And it was so.",
            };
            writer
                .add_verse("GEN", 33, verse, &[Content::text(text)])
                .unwrap();
        }
        writer.add_book("2JN", "2 John").unwrap();
        for verse in 1..=13 {
            writer
                .add_verse("2JN", 1, verse, &[Content::text("love")])
                .unwrap();
        }
        writer.finish().unwrap();
        Module::open(&path).unwrap()
    }

    fn entry(key: &str, text: &str) -> zld::Entry {
        zld::Entry {
            key: key.into(),
            text: format!("<entryFree n=\"{key}\">\n<def>\n{text}</def>\n</entryFree>"),
        }
    }

    #[test]
    fn sets_capitals_in_sentence_case_as_the_kjv_prints_its_words() {
        let dir = TempDir::new().unwrap();
        let words = Words::from(&bible(&dir)).unwrap();
        let cased = |text| words.sentence(text, true);
        assert_eq!(cased("AARON, THE ENEMY OF GOD"), "Aaron, the enemy of God");
        assert_eq!(
            cased("ESAU (ESAWE) AND THE EARTH (GROUND)"),
            "Esau (Esawe) and the earth (ground)"
        );
        assert_eq!(cased("HOLY SPIRIT (R. V.)"), "Holy Spirit (R. V.)");
        assert_eq!(words.sentence("Esau forgives", false), "Esau forgives");
    }

    #[test]
    fn reads_topics_in_lines_with_their_passages_and_links() {
        let dir = TempDir::new().unwrap();
        let bible = bible(&dir);
        let entries = [
            entry(
                "FORGIVENESS",
                "<lb/>→ OF ENEMIES OF GOD <ref osisRef=\"Gen.33.4\">Ge 33:4</ref>,\
                 <ref osisRef=\"Gen.33.5\">5</ref>; <ref osisRef=\"Gen.33.99\">99</ref>; \
                 <ref osisRef=\"2John.1.1\">2Jo 1</ref>:6; with 42:12\n\
                 <lb/>→ INSTANCES OF\n<list>\n\
                 <item>Esau forgives Jacob <ref osisRef=\"Gen.33\">Ge 33</ref></item>\n\
                 <item>See <ref target=\"Nave:ENEMIES\">ENEMIES</ref>, AARON &amp; \
                 <ref target=\"Nave:MOON\">MOON</ref></item>\n</list>\n",
            ),
            entry(
                "ENEMIES AND FOES",
                "<lb/>→ <ref osisRef=\"Gen.33.1\">Ge 33:1</ref>",
            ),
            entry("FORGIVENESS", "<lb/>→ OF SINS"),
        ];
        let out = dir.path().join("topics.sqlite");
        let references = dir.path().join("references.sqlite");
        let mut writer = CrossReferenceWriter::create(&references, &info("references")).unwrap();
        writer.add_book("GEN", "Genesis").unwrap();
        let to = "2JN 1:6".parse().unwrap();
        writer.add("GEN", 33, 1, &to, 90).unwrap();
        writer.finish().unwrap();
        let references = CrossReferences::open(&references).unwrap();
        let picked = read_picked(
            "[Family]\nFoes\tEnemies and foes\tGEN 33:4\nEsau\tEsau\tGEN 33:4; GEN 33:9\n",
        )
        .unwrap();
        let summary = import(&entries, &bible, &references, &picked, &out, &info("nave")).unwrap();
        assert_eq!(
            summary,
            Summary {
                topics: 3,
                passages: 4,
                unknown: 1,
                unlinked: 1
            }
        );

        let topics = Topics::open(&out).unwrap();
        // Capitals become small letters but where the KJV keeps them.
        assert_eq!(
            topics.names().unwrap(),
            ["Esau", "Forgiveness", "Enemies and foes"]
        );
        // The themes picked, the one Nave has not made of its verses, and the verses chosen first.
        let best = |name| {
            let best = topics.topic(name).unwrap().unwrap().best;
            best.iter().map(ToString::to_string).collect::<Vec<_>>()
        };
        assert_eq!(best("Esau"), ["GEN 33:4", "GEN 33:9"]);
        assert_eq!(best("Enemies and foes"), ["GEN 33:4", "GEN 33:1"]);
        assert_eq!(best("Forgiveness")[0], "2JN 1:6");
        assert_eq!(topics.picked().unwrap()[0].topics[0].name, "Foes");
        let astray = read_picked("[Family]\nFoes\tNo such\tGEN 33:4").unwrap();
        let out = dir.path().join("astray.sqlite");
        assert!(import(&entries, &bible, &references, &astray, &out, &info("nave")).is_err());
        let topic = topics.topic("Forgiveness").unwrap().unwrap();
        let lines: Vec<(bool, String, Vec<String>)> = topic
            .lines
            .iter()
            .map(|line| {
                let passages = line.passages.iter().map(ToString::to_string).collect();
                (line.heading, line.text(), passages)
            })
            .collect();
        assert_eq!(
            lines,
            [
                (
                    true,
                    "Of enemies of God".into(),
                    vec!["GEN 33:4-5".into(), "2JN 1:6".into()]
                ),
                (true, "Instances of".into(), vec![]),
                (
                    false,
                    "Esau forgives Jacob".into(),
                    vec!["GEN 33:1-31".into()]
                ),
                (false, "See Enemies and foes, Aaron & moon".into(), vec![]),
                (true, "Of sins".into(), vec![]),
            ]
        );
        // ENEMIES is found by the name it starts.
        let see = &topic.lines[3].words;
        assert_eq!(see[1].topic.as_deref(), Some("Enemies and foes"));
        assert_eq!(see[3].topic, None);
        assert_eq!(topics.chapter("GEN", 33).unwrap().len(), 5);
    }
}

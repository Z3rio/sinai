//! What a topical index says first: which of a topic's many passages to show before the others,
//! and the list of topics most readers look for, with the verses chosen for each by hand
//! (`data/themes`).
//!
//! Nave lists a topic's passages by subject and in the order of the books, so the best known
//! ones can be anywhere. A passage weighs as much as readers have voted for the cross-references
//! that lead to it, more when the verse says the topic's own word, and less the longer it is or
//! when it is only an instance of the topic.

use std::collections::{HashMap, HashSet};

use bible_core::content::{Node, Reference};
use bible_core::module::{CrossReferences, Module, Topic};

use crate::Error;

/// How many passages of a topic are ranked.
const BEST: usize = 60;
/// How many verses of a long passage are looked at.
const READ: u16 = 10;

/// A theme of the list readers see first.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Picked {
    /// The heading it stands under.
    pub heading: String,
    /// What it is called there: "Greed".
    pub name: String,
    /// The topic it opens: "Covetousness".
    pub topic: String,
    /// The verses to show first.
    pub verses: Vec<Reference>,
}

/// Reads the list: a heading in brackets, then a theme a line, with its name, its topic and its
/// verses (`JHN 3:16; ROM 5:8`) between tabs. A line that starts with `#` is a remark.
pub fn read_picked(text: &str) -> Result<Vec<Picked>, Error> {
    let mut heading = None;
    let mut picked = Vec::new();
    for line in text.lines().map(str::trim_end) {
        let wrong = |why: &str| Error::Damaged(format!("the list of themes, {line:?}: {why}"));
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some(name) = line
            .strip_prefix('[')
            .and_then(|name| name.strip_suffix(']'))
        {
            heading = Some(name.to_owned());
            continue;
        }
        let [name, topic, verses] = line.split('\t').collect::<Vec<_>>()[..] else {
            return Err(wrong("not a name, a topic and verses"));
        };
        picked.push(Picked {
            heading: heading.clone().ok_or_else(|| wrong("under no heading"))?,
            name: name.to_owned(),
            topic: topic.to_owned(),
            verses: verses
                .split("; ")
                .map(str::parse)
                .collect::<Result<_, _>>()
                .map_err(|why: String| wrong(&why))?,
        });
    }
    Ok(picked)
}

type Verse = (String, u16, u16);

/// What is known of each verse: its words, and how much the cross-references lead to it.
pub struct Weights {
    words: HashMap<Verse, Vec<String>>,
    votes: HashMap<Verse, f64>,
}

impl Weights {
    pub fn from(bible: &Module, links: &CrossReferences) -> Result<Self, Error> {
        let mut words = HashMap::new();
        let mut chapters = HashSet::new();
        bible.each_verse(|book, chapter, verse, nodes| {
            chapters.insert((book.to_owned(), chapter));
            let text: String = nodes
                .iter()
                .filter_map(|node| match node {
                    Node::Text(run) => Some(run.text.as_str()),
                    _ => None,
                })
                .collect();
            let said = text
                .split(|c: char| !c.is_alphabetic())
                .filter(|word| !word.is_empty())
                .map(str::to_lowercase)
                .collect();
            words.insert((book.to_owned(), chapter, verse), said);
        })?;
        let mut votes: HashMap<Verse, f64> = HashMap::new();
        for (book, chapter) in chapters {
            for link in links.chapter(&book, chapter)? {
                let verses = verses_of(&link.to);
                let each = f64::from(link.votes) / f64::from(length(&link.to)).sqrt();
                for verse in verses {
                    *votes.entry(verse).or_default() += each;
                }
            }
        }
        Ok(Self { words, votes })
    }

    /// Whether the Bible has the passage's first and last verse.
    pub fn has(&self, passage: &Reference) -> bool {
        let at = |chapter, verse| {
            self.words
                .contains_key(&(passage.book.clone(), chapter, verse))
        };
        at(passage.chapter, passage.verse) && at(passage.end_chapter, passage.end_verse)
    }

    /// A topic's passages, those that say most of it first, after the ones `chosen` by hand. No
    /// verse comes twice.
    pub fn best(&self, topic: &Topic, chosen: &[Reference]) -> Vec<Reference> {
        let stems: Vec<String> = topic
            .name
            .split(|c: char| !c.is_alphabetic())
            .map(str::to_lowercase)
            .filter(|word| {
                word.len() > 2 && !["the", "and", "for", "from", "god"].contains(&&**word)
            })
            .map(|word| stem(&word).to_owned())
            .collect();
        // Each passage's best score, how many lines name it, and where it came first.
        let mut scores: HashMap<&Reference, (f64, u32, usize)> = HashMap::new();
        let mut instances = false;
        for line in &topic.lines {
            if line.heading {
                let about = line.text().to_lowercase();
                instances = about.contains("instance") || about.contains("exempl");
            }
            for passage in &line.passages {
                let score = self.score(passage, &stems) * if instances { 0.45 } else { 1.0 };
                let first = scores.len();
                let known = scores.entry(passage).or_insert((0.0, 0, first));
                known.0 = known.0.max(score);
                known.1 += 1;
            }
        }
        let mut ranked: Vec<(f64, usize, &Reference)> = scores
            .into_iter()
            .map(|(passage, (score, lines, first))| {
                (score * (1.0 + 0.3 * f64::from(lines - 1)), first, passage)
            })
            .collect();
        ranked.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(&b.1)));
        let mut shown = HashSet::new();
        chosen
            .iter()
            .chain(ranked.into_iter().map(|(_, _, passage)| passage))
            .filter(|passage| {
                let verses = verses_of(passage);
                let new = verses.iter().all(|verse| !shown.contains(verse));
                if new {
                    shown.extend(verses);
                }
                new
            })
            .take(BEST)
            .cloned()
            .collect()
    }

    fn score(&self, passage: &Reference, stems: &[String]) -> f64 {
        let verses = verses_of(passage);
        let votes = verses
            .iter()
            .filter_map(|verse| self.votes.get(verse))
            .fold(0.0, |most: f64, votes| most.max(*votes));
        let says = verses
            .iter()
            .filter_map(|verse| self.words.get(verse))
            .flatten()
            .any(|word| stems.iter().any(|stem| holds(word, stem)));
        (votes + 20.0).sqrt() * if says { 2.2 } else { 1.0 }
            / (1.0 + 0.08 * f64::from(length(passage) - 1))
    }
}

/// How many verses a passage has, one that runs into another chapter counted as a long one.
fn length(passage: &Reference) -> u16 {
    if passage.end_chapter == passage.chapter {
        passage.end_verse - passage.verse + 1
    } else {
        3 * READ
    }
}

/// The verses of a passage, the first [`READ`] of a long one.
fn verses_of(passage: &Reference) -> Vec<Verse> {
    (0..length(passage).min(READ))
        .map(|at| (passage.book.clone(), passage.chapter, passage.verse + at))
        .collect()
}

/// Whether `word` is of the same root as `stem`, itself or denied: "unfaithful".
fn holds(word: &str, stem: &str) -> bool {
    [Some(word), word.strip_prefix("un"), word.strip_prefix("in")]
        .into_iter()
        .flatten()
        .any(|word| word.starts_with(stem))
}

/// A word without its ending: "forgiveness" is "forgiv", which "forgiving" starts with too.
fn stem(word: &str) -> &str {
    [
        "fulness", "fullness", "eness", "iness", "ness", "ing", "ion", "ity", "ance", "ence",
        "ment", "ous", "ed", "es", "s", "y", "e",
    ]
    .iter()
    .find_map(|ending| word.strip_suffix(ending).filter(|rest| rest.len() >= 3))
    .unwrap_or(word)
}

#[cfg(test)]
mod tests {
    use bible_core::module::{
        CrossReferenceWriter, ModuleInfo, ModuleWriter, TopicLine, TopicWords,
    };
    use tempfile::TempDir;

    use super::*;

    fn at(text: &str) -> Reference {
        text.parse().unwrap()
    }

    #[test]
    fn the_list_is_read_with_its_headings_and_a_line_astray_is_refused() {
        let picked = read_picked(
            "# A remark\n[Sins]\nGreed\tCovetousness\tLUK 12:15; HEB 13:5\n\n[Hope]\nHeaven\tHeaven\tJHN 14:2-3\n",
        )
        .unwrap();
        assert_eq!(
            picked,
            [
                Picked {
                    heading: "Sins".into(),
                    name: "Greed".into(),
                    topic: "Covetousness".into(),
                    verses: vec![at("LUK 12:15"), at("HEB 13:5")],
                },
                Picked {
                    heading: "Hope".into(),
                    name: "Heaven".into(),
                    topic: "Heaven".into(),
                    verses: vec![at("JHN 14:2-3")],
                },
            ]
        );
        assert!(read_picked("Greed\tGreed\tLUK 12:15").is_err());
        assert!(read_picked("[Sins]\nGreed\tGreed\tLUK 12").is_err());
        assert!(read_picked("[Sins]\nGreed LUK 12:15").is_err());
    }

    #[test]
    fn the_verses_that_say_most_of_a_topic_come_first() {
        let dir = TempDir::new().unwrap();
        let info = ModuleInfo {
            id: "kjv".into(),
            name: "KJV".into(),
            abbreviation: "KJV".into(),
            language: "en".into(),
            license: "Public domain".into(),
            source: None,
        };
        let path = dir.path().join("kjv.sqlite");
        let mut writer = ModuleWriter::create(&path, &info).unwrap();
        writer.add_book("EPH", "Ephesians").unwrap();
        for verse in 1..=32 {
            let text = match verse {
                5 => "Unforgiving men there were",
                32 => "Forgiving one another",
                _ => "And it was so",
            };
            writer
                .add_verse("EPH", 4, verse, &[Node::text(text)])
                .unwrap();
        }
        writer.finish().unwrap();
        let links = dir.path().join("links.sqlite");
        let mut writer = CrossReferenceWriter::create(&links, &info).unwrap();
        writer.add_book("EPH", "Ephesians").unwrap();
        writer.add("EPH", 4, 1, &at("EPH 4:20"), 400).unwrap();
        writer.add("EPH", 4, 1, &at("EPH 4:32"), 300).unwrap();
        writer.finish().unwrap();
        let weights = Weights::from(
            &Module::open(&path).unwrap(),
            &CrossReferences::open(&links).unwrap(),
        )
        .unwrap();

        let line = |about: &str, passages: &[&str]| TopicLine {
            heading: true,
            words: vec![TopicWords {
                text: about.into(),
                topic: None,
            }],
            passages: passages.iter().map(|text| at(text)).collect(),
        };
        let topic = Topic {
            name: "Forgiveness".into(),
            lines: vec![
                line("Of enemies", &["EPH 4:1", "EPH 4:20", "EPH 4:31-32"]),
                line("Instances of", &["EPH 4:5"]),
                line("Of sins", &["EPH 4:32"]),
            ],
            best: vec![],
        };
        let shown = |chosen: &[Reference]| -> Vec<String> {
            let best = weights.best(&topic, chosen);
            best.iter().map(ToString::to_string).collect()
        };
        // The verse with the word and many votes, once; the most voted without the word; an
        // instance with the word; one with neither.
        assert_eq!(shown(&[]), ["EPH 4:32", "EPH 4:20", "EPH 4:1", "EPH 4:5"]);
        assert_eq!(
            shown(&[at("EPH 4:1")]),
            ["EPH 4:1", "EPH 4:32", "EPH 4:20", "EPH 4:5"]
        );
        assert!(weights.has(&at("EPH 4:31-32")));
        assert!(!weights.has(&at("EPH 4:31-33")));
    }
}

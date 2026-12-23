//! Full-text search over one module.
//!
//! A [`SearchIndex`] lists, for every word in a module, the verses it occurs in and where. It is
//! built once from the module's text and kept in memory: the King James Version with the
//! Apocrypha takes a moment to index and a few megabytes to hold, after which a search takes
//! milliseconds.
//!
//! # What counts as a word
//!
//! A word is a run of letters and digits. Everything else separates words, apostrophes and
//! hyphens included, so "LORD's" is the words `lord` and `s`. Case does not matter. Accents do:
//! in Swedish, `å`, `ä` and `ö` are letters of their own, and "får" (sheep) is not "far"
//! (father). The text searched is what a verse says, without its headings and footnotes.
//!
//! # What a search can say
//!
//! - `shepherd` finds verses with that whole word.
//! - `love*` finds words that start with "love": love, loved, loveth.
//! - `faith hope` finds verses that have both words, anywhere in the verse.
//! - `"only begotten"` finds the words next to each other, in that order. A piece written with
//!   punctuation inside, such as `Beth-el`, is read the same way.
//!
//! A search that finds nothing says what may have been meant, when a word in it is a slip or two
//! away from one the text has: `love your enemys` suggests `love your enemies`.

use std::cmp::Reverse;
use std::collections::HashMap;
use std::ops::Range;

use serde::Serialize;

use crate::Result;
use crate::content::{Mark, Node};
use crate::module::Module;

/// The words of every verse in a module, ready to be searched.
pub struct SearchIndex {
    /// Book codes in canonical order.
    books: Vec<String>,
    /// Every verse, in canonical order. A verse is referred to by its place in this list.
    verses: Vec<VerseKey>,
    /// Every distinct word, lowercased and sorted, so words sharing a beginning sit together.
    vocabulary: Vec<String>,
    /// For each word of the vocabulary, where it occurs, sorted by verse and position.
    postings: Vec<Vec<Posting>>,
}

#[derive(Debug, Clone, Copy)]
struct VerseKey {
    book: u16,
    chapter: u16,
    verse: u16,
}

/// One occurrence of a word: the verse, and how many words into the verse it stands.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
struct Posting {
    verse: u32,
    position: u16,
}

/// A verse that matched, with the positions of the words that made it match.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Found {
    verse: u32,
    positions: Vec<u16>,
}

/// What a search found, ready to show.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct SearchResults {
    /// How many verses matched in all.
    pub total: usize,
    /// How many verses matched in each book, in canonical order. Books without a match are left
    /// out.
    pub books: Vec<BookCount>,
    /// The verses asked for, in canonical order.
    pub verses: Vec<FoundVerse>,
    /// When nothing matched: the query with its misspelt words put right, if that finds something.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suggestion: Option<String>,
}

/// How many verses of one book matched.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct BookCount {
    /// The USFM book code.
    pub book: String,
    /// The number of verses that matched.
    pub count: usize,
}

/// A verse that matched, with the words that matched marked.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct FoundVerse {
    /// The USFM book code.
    pub book: String,
    /// The chapter number.
    pub chapter: u16,
    /// The verse number.
    pub verse: u16,
    /// The verse's text in pieces. Joined, they read as the verse.
    pub segments: Vec<Segment>,
}

/// A piece of a found verse's text.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Segment {
    /// The characters of this piece.
    pub text: String,
    /// Whether these are words the search was looking for.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub hit: bool,
    /// How the text is set apart in the verse, as in [`crate::content::Text::marks`].
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub marks: Vec<Mark>,
}

impl SearchIndex {
    /// Reads every verse of `module` and indexes its words.
    pub fn build(module: &Module) -> Result<Self> {
        let mut books: Vec<String> = Vec::new();
        let mut verses = Vec::new();
        let mut ids: HashMap<String, usize> = HashMap::new();
        let mut lists: Vec<Vec<Posting>> = Vec::new();
        // Most words have been seen before, so they are lowercased into one reused buffer and
        // only copied when new.
        let mut word = String::new();

        module.each_verse(|book, chapter, verse, nodes| {
            if books.last().is_none_or(|last| last != book) {
                books.push(book.to_owned());
            }
            let id = u32::try_from(verses.len()).unwrap_or(u32::MAX);
            verses.push(VerseKey {
                book: u16::try_from(books.len() - 1).unwrap_or(u16::MAX),
                chapter,
                verse,
            });

            let (text, _) = searchable(&nodes);
            for (position, range) in words(&text).into_iter().enumerate() {
                word.clear();
                word.extend(text[range].chars().flat_map(char::to_lowercase));
                let id_of_word = if let Some(&known) = ids.get(&word) {
                    known
                } else {
                    ids.insert(word.clone(), lists.len());
                    lists.push(Vec::new());
                    lists.len() - 1
                };
                lists[id_of_word].push(Posting {
                    verse: id,
                    position: u16::try_from(position).unwrap_or(u16::MAX),
                });
            }
        })?;

        let mut sorted: Vec<(String, usize)> = ids.into_iter().collect();
        sorted.sort_unstable();
        let mut vocabulary = Vec::with_capacity(sorted.len());
        let mut postings = Vec::with_capacity(sorted.len());
        for (word, id) in sorted {
            vocabulary.push(word);
            postings.push(std::mem::take(&mut lists[id]));
        }

        Ok(Self {
            books,
            verses,
            vocabulary,
            postings,
        })
    }

    /// Searches for `query` and returns the matching verses from `offset`, at most `limit` of
    /// them, along with how many matched in all and in each book.
    ///
    /// `module` must be the module the index was built from: the verses' text is read from it.
    pub fn search(
        &self,
        module: &Module,
        query: &str,
        offset: usize,
        limit: usize,
    ) -> Result<SearchResults> {
        let found = self.find(&Query::parse(query));

        let mut books: Vec<BookCount> = Vec::new();
        for hit in &found {
            let code = &self.books[usize::from(self.verses[hit.verse as usize].book)];
            match books.last_mut() {
                Some(count) if count.book == *code => count.count += 1,
                _ => books.push(BookCount {
                    book: code.clone(),
                    count: 1,
                }),
            }
        }

        let verses = found
            .iter()
            .skip(offset)
            .take(limit)
            .map(|hit| {
                let key = self.verses[hit.verse as usize];
                let book = &self.books[usize::from(key.book)];
                let nodes = module.verse(book, key.chapter, key.verse)?;
                Ok(FoundVerse {
                    book: book.clone(),
                    chapter: key.chapter,
                    verse: key.verse,
                    segments: highlight(&nodes, &hit.positions),
                })
            })
            .collect::<Result<_>>()?;

        Ok(SearchResults {
            total: found.len(),
            books,
            verses,
            suggestion: if found.is_empty() {
                self.suggest(query)
            } else {
                None
            },
        })
    }

    /// `query` with each word the text does not have changed to a close one it has, if the whole
    /// then finds something.
    fn suggest(&self, query: &str) -> Option<String> {
        let mut unknown: Vec<(Range<usize>, Vec<&str>)> = Vec::new();
        for range in words(query) {
            let word = query[range.clone()].to_lowercase();
            if query[range.end..].starts_with('*') || self.vocabulary.binary_search(&word).is_ok() {
                continue;
            }
            unknown.push((range, self.close_to(&word)));
        }
        // Each word as its closest, but for one at a time, which goes through all of its own.
        for (at, (_, choices)) in unknown.iter().enumerate() {
            for choice in choices {
                let mut text = query.to_owned();
                for (other, (range, close)) in unknown.iter().enumerate().rev() {
                    let word = if other == at { choice } else { close.first()? };
                    text.replace_range(range.clone(), word);
                }
                if !self.find(&Query::parse(&text)).is_empty() {
                    return Some(text);
                }
            }
        }
        None
    }

    /// The words of the text that `word` may be a misspelling of, the closest and then the most
    /// common first. The first letter is taken to be right, as it nearly always is.
    fn close_to(&self, word: &str) -> Vec<&str> {
        let letters: Vec<char> = word.chars().collect();
        let allowed = match letters.len() {
            0..=3 => return Vec::new(),
            4..=5 => 1,
            _ => 2,
        };
        let mut close: Vec<(usize, Reverse<usize>, &str)> = self
            .vocabulary
            .iter()
            .zip(&self.postings)
            .filter(|(known, _)| known.starts_with(letters[0]))
            .filter_map(|(known, postings)| {
                let slips = slips(&letters, &known.chars().collect::<Vec<_>>());
                (slips <= allowed).then_some((slips, Reverse(postings.len()), known.as_str()))
            })
            .collect();
        close.sort_unstable();
        close.truncate(CHOICES);
        close.into_iter().map(|(_, _, known)| known).collect()
    }

    /// Every verse that has all of the query's terms, in canonical order.
    fn find(&self, query: &Query) -> Vec<Found> {
        let mut terms = query.terms.iter().map(|term| self.term(term));
        let Some(mut found) = terms.next() else {
            return Vec::new();
        };
        for other in terms {
            let mut theirs = other.into_iter().peekable();
            let mut both = Vec::new();
            for (verse, mut positions) in found {
                while theirs.next_if(|(next, _)| *next < verse).is_some() {}
                if let Some((next, more)) = theirs.peek()
                    && *next == verse
                {
                    positions.extend(more);
                    both.push((verse, positions));
                }
            }
            found = both;
        }
        found
            .into_iter()
            .map(|(verse, mut positions)| {
                positions.sort_unstable();
                positions.dedup();
                Found { verse, positions }
            })
            .collect()
    }

    /// The verses where a term occurs, in order, each with the positions of the words it covers.
    fn term(&self, term: &Term) -> Vec<(u32, Vec<u16>)> {
        let lists: Vec<Vec<Posting>> = term.words.iter().map(|word| self.matches(word)).collect();
        let Some((first, rest)) = lists.split_first() else {
            return Vec::new();
        };
        let length = u16::try_from(lists.len()).unwrap_or(u16::MAX);

        let mut found: Vec<(u32, Vec<u16>)> = Vec::new();
        for start in first {
            // Each further word of a phrase must stand right after the one before it.
            let in_a_row = (1..length).zip(rest).all(|(offset, list)| {
                start.position.checked_add(offset).is_some_and(|position| {
                    list.binary_search(&Posting {
                        verse: start.verse,
                        position,
                    })
                    .is_ok()
                })
            });
            if !in_a_row {
                continue;
            }
            let covered = (0..length).filter_map(|offset| start.position.checked_add(offset));
            match found.last_mut() {
                Some((verse, positions)) if *verse == start.verse => positions.extend(covered),
                _ => found.push((start.verse, covered.collect())),
            }
        }
        found
    }

    /// Every occurrence of the words a pattern matches, sorted.
    fn matches(&self, pattern: &Pattern) -> Vec<Posting> {
        if !pattern.prefix {
            return self
                .vocabulary
                .binary_search(&pattern.word)
                .map(|index| self.postings[index].clone())
                .unwrap_or_default();
        }
        let start = self
            .vocabulary
            .partition_point(|word| word.as_str() < pattern.word.as_str());
        let mut found: Vec<Posting> = self.vocabulary[start..]
            .iter()
            .zip(&self.postings[start..])
            .take_while(|(word, _)| word.starts_with(&pattern.word))
            .flat_map(|(_, postings)| postings.iter().copied())
            .collect();
        found.sort_unstable();
        found
    }
}

/// What the reader typed, read as terms that a verse must all contain.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Query {
    terms: Vec<Term>,
}

/// One thing a found verse must contain: a word, or several words in a row.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Term {
    words: Vec<Pattern>,
}

/// One word of a term, lowercased, perhaps only the start of a word.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Pattern {
    word: String,
    prefix: bool,
}

const QUOTES: [char; 3] = ['"', '\u{201C}', '\u{201D}'];

impl Query {
    /// Reads a query as described in the [module documentation](self). A quotation mark left
    /// open closes at the end, so a query reads sensibly while it is still being typed.
    pub fn parse(text: &str) -> Self {
        let mut terms = Vec::new();
        let mut piece = String::new();
        let mut quoted = false;
        for character in text.chars() {
            if QUOTES.contains(&character) {
                push_term(&mut terms, &piece);
                piece.clear();
                quoted = !quoted;
            } else if character.is_whitespace() && !quoted {
                push_term(&mut terms, &piece);
                piece.clear();
            } else {
                piece.push(character);
            }
        }
        push_term(&mut terms, &piece);
        Self { terms }
    }

    /// Whether the query has nothing to search for, as when it is only spaces or punctuation.
    pub fn is_empty(&self) -> bool {
        self.terms.is_empty()
    }
}

/// Adds the words of a piece of the query as one term. Several words make a phrase.
fn push_term(terms: &mut Vec<Term>, piece: &str) {
    let words: Vec<Pattern> = words(piece)
        .into_iter()
        .map(|range| Pattern {
            prefix: piece[range.end..].starts_with('*'),
            word: piece[range].to_lowercase(),
        })
        .collect();
    if !words.is_empty() {
        terms.push(Term { words });
    }
}

/// How many close words are tried for a misspelt one.
const CHOICES: usize = 12;

/// How many slips of the pen turn one word into the other: a letter too many, one too few, a
/// wrong one, or two that changed places.
fn slips(one: &[char], other: &[char]) -> usize {
    let mut before: Vec<usize> = Vec::new();
    let mut last: Vec<usize> = (0..=other.len()).collect();
    for (i, a) in one.iter().enumerate() {
        let mut row = vec![i + 1];
        for (j, b) in other.iter().enumerate() {
            let mut fewest = (last[j] + usize::from(a != b))
                .min(last[j + 1] + 1)
                .min(row[j] + 1);
            if i > 0 && j > 0 && *a == other[j - 1] && one[i - 1] == *b {
                fewest = fewest.min(before[j - 1] + 1);
            }
            row.push(fewest);
        }
        before = std::mem::replace(&mut last, row);
    }
    last[other.len()]
}

/// Where the words of `text` are.
pub(crate) fn words(text: &str) -> Vec<Range<usize>> {
    let mut found = Vec::new();
    let mut start = None;
    for (index, character) in text.char_indices() {
        match (character.is_alphanumeric(), start) {
            (true, None) => start = Some(index),
            (false, Some(from)) => {
                found.push(from..index);
                start = None;
            }
            _ => {}
        }
    }
    if let Some(from) = start {
        found.push(from..text.len());
    }
    found
}

/// The text of a verse as it is searched: its runs of text in order, with a line feed wherever
/// something else (a break, a heading, a note) stands between them, so that words on either
/// side never run together. Also returns where each text node's run sits in that text.
pub(crate) fn searchable(nodes: &[Node]) -> (String, Vec<Option<Range<usize>>>) {
    let mut text = String::new();
    let runs = nodes
        .iter()
        .map(|node| match node {
            Node::Text(run) => {
                let start = text.len();
                text.push_str(&run.text);
                Some(start..text.len())
            }
            Node::Break(_) | Node::Heading(_) | Node::Note(_) => {
                text.push('\n');
                None
            }
        })
        .collect();
    (text, runs)
}

/// Cuts a verse's text into segments, marking the words at `positions`. Neighbouring marked
/// words are marked together with the space between them, so a phrase reads as one.
fn highlight(nodes: &[Node], positions: &[u16]) -> Vec<Segment> {
    let (text, runs) = searchable(nodes);

    let mut hits: Vec<Range<usize>> = Vec::new();
    let mut previous: Option<usize> = None;
    for (position, range) in words(&text).into_iter().enumerate() {
        let wanted = u16::try_from(position).is_ok_and(|key| positions.binary_search(&key).is_ok());
        if !wanted {
            continue;
        }
        match hits.last_mut() {
            Some(last) if previous.is_some_and(|before| before + 1 == position) => {
                last.end = range.end;
            }
            _ => hits.push(range),
        }
        previous = Some(position);
    }

    let mut segments: Vec<Segment> = Vec::new();
    for (node, run) in nodes.iter().zip(runs) {
        match (node, run) {
            (Node::Text(content), Some(run)) => {
                let mut cursor = run.start;
                for hit in &hits {
                    let start = hit.start.clamp(run.start, run.end);
                    let end = hit.end.clamp(run.start, run.end);
                    if start == end {
                        continue;
                    }
                    push_segment(&mut segments, &text[cursor..start], false, &content.marks);
                    push_segment(&mut segments, &text[start..end], true, &content.marks);
                    cursor = end;
                }
                push_segment(&mut segments, &text[cursor..run.end], false, &content.marks);
            }
            // A break between two runs of text still separates their words when shown on one line.
            (Node::Break(_), _)
                if segments
                    .last()
                    .is_some_and(|last| !last.text.ends_with(char::is_whitespace)) =>
            {
                push_segment(&mut segments, " ", false, &[]);
            }
            _ => {}
        }
    }

    if let Some(first) = segments.first_mut() {
        first.text = first.text.trim_start().to_owned();
    }
    if let Some(last) = segments.last_mut() {
        last.text = last.text.trim_end().to_owned();
    }
    segments.retain(|segment| !segment.text.is_empty());
    segments
}

/// Adds text to the segments, joining it to the last one when it looks the same.
fn push_segment(segments: &mut Vec<Segment>, text: &str, hit: bool, marks: &[Mark]) {
    if text.is_empty() {
        return;
    }
    match segments.last_mut() {
        Some(last) if last.hit == hit && last.marks == marks => last.text.push_str(text),
        _ => segments.push(Segment {
            text: text.to_owned(),
            hit,
            marks: marks.to_vec(),
        }),
    }
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use tempfile::TempDir;

    use super::*;
    use crate::content::Text;
    use crate::module::{ModuleInfo, ModuleWriter};

    fn text(words: &str) -> Node {
        Node::text(words)
    }

    fn marked(words: &str, mark: Mark) -> Node {
        Node::Text(Text {
            text: words.into(),
            strong: Vec::new(),
            marks: vec![mark],
            reference: None,
        })
    }

    /// A few verses, with John written before Psalms to show that results come in canon order.
    fn module(dir: &TempDir) -> Module {
        let path = dir.path().join("search.sqlite");
        let info = ModuleInfo {
            id: "test".into(),
            name: "Test Version".into(),
            abbreviation: "TV".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        };
        let mut writer = ModuleWriter::create(&path, &info).unwrap();
        writer.add_book("JHN", "John").unwrap();
        writer.add_book("PSA", "Psalms").unwrap();
        writer
            .add_verse(
                "JHN",
                3,
                16,
                &[
                    text("For God so loved the world, that he gave his only begotten "),
                    marked("Son", Mark::WordsOfJesus),
                    text("."),
                ],
            )
            .unwrap();
        writer
            .add_verse("JHN", 10, 11, &[text("I am the good shepherd.")])
            .unwrap();
        writer
            .add_verse(
                "PSA",
                23,
                1,
                &[
                    Node::Heading(crate::content::Heading {
                        heading: crate::content::HeadingKind::Summary,
                        text: "The good shepherd's care.".into(),
                    }),
                    Node::Heading(crate::content::Heading {
                        heading: crate::content::HeadingKind::Title,
                        text: "A Psalm of David.".into(),
                    }),
                    Node::line(1),
                    text("The "),
                    marked("LORD", Mark::DivineName),
                    text(" is my shepherd;"),
                    Node::line(2),
                    text("I shall not want."),
                    Node::Note(crate::content::Note {
                        note: "Or, lack.".into(),
                    }),
                ],
            )
            .unwrap();
        writer
            .add_verse(
                "PSA",
                23,
                2,
                &[text("He leadeth me beside the still waters.")],
            )
            .unwrap();
        writer.finish().unwrap();
        Module::open(&path).unwrap()
    }

    fn places(results: &SearchResults) -> Vec<String> {
        results
            .verses
            .iter()
            .map(|found| format!("{} {}:{}", found.book, found.chapter, found.verse))
            .collect()
    }

    fn search(query: &str) -> SearchResults {
        let dir = TempDir::new().unwrap();
        let module = module(&dir);
        SearchIndex::build(&module)
            .unwrap()
            .search(&module, query, 0, 100)
            .unwrap()
    }

    #[test]
    fn words_are_runs_of_letters_and_digits() {
        let text = "the LORD's 12 Beth-el, får";
        let found: Vec<&str> = words(text).into_iter().map(|range| &text[range]).collect();
        assert_eq!(found, ["the", "LORD", "s", "12", "Beth", "el", "får"]);
    }

    #[test]
    fn a_search_that_finds_nothing_says_what_may_have_been_meant() {
        let suggested = |query: &str| search(query).suggestion;
        assert_eq!(suggested("good shephard").as_deref(), Some("good shepherd"));
        // Two letters that changed places are one slip, and the rest stays as it was typed.
        assert_eq!(
            suggested("\u{201C}olny Begotton\u{201D}").as_deref(),
            Some("\u{201C}only begotten\u{201D}")
        );
        assert_eq!(
            suggested("dhepherd"),
            None,
            "the first letter is taken to be right"
        );
        // The closest word is of no use where the whole then finds nothing.
        assert_eq!(suggested("begotton shepherd"), None);
        // Words the text has, words too short to tell, the start of a word, and nothing like it.
        for query in ["shepherd world", "gud", "shephard*", "telephone", ""] {
            assert_eq!(suggested(query), None, "{query}");
        }
        assert_eq!(suggested("shepherd"), None, "it found something");
    }

    #[test]
    fn a_query_reads_as_terms() {
        let query = Query::parse(r#"Faith love* "only begotten" Beth-el "open"#);
        let terms: Vec<Vec<(&str, bool)>> = query
            .terms
            .iter()
            .map(|term| {
                term.words
                    .iter()
                    .map(|word| (word.word.as_str(), word.prefix))
                    .collect()
            })
            .collect();
        assert_eq!(
            terms,
            [
                vec![("faith", false)],
                vec![("love", true)],
                vec![("only", false), ("begotten", false)],
                vec![("beth", false), ("el", false)],
                vec![("open", false)],
            ]
        );
        assert!(Query::parse(" , - ").is_empty());
    }

    #[test]
    fn finds_whole_words_in_canon_order_whatever_the_case() {
        let results = search("SHEPHERD");
        assert_eq!(places(&results), ["PSA 23:1", "JHN 10:11"]);
        assert_eq!(results.total, 2);
        assert_eq!(
            results.books,
            [
                BookCount {
                    book: "PSA".into(),
                    count: 1
                },
                BookCount {
                    book: "JHN".into(),
                    count: 1
                },
            ]
        );
        assert_eq!(search("shepher").total, 0);
    }

    #[test]
    fn a_star_finds_the_start_of_words() {
        assert_eq!(places(&search("shepher*")), ["PSA 23:1", "JHN 10:11"]);
        assert_eq!(places(&search("love*")), ["JHN 3:16"]);
    }

    #[test]
    fn every_term_must_be_in_the_verse() {
        assert_eq!(places(&search("shepherd lord")), ["PSA 23:1"]);
        assert_eq!(search("shepherd world").total, 0);
    }

    #[test]
    fn a_phrase_must_be_in_a_row_and_in_order() {
        assert_eq!(places(&search(r#""begotten son""#)), ["JHN 3:16"]);
        assert_eq!(search(r#""son begotten""#).total, 0);
        // Words on either side of a line of poetry still follow each other.
        assert_eq!(places(&search(r#""shepherd I shall""#)), ["PSA 23:1"]);
    }

    #[test]
    fn headings_and_notes_are_not_searched() {
        assert_eq!(search("david").total, 0);
        assert_eq!(search("lack").total, 0);
        // Nor is a chapter's summary.
        assert_eq!(search("care").total, 0);
    }

    #[test]
    fn found_words_are_marked_and_keep_their_marks() {
        let results = search(r#""the lord""#);
        let segments = &results.verses[0].segments;
        assert_eq!(
            segments,
            &[
                Segment {
                    text: "The ".into(),
                    hit: true,
                    marks: vec![],
                },
                Segment {
                    text: "LORD".into(),
                    hit: true,
                    marks: vec![Mark::DivineName],
                },
                Segment {
                    text: " is my shepherd; I shall not want.".into(),
                    hit: false,
                    marks: vec![],
                },
            ]
        );
    }

    #[test]
    fn a_page_of_results_still_counts_them_all() {
        let dir = TempDir::new().unwrap();
        let module = module(&dir);
        let index = SearchIndex::build(&module).unwrap();
        let page = index.search(&module, "the", 1, 1).unwrap();
        assert_eq!(page.total, 4);
        assert_eq!(places(&page), ["PSA 23:2"]);
        assert_eq!(index.search(&module, "", 0, 10).unwrap().total, 0);
    }
}

//! Reads one book in USFM, the plain-text markup most open Bible texts are published in.
//!
//! USFM marks structure with backslash markers: `\c 3` starts chapter 3, `\v 16` starts verse
//! 16, `\p` starts a paragraph, `\q1` a line of poetry, and pairs such as `\add ...\add*` wrap
//! a run of words. This reader keeps what the content model can express and drops the rest
//! (introductions, running headers, cross-reference notes).

use bible_core::content::{Break, BreakKind, Heading, HeadingKind, Mark, Node, Note, Text};

/// A book read from a USFM file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedBook {
    /// The book code from the `\id` line, or empty if the file has none.
    pub code: String,
    /// The book's short name from the `\h` line, falling back to the code.
    pub name: String,
    /// Every verse in the order it appears.
    pub verses: Vec<ParsedVerse>,
}

/// One verse read from a USFM file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedVerse {
    /// The chapter the verse is in.
    pub chapter: u16,
    /// The verse number.
    pub verse: u16,
    /// What the verse is made of.
    pub nodes: Vec<Node>,
}

/// Reads one USFM book.
///
/// This never fails: USFM in the wild is loosely followed, so anything not understood is
/// skipped. A file that is not a Bible book simply comes back with no verses.
pub fn parse(source: &str) -> ParsedBook {
    let mut parser = Parser::default();
    for token in Tokens::new(source) {
        match token {
            Token::Open(name) => parser.open(name),
            Token::Close(name) => parser.close(name),
            Token::Text(text) => parser.text(text),
        }
    }
    parser.finish()
}

enum Token<'a> {
    /// An opening marker such as `\v` or `\+w`, without the backslash and plus sign.
    Open(&'a str),
    /// A closing marker such as `\w*`, without the backslash, plus sign and asterisk.
    Close(&'a str),
    /// Everything between two markers.
    Text(&'a str),
}

struct Tokens<'a> {
    rest: &'a str,
}

impl<'a> Tokens<'a> {
    fn new(source: &'a str) -> Self {
        Self {
            rest: source.trim_start_matches('\u{feff}'),
        }
    }
}

impl<'a> Iterator for Tokens<'a> {
    type Item = Token<'a>;

    fn next(&mut self) -> Option<Token<'a>> {
        if self.rest.is_empty() {
            return None;
        }
        let Some(after) = self.rest.strip_prefix('\\') else {
            let end = self.rest.find('\\').unwrap_or(self.rest.len());
            let (text, rest) = self.rest.split_at(end);
            self.rest = rest;
            return Some(Token::Text(text));
        };

        // A plus sign marks a marker nested inside another; the nesting itself tells us nothing.
        let after = after.strip_prefix('+').unwrap_or(after);
        let end = after
            .find(|c: char| !c.is_ascii_alphanumeric())
            .unwrap_or(after.len());
        let (name, rest) = after.split_at(end);
        if let Some(rest) = rest.strip_prefix('*') {
            self.rest = rest;
            return Some(Token::Close(name));
        }
        // The single space or line break after an opening marker ends the marker.
        let mut chars = rest.chars();
        self.rest = match chars.next() {
            Some(c) if c.is_whitespace() => chars.as_str(),
            _ => rest,
        };
        Some(Token::Open(name))
    }
}

/// What a marker expects as its first word.
#[derive(Clone, Copy)]
enum Argument {
    BookCode,
    BookName,
    Chapter,
    Verse,
}

/// Where running text currently goes.
#[derive(Default)]
enum Sink {
    /// Into the current verse.
    #[default]
    Body,
    /// Into a heading that is being collected.
    Heading(HeadingKind, String),
    /// Nowhere: we are inside something we do not keep.
    Discard,
}

#[derive(Default)]
struct NoteInProgress {
    text: String,
    /// True while inside the part of a note that repeats its own reference.
    in_origin: bool,
    caller_seen: bool,
}

#[derive(Default)]
struct Parser {
    code: String,
    name: Option<String>,
    chapter: u16,
    verse: Option<u16>,
    nodes: Vec<Node>,
    /// Breaks and headings waiting for the text they introduce.
    pending: Vec<Node>,
    /// Footnotes met inside a heading, which has no place for them: they wait for the first
    /// words after it (the BSB's notes on a psalm's title).
    heading_notes: Vec<Node>,
    marks: Vec<Mark>,
    sink: Sink,
    argument: Option<Argument>,
    word: Option<String>,
    note: Option<NoteInProgress>,
    in_cross_reference: bool,
    verses: Vec<ParsedVerse>,
}

impl Parser {
    fn open(&mut self, name: &str) {
        self.argument = None;
        let (stem, level) = split_level(name);

        if self.in_cross_reference {
            return;
        }
        if stem == "w" {
            self.word = Some(String::new());
            return;
        }
        if let Some(note) = &mut self.note {
            note.in_origin = stem == "fr";
            return;
        }

        match stem {
            "id" => {
                self.end_heading();
                self.sink = Sink::Discard;
                self.argument = Some(Argument::BookCode);
            }
            "h" => {
                self.end_heading();
                self.sink = Sink::Discard;
                self.argument = Some(Argument::BookName);
            }
            "c" => {
                self.end_heading();
                self.end_verse();
                self.pending.clear();
                self.heading_notes.clear();
                self.sink = Sink::Body;
                self.argument = Some(Argument::Chapter);
            }
            "v" => {
                self.end_heading();
                self.end_verse();
                self.sink = Sink::Body;
                self.argument = Some(Argument::Verse);
            }
            "p" | "m" | "po" | "pr" | "cls" | "pmo" | "pm" | "pmc" | "pmr" | "pi" | "mi" | "nb"
            | "pc" | "ph" | "li" | "lh" | "lf" | "lim" => {
                self.start_block(BreakKind::Paragraph, None);
            }
            "q" | "qr" | "qc" | "qm" => self.start_block(BreakKind::Line, Some(level.unwrap_or(1))),
            "b" => self.start_block(BreakKind::Blank, None),
            "d" => {
                self.end_heading();
                self.sink = Sink::Heading(HeadingKind::Title, String::new());
            }
            "s" | "ms" | "qa" | "sp" => {
                self.end_heading();
                self.sink = Sink::Heading(HeadingKind::Section, String::new());
            }
            // A chapter description: what the chapter is about, printed at its head.
            "cd" => {
                self.end_heading();
                self.sink = Sink::Heading(HeadingKind::Summary, String::new());
            }
            "ide" | "usfm" | "sts" | "rem" | "toc" | "toca" | "mt" | "mte" | "mr" | "sr" | "r"
            | "cl" | "imt" | "imte" | "is" | "ip" | "ipi" | "im" | "imi" | "ipq" | "imq"
            | "ipr" | "iq" | "ib" | "ili" | "iot" | "io" | "iex" | "ie" => {
                self.end_heading();
                self.sink = Sink::Discard;
            }
            "f" | "fe" | "ef" => self.note = Some(NoteInProgress::default()),
            "x" | "ex" => self.in_cross_reference = true,
            "add" => self.marks.push(Mark::Added),
            "nd" => self.marks.push(Mark::DivineName),
            "wj" => self.marks.push(Mark::WordsOfJesus),
            "tl" => self.marks.push(Mark::Foreign),
            // Any other marker styles text in a way we do not model; its text is kept as is.
            _ => {}
        }
    }

    fn close(&mut self, name: &str) {
        let (stem, _) = split_level(name);
        match stem {
            "x" | "ex" => self.in_cross_reference = false,
            _ if self.in_cross_reference => {}
            "w" => {
                if let Some(word) = self.word.take() {
                    let (shown, attributes) = word.split_once('|').unwrap_or((&word, ""));
                    self.run(shown, strong_numbers(attributes));
                }
            }
            "f" | "fe" | "ef" => {
                let text = self.note.take().map(|note| collapse(&note.text));
                let Some(note) = text.filter(|text| !text.is_empty()) else {
                    return;
                };
                let note = Node::Note(Note { note });
                if matches!(self.sink, Sink::Heading(..)) {
                    self.heading_notes.push(note);
                } else if self.verse.is_some() && matches!(self.sink, Sink::Body) {
                    self.nodes.append(&mut self.pending);
                    self.nodes.push(note);
                }
            }
            "add" => self.unmark(Mark::Added),
            "nd" => self.unmark(Mark::DivineName),
            "wj" => self.unmark(Mark::WordsOfJesus),
            "tl" => self.unmark(Mark::Foreign),
            _ => {}
        }
    }

    fn text(&mut self, text: &str) {
        let text = match self.argument.take() {
            None => text,
            Some(Argument::BookCode) => {
                self.code = first_word(text).0.to_ascii_uppercase();
                return;
            }
            Some(Argument::BookName) => {
                self.name = Some(collapse(text));
                return;
            }
            Some(Argument::Chapter) => {
                self.chapter = leading_number(first_word(text).0).unwrap_or(0);
                return;
            }
            Some(Argument::Verse) => {
                let (number, rest) = first_word(text);
                self.verse = leading_number(number);
                rest
            }
        };
        if let Some(word) = &mut self.word {
            word.push_str(text);
        } else {
            self.run(text, Vec::new());
        }
    }

    /// Sends a run of text to wherever text currently goes.
    fn run(&mut self, text: &str, strong: Vec<String>) {
        if self.in_cross_reference {
            return;
        }
        if let Some(note) = &mut self.note {
            let text = if note.caller_seen {
                text
            } else {
                // A note opens with a caller, usually "+", that only says how to label it.
                note.caller_seen = true;
                first_word(text).1
            };
            if !note.in_origin {
                note.text.push_str(text);
            }
            return;
        }
        match &mut self.sink {
            Sink::Discard => {}
            Sink::Heading(_, heading) => heading.push_str(text),
            Sink::Body => {
                if self.verse.is_none() {
                    return;
                }
                let blank = strong.is_empty() && text.trim().is_empty();
                if blank && !self.pending.is_empty() {
                    // White space around a break belongs to the layout of the file.
                    return;
                }
                self.nodes.append(&mut self.pending);
                self.nodes.append(&mut self.heading_notes);
                self.nodes.push(Node::Text(Text {
                    text: text.to_owned(),
                    strong,
                    marks: self.marks.clone(),
                    reference: None,
                }));
            }
        }
    }

    fn start_block(&mut self, kind: BreakKind, level: Option<u8>) {
        self.end_heading();
        self.sink = Sink::Body;
        self.pending.push(Node::Break(Break { kind, level }));
    }

    fn end_heading(&mut self) {
        if let Sink::Heading(kind, text) = std::mem::take(&mut self.sink) {
            let text = collapse(&text);
            if !text.is_empty() {
                self.pending.push(Node::Heading(Heading {
                    heading: kind,
                    text,
                }));
            }
        }
    }

    fn end_verse(&mut self) {
        let nodes = tidy(std::mem::take(&mut self.nodes));
        let Some(verse) = self.verse.take() else {
            return;
        };
        // A verse needs words, or at least a note: a translation that leaves a verse out may
        // keep it as a note saying so.
        if !nodes
            .iter()
            .any(|node| matches!(node, Node::Text(_) | Node::Note(_)))
        {
            return;
        }
        // A verse split into parts (12a, 12b) arrives as two verses with the same number.
        if let Some(last) = self.verses.last_mut()
            && last.chapter == self.chapter
            && last.verse == verse
        {
            last.nodes.push(Node::text(" "));
            last.nodes.extend(nodes);
            last.nodes = tidy(std::mem::take(&mut last.nodes));
            return;
        }
        self.verses.push(ParsedVerse {
            chapter: self.chapter,
            verse,
            nodes,
        });
    }

    fn unmark(&mut self, mark: Mark) {
        if let Some(index) = self.marks.iter().rposition(|m| *m == mark) {
            self.marks.remove(index);
        }
    }

    fn finish(mut self) -> ParsedBook {
        self.end_verse();
        ParsedBook {
            name: self
                .name
                .filter(|name| !name.is_empty())
                .unwrap_or_else(|| self.code.clone()),
            code: self.code,
            verses: self.verses,
        }
    }
}

/// Splits a marker such as `q2` into its name and its number.
fn split_level(name: &str) -> (&str, Option<u8>) {
    let stem = name.trim_end_matches(|c: char| c.is_ascii_digit());
    (stem, name[stem.len()..].parse().ok())
}

/// Splits off the first word, returning it and whatever follows the space after it.
fn first_word(text: &str) -> (&str, &str) {
    let text = text.trim_start();
    match text.find(char::is_whitespace) {
        Some(end) => {
            let (word, rest) = text.split_at(end);
            let mut chars = rest.chars();
            chars.next();
            (word, chars.as_str())
        }
        None => (text, ""),
    }
}

/// Reads the number at the start of a word such as `12`, `12a` or `12-13`.
fn leading_number(word: &str) -> Option<u16> {
    let end = word
        .find(|c: char| !c.is_ascii_digit())
        .unwrap_or(word.len());
    word[..end].parse().ok()
}

/// Pulls Strong's numbers out of a word's attributes, such as `strong="G0746,G3056"`.
fn strong_numbers(attributes: &str) -> Vec<String> {
    let Some((_, after)) = attributes.split_once("strong=\"") else {
        return Vec::new();
    };
    let value = after.split_once('"').map_or(after, |(value, _)| value);
    value
        .split(|c: char| c == ',' || c.is_whitespace())
        .filter(|number| !number.is_empty())
        .map(normalise_strong)
        .collect()
}

/// Writes a Strong's number the usual way: an upper-case letter and no leading zeros.
fn normalise_strong(number: &str) -> String {
    let mut chars = number.chars();
    let Some(prefix) = chars.next().filter(char::is_ascii_alphabetic) else {
        return number.to_owned();
    };
    let digits = chars.as_str().trim_start_matches('0');
    let digits = if digits.is_empty() { "0" } else { digits };
    format!("{}{digits}", prefix.to_ascii_uppercase())
}

/// Squeezes every run of white space to one space and trims the ends.
fn collapse(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Squeezes runs of white space to one space but keeps a space at either end if there was one.
///
/// The paragraph sign some editions print inside the text is dropped: paragraphs are already
/// marked by breaks.
fn squeeze(text: &str) -> String {
    let mut squeezed = String::with_capacity(text.len());
    let mut last_was_space = false;
    for c in text.chars() {
        if c.is_whitespace() || c == '¶' {
            if !last_was_space {
                squeezed.push(' ');
            }
            last_was_space = true;
        } else {
            squeezed.push(c);
            last_was_space = false;
        }
    }
    squeezed
}

/// Cleans up the spacing of a verse and joins neighbouring runs that are alike.
pub(crate) fn tidy(nodes: Vec<Node>) -> Vec<Node> {
    let mut tidied: Vec<Node> = Vec::with_capacity(nodes.len());
    for node in nodes {
        match node {
            Node::Text(mut run) => {
                run.text = squeeze(&run.text);
                let follows_text = matches!(tidied.last(), Some(Node::Text(_) | Node::Note(_)));
                // Some print a space before a footnote's mark, which must not part a word from the
                // sign that closes it: "Sivan [note])".
                if matches!(tidied.last(), Some(Node::Note(_)))
                    && run
                        .text
                        .starts_with([')', '”', '?', '!', '.', ',', ';', ':', '—'])
                {
                    trim_end(&mut tidied);
                }
                if !follows_text {
                    let leading = run.text.len() - run.text.trim_start().len();
                    run.text.drain(..leading);
                }
                if let Some(Node::Text(previous)) = tidied.last_mut() {
                    if previous.text.ends_with(' ') && run.text.starts_with(' ') {
                        run.text.remove(0);
                    }
                    if previous.strong.is_empty()
                        && run.strong.is_empty()
                        && previous.marks == run.marks
                    {
                        previous.text.push_str(&run.text);
                        continue;
                    }
                }
                if !run.text.is_empty() || !run.strong.is_empty() {
                    tidied.push(Node::Text(run));
                }
            }
            Node::Break(_) | Node::Heading(_) => {
                trim_end(&mut tidied);
                tidied.push(node);
            }
            Node::Note(_) => tidied.push(node),
        }
    }
    trim_end(&mut tidied);
    tidied
}

/// A verse without its Strong's numbers, its runs of text joined again.
pub(crate) fn without_strong(mut nodes: Vec<Node>) -> Vec<Node> {
    for node in &mut nodes {
        if let Node::Text(run) = node {
            run.strong.clear();
        }
    }
    tidy(nodes)
}

/// Removes white space from the end of the last run of text, looking past any footnotes.
fn trim_end(nodes: &mut Vec<Node>) {
    let mut index = nodes.len();
    while index > 0 {
        index -= 1;
        match &mut nodes[index] {
            Node::Note(_) => {}
            Node::Text(run) => {
                run.text.truncate(run.text.trim_end().len());
                if run.text.is_empty() && run.strong.is_empty() {
                    nodes.remove(index);
                } else {
                    return;
                }
            }
            Node::Break(_) | Node::Heading(_) => return,
        }
    }
}

#[cfg(test)]
mod tests {
    use bible_core::content::plain_text;

    use super::*;

    fn word(text: &str, strong: &[&str]) -> Node {
        Node::Text(Text {
            text: text.into(),
            strong: strong.iter().map(|s| (*s).to_owned()).collect(),
            marks: vec![],
            reference: None,
        })
    }

    fn marked(text: &str, marks: &[Mark]) -> Node {
        Node::Text(Text {
            text: text.into(),
            strong: vec![],
            marks: marks.to_vec(),
            reference: None,
        })
    }

    #[test]
    fn reads_book_code_and_name() {
        let book = parse("\\id JHN The Gospel According to John \n\\h John \n\\toc1 THE GOSPEL\n");
        assert_eq!((book.code.as_str(), book.name.as_str()), ("JHN", "John"));
        assert!(book.verses.is_empty());
    }

    #[test]
    fn reads_words_with_strong_numbers() {
        let book = parse(concat!(
            "\\id JHN\n\\c 1  \n\\p\n",
            "\\v 1 \\w In|strong=\"G1722\"\\w* the \\w beginning|strong=\"G0746\"\\w* ",
            "\\w was|strong=\"G2258\"\\w* the \\w Word|strong=\"G3056\"\\w*.  \n",
        ));
        assert_eq!(book.verses.len(), 1);
        assert_eq!((book.verses[0].chapter, book.verses[0].verse), (1, 1));
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::paragraph(),
                word("In", &["G1722"]),
                Node::text(" the "),
                word("beginning", &["G746"]),
                Node::text(" "),
                word("was", &["G2258"]),
                Node::text(" the "),
                word("Word", &["G3056"]),
                Node::text("."),
            ]
        );
    }

    #[test]
    fn strong_numbers_can_be_left_out() {
        let book = parse(concat!(
            "\\id MAT\n\\c 1\n\\p\n\\v 1 This \\w is|strong=\"G5547\"\\w* \\w the|strong=\"G2424\"\\w* ",
            "record of \\w Jesus|strong=\"G2424\"\\w*, \\wj \\+w Truly|strong=\"G281\"\\+w*\\wj*.",
            "\\f + \\fr 1:1 \\ft A note\\f*\n",
        ));
        assert_eq!(
            without_strong(book.verses[0].nodes.clone()),
            vec![
                Node::paragraph(),
                Node::text("This is the record of Jesus, "),
                marked("Truly", &[Mark::WordsOfJesus]),
                Node::text("."),
                Node::Note(Note {
                    note: "A note".into()
                }),
            ]
        );
    }

    #[test]
    fn a_word_can_carry_several_strong_numbers() {
        let book = parse("\\id GEN\n\\c 1\n\\v 1 \\w created|strong=\"H1254, H0853\"\\w*\n");
        assert_eq!(
            book.verses[0].nodes,
            vec![word("created", &["H1254", "H853"])]
        );
    }

    #[test]
    fn a_paragraph_between_verses_belongs_to_the_next_verse() {
        let book = parse(concat!(
            "\\id JHN\n\\c 1\n\\p\n\\v 5 the darkness comprehended it not.   \n",
            "\\p\n\\v 6 ¶ There was a man sent from God.  \n\\v 7 The same came.\n",
        ));
        let nodes: Vec<_> = book.verses.iter().map(|v| v.nodes.clone()).collect();
        assert_eq!(
            nodes,
            vec![
                vec![
                    Node::paragraph(),
                    Node::text("the darkness comprehended it not.")
                ],
                vec![
                    Node::paragraph(),
                    Node::text("There was a man sent from God.")
                ],
                vec![Node::text("The same came.")],
            ]
        );
    }

    #[test]
    fn poetry_lines_keep_their_level_even_inside_a_verse() {
        let book = parse(concat!(
            "\\id PSA\n\\c 23\n\\q1\n\\v 1 The \\nd LORD\\nd* is my shepherd;\n",
            "\\q2 I shall not want.\n\\b\n\\q1\n\\v 2 He maketh me to lie down.\n",
        ));
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::line(1),
                Node::text("The "),
                marked("LORD", &[Mark::DivineName]),
                Node::text(" is my shepherd;"),
                Node::line(2),
                Node::text("I shall not want."),
            ]
        );
        assert_eq!(
            book.verses[1].nodes[..2],
            [
                Node::Break(Break {
                    kind: BreakKind::Blank,
                    level: None
                }),
                Node::line(1)
            ]
        );
    }

    #[test]
    fn a_psalm_title_sits_before_its_first_verse() {
        let book = parse(concat!(
            "\\id PSA\n\\c 3\n\\d A Psalm of \\w David|strong=\"H1732\"\\w*, when he fled.\n",
            "\\q1\n\\v 1 LORD, how are they increased\n",
        ));
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::Heading(Heading {
                    heading: HeadingKind::Title,
                    text: "A Psalm of David, when he fled.".into()
                }),
                Node::line(1),
                Node::text("LORD, how are they increased"),
            ]
        );
    }

    #[test]
    fn a_note_in_a_title_comes_before_the_first_words() {
        let book = parse(concat!(
            "\\id PSA\n\\c 32\n\\d Of David. A Maskil.\\f + \\fr 32:0 \\ft A musical term.\\f*\n",
            "\\q1\n\\v 1 Blessed is he\n",
        ));
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::Heading(Heading {
                    heading: HeadingKind::Title,
                    text: "Of David. A Maskil.".into()
                }),
                Node::line(1),
                Node::Note(Note {
                    note: "A musical term.".into()
                }),
                Node::text("Blessed is he"),
            ]
        );
    }

    #[test]
    fn a_chapter_description_is_the_chapter_summary() {
        let book =
            parse("\\id GEN\n\\c 3\n\\cd Syndafallet.\n\\p\n\\v 1 Men ormen var listigare.\n");
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::Heading(Heading {
                    heading: HeadingKind::Summary,
                    text: "Syndafallet.".into()
                }),
                Node::paragraph(),
                Node::text("Men ormen var listigare."),
            ]
        );
    }

    #[test]
    fn footnotes_keep_their_words_and_drop_their_reference() {
        let book = parse(concat!(
            "\\id JHN\n\\c 1\n\\v 5 the darkness comprehended",
            "\\f + \\fr 1.5 \\ft comprehended: or, \\+w received|strong=\"G2638\"\\+w*\\f* it not.\n",
        ));
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::text("the darkness comprehended"),
                Node::Note(Note {
                    note: "comprehended: or, received".into()
                }),
                Node::text(" it not."),
            ]
        );
    }

    #[test]
    fn a_space_before_a_footnote_goes_when_a_closing_sign_follows() {
        let book = parse(concat!(
            "\\id EST\n\\c 8\n\\v 9 the month of Sivan \\f + \\ft May or June\\f*), they wrote ",
            "\\f + \\ft in ink\\f*all.\n",
        ));
        assert_eq!(
            plain_text(&book.verses[0].nodes),
            "the month of Sivan), they wrote all."
        );
    }

    #[test]
    fn marks_nest() {
        let book = parse(concat!(
            "\\id JHN\n\\c 8\n\\v 58 Jesus said, \\wj Before Abraham \\+add was\\+add*, ",
            "\\+w I|strong=\"G1473\"\\+w* am.\\wj*\n",
        ));
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::text("Jesus said, "),
                marked("Before Abraham ", &[Mark::WordsOfJesus]),
                marked("was", &[Mark::WordsOfJesus, Mark::Added]),
                marked(", ", &[Mark::WordsOfJesus]),
                Node::Text(Text {
                    text: "I".into(),
                    strong: vec!["G1473".into()],
                    marks: vec![Mark::WordsOfJesus],
                    reference: None,
                }),
                marked(" am.", &[Mark::WordsOfJesus]),
            ]
        );
    }

    #[test]
    fn introductions_and_cross_references_are_left_out() {
        let book = parse(concat!(
            "\\id MAT\n\\mt1 MATTHEW\n\\is1 Introduction\n\\ip Some words about the book.\n",
            "\\c 1\n\\s1 The Genealogy\n\\p\n\\v 1 The book\\x - \\xo 1.1 \\xt Luke 3.23\\x* of ",
            "the generation.\n",
        ));
        assert_eq!(book.verses.len(), 1);
        assert_eq!(
            book.verses[0].nodes,
            vec![
                Node::Heading(Heading {
                    heading: HeadingKind::Section,
                    text: "The Genealogy".into()
                }),
                Node::paragraph(),
                Node::text("The book of the generation."),
            ]
        );
    }

    #[test]
    fn a_verse_in_two_parts_is_one_verse() {
        let book = parse("\\id GEN\n\\c 1\n\\v 1a In the beginning\n\\v 1b God created.\n");
        assert_eq!(book.verses.len(), 1);
        assert_eq!(
            plain_text(&book.verses[0].nodes),
            "In the beginning God created."
        );
    }

    #[test]
    fn front_matter_has_no_verses() {
        let book = parse("\\id FRT\n\\mt1 Holy Bible\n\\ip Preface text.\n");
        assert_eq!(book.code, "FRT");
        assert!(book.verses.is_empty());
    }
}

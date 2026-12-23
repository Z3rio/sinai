//! Chapter guides written by hand, one Markdown file a book, turned into a guide module.
//!
//! The files are kept in `data/guides/<language>/<BOOK>.md`, named by the USFM book code. A
//! file is a small, strict kind of Markdown, so that it reads well as it is and can be reviewed
//! and edited without the app:
//!
//! ```markdown
//! # Mark
//!
//! ## 1
//!
//! The chapter's central point, in a sentence or two.
//!
//! ### What happens
//!
//! - [1–8] John the Baptist prepares the way.
//! - [9–13] Jesus is baptised and tested in the wilderness.
//!
//! ### Words to know
//!
//! - **Repent**: to turn around, to change one's mind and way of life.
//! ```
//!
//! - `# Name` is the book's name in the guide's language, once, before the first chapter.
//! - `## 3` starts the guide to chapter 3. `### Heading` is a heading inside it.
//! - A paragraph is one or more lines; a blank line ends it. Each `- ` item is a paragraph of
//!   its own.
//! - `**words**` are bold, `*words*` italic.
//! - `[1–8]` is a reference to verses of the chapter, written as it is shown. `[2:1–5]` names
//!   the chapter too. `[words](JHN 3:16)` refers to another place by its words, and
//!   `[words](1-8)` or `[words](2:1-5)` to one in the same chapter or book.
//! - Straight quotation marks and apostrophes are set as a printer sets them in English: “ ” ‘ ’.
//!   Another language writes its own.
//! - `<!-- ... -->` is a comment for whoever edits the file, left out of the module.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use bible_core::canon;
use bible_core::content::{Mark, Node, Reference, Text};
use bible_core::module::{Guide, GuideWriter, Module, ModuleInfo};

use crate::Error;

/// One book's guides, read from its file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BookGuides {
    /// The USFM book code.
    pub book: String,
    /// The book's name in the guide's language.
    pub name: String,
    /// The guide to each chapter, in the order they were written.
    pub guides: Vec<Guide>,
}

/// What a build of guides wrote.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GuideSummary {
    /// How many books have guides.
    pub books: usize,
    /// How many chapters have a guide.
    pub chapters: usize,
}

/// Reads the guides to one book from the text of its file. `book` is its USFM code.
pub fn parse_book(book: &str, text: &str) -> Result<BookGuides, Error> {
    let entry = canon::lookup(book)
        .ok_or_else(|| Error::Damaged(format!("{book} is not the code of a book of the Bible")))?;
    let mut parser = Parser {
        book: entry.code.to_owned(),
        name: None,
        guides: Vec::new(),
        paragraph: None,
    };
    let mut in_comment = false;
    for (index, raw) in text.lines().enumerate() {
        let line = raw.trim();
        let at = || format!("{book}, line {}", index + 1);
        if in_comment || line.starts_with("<!--") {
            in_comment = !line.ends_with("-->");
            continue;
        }
        if line.is_empty() {
            parser
                .close_paragraph()
                .map_err(|problem| at_line(&at(), &problem))?;
        } else if let Some(heading) = line.strip_prefix("### ") {
            parser
                .close_paragraph()
                .map_err(|problem| at_line(&at(), &problem))?;
            parser
                .heading(heading.trim())
                .map_err(|problem| at_line(&at(), &problem))?;
        } else if let Some(number) = line.strip_prefix("## ") {
            parser
                .close_paragraph()
                .map_err(|problem| at_line(&at(), &problem))?;
            let chapter = number
                .trim()
                .parse::<u16>()
                .ok()
                .filter(|chapter| *chapter > 0)
                .ok_or_else(|| at_line(&at(), "a chapter is written as `## 3`"))?;
            if parser.guides.iter().any(|guide| guide.chapter == chapter) {
                return Err(at_line(&at(), &format!("chapter {chapter} comes twice")));
            }
            parser.guides.push(Guide {
                book: parser.book.clone(),
                chapter,
                nodes: Vec::new(),
            });
        } else if let Some(name) = line.strip_prefix("# ") {
            if parser.name.is_some() || !parser.guides.is_empty() {
                return Err(at_line(
                    &at(),
                    "the book's name comes once, before the chapters",
                ));
            }
            parser.name = Some(name.trim().to_owned());
        } else if let Some(item) = line.strip_prefix("- ") {
            parser
                .close_paragraph()
                .map_err(|problem| at_line(&at(), &problem))?;
            parser.paragraph = Some(item.trim().to_owned());
        } else {
            match &mut parser.paragraph {
                Some(paragraph) => {
                    paragraph.push(' ');
                    paragraph.push_str(line);
                }
                None => parser.paragraph = Some(line.to_owned()),
            }
        }
    }
    parser
        .close_paragraph()
        .map_err(|problem| at_line(&format!("{book}, at the end"), &problem))?;

    let name = parser.name.ok_or_else(|| {
        Error::Damaged(format!("{book} does not give the book's name (`# Name`)"))
    })?;
    if let Some(empty) = parser.guides.iter().find(|guide| guide.nodes.is_empty()) {
        return Err(Error::Damaged(format!(
            "{book} {} has a heading but no guide",
            empty.chapter
        )));
    }
    Ok(BookGuides {
        book: parser.book,
        name,
        guides: parser.guides,
    })
}

fn at_line(at: &str, problem: &str) -> Error {
    Error::Damaged(format!("{at}: {problem}"))
}

struct Parser {
    book: String,
    name: Option<String>,
    guides: Vec<Guide>,
    /// The lines of the paragraph being read, joined.
    paragraph: Option<String>,
}

impl Parser {
    fn current(&mut self) -> Result<&mut Guide, String> {
        self.guides
            .last_mut()
            .ok_or_else(|| "text comes before the first chapter (`## 1`)".to_owned())
    }

    fn heading(&mut self, text: &str) -> Result<(), String> {
        self.current()?
            .nodes
            .push(Node::Heading(bible_core::content::Heading {
                heading: bible_core::content::HeadingKind::Section,
                text: set_quotes(text),
            }));
        Ok(())
    }

    fn close_paragraph(&mut self) -> Result<(), String> {
        let Some(paragraph) = self.paragraph.take() else {
            return Ok(());
        };
        let book = self.book.clone();
        let guide = self.current()?;
        let inline = inline(&set_quotes(&paragraph), &book, guide.chapter)?;
        // A paragraph after other text starts with a break; after a heading it needs none.
        if matches!(guide.nodes.last(), Some(Node::Text(_) | Node::Note(_))) {
            guide.nodes.push(Node::paragraph());
        }
        guide.nodes.extend(inline);
        Ok(())
    }
}

/// Sets straight quotation marks and apostrophes curved. One opens where a word would start: at
/// the start, or after a space, a bracket, a dash or another that opens.
fn set_quotes(text: &str) -> String {
    let mut set = String::with_capacity(text.len());
    // The character before, passing over the stars that mark words up.
    let mut before: Option<char> = None;
    for character in text.chars() {
        let opens = before.is_none_or(|one| one.is_whitespace() || "([—“‘".contains(one));
        let character = match character {
            '"' if opens => '“',
            '"' => '”',
            '\'' if opens => '‘',
            '\'' => '’',
            other => other,
        };
        set.push(character);
        if character != '*' {
            before = Some(character);
        }
    }
    set
}

/// Reads a paragraph's words: plain text, `**bold**`, `*italic*` and references.
fn inline(text: &str, book: &str, chapter: u16) -> Result<Vec<Node>, String> {
    let mut nodes: Vec<Node> = Vec::new();
    let mut plain = String::new();
    let mut marks: Vec<Mark> = Vec::new();
    let mut rest = text;

    let flush = |plain: &mut String, marks: &[Mark], nodes: &mut Vec<Node>| {
        if !plain.is_empty() {
            nodes.push(Node::Text(Text {
                text: std::mem::take(plain),
                marks: marks.to_vec(),
                ..Text::default()
            }));
        }
    };

    while let Some(next) = rest.chars().next() {
        if let Some(after) = rest.strip_prefix("**") {
            flush(&mut plain, &marks, &mut nodes);
            toggle(&mut marks, Mark::Bold);
            rest = after;
        } else if next == '*' {
            flush(&mut plain, &marks, &mut nodes);
            toggle(&mut marks, Mark::Italic);
            rest = &rest[1..];
        } else if next == '[' {
            let close = rest
                .find(']')
                .ok_or_else(|| format!("a `[` is not closed in {text:?}"))?;
            let words = &rest[1..close];
            let after = &rest[close + 1..];
            let (target, after) = match after.strip_prefix('(') {
                Some(link) => {
                    let end = link
                        .find(')')
                        .ok_or_else(|| format!("a `(` is not closed in {text:?}"))?;
                    (&link[..end], &link[end + 1..])
                }
                None => (words, after),
            };
            flush(&mut plain, &marks, &mut nodes);
            nodes.push(Node::Text(Text {
                text: words.to_owned(),
                marks: marks.clone(),
                reference: Some(reference(target, book, chapter)?),
                ..Text::default()
            }));
            rest = after;
        } else {
            plain.push(next);
            rest = &rest[next.len_utf8()..];
        }
    }
    if !marks.is_empty() {
        return Err(format!("a `*` or `**` is not closed in {text:?}"));
    }
    flush(&mut plain, &marks, &mut nodes);
    Ok(nodes)
}

fn toggle(marks: &mut Vec<Mark>, mark: Mark) {
    if let Some(at) = marks.iter().position(|known| *known == mark) {
        marks.remove(at);
    } else {
        marks.push(mark);
    }
}

/// A reference as a guide writes it: `1–8` in the chapter, `2:1–5` in the book, or `JHN 3:16`.
fn reference(target: &str, book: &str, chapter: u16) -> Result<Reference, String> {
    let target = target.trim().replace(['\u{2013}', '\u{2014}'], "-");
    let full = if target.contains(' ') {
        target.clone()
    } else if target.contains(':') {
        format!("{book} {target}")
    } else {
        format!("{book} {chapter}:{target}")
    };
    let reference: Reference = full.parse()?;
    if canon::lookup(&reference.book).is_none() {
        return Err(format!("{:?} is not the code of a book", reference.book));
    }
    Ok(reference)
}

/// Builds a guide module at `output` from a folder of Markdown files, one book a file, named by
/// the book's code (`MRK.md`). Other files are left alone.
pub fn import_guides(
    dir: &Path,
    output: &Path,
    info: &ModuleInfo,
) -> Result<Vec<BookGuides>, Error> {
    let read_error = |path: &Path| {
        let path = path.to_owned();
        move |source| Error::Read { path, source }
    };
    let mut books: Vec<BookGuides> = Vec::new();
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir)
        .map_err(read_error(dir))?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| path.extension().is_some_and(|extension| extension == "md"))
        .collect();
    files.sort();
    for path in files {
        let Some(code) = path.file_stem().and_then(|stem| stem.to_str()) else {
            continue;
        };
        if canon::lookup(code).is_none() {
            continue;
        }
        let text = std::fs::read_to_string(&path).map_err(read_error(&path))?;
        books.push(parse_book(code, &text)?);
    }
    if books.is_empty() {
        return Err(Error::NoBooks(dir.to_owned()));
    }

    let mut writer = GuideWriter::create(output, info)?;
    for book in &books {
        writer.add_book(&book.book, &book.name)?;
        for guide in &book.guides {
            writer.add_guide(guide)?;
        }
    }
    writer.finish()?;
    Ok(books)
}

/// Checks guides against a Bible: every chapter guided and every verse referred to must be in
/// it, and the steps under a guide's first heading ("What happens"), each a paragraph that
/// starts with a reference to verses of the chapter, must cover the chapter's verses once each,
/// in order. Verses are the numbers the Bible has, not a count: a translation may leave a
/// verse out or join two. Returns what is wrong, one line each, or nothing.
pub fn check_against(books: &[BookGuides], bible: &Module) -> Result<Vec<String>, Error> {
    let mut numbers: HashMap<(String, u16), Vec<u16>> = HashMap::new();
    bible.each_verse(|book, chapter, verse, _| {
        numbers
            .entry((book.to_owned(), chapter))
            .or_default()
            .push(verse);
    })?;
    let verses = |book: &str, chapter: u16| numbers.get(&(book.to_owned(), chapter));
    let mut problems = Vec::new();
    for guides in books {
        for guide in &guides.guides {
            let here = format!("{} {}", guide.book, guide.chapter);
            let Some(chapter_verses) = verses(&guide.book, guide.chapter) else {
                problems.push(format!("{here} is not in the Bible"));
                continue;
            };
            for node in &guide.nodes {
                let Node::Text(Text {
                    reference: Some(reference),
                    text,
                    ..
                }) = node
                else {
                    continue;
                };
                let fits = |chapter: u16, verse: u16| {
                    verses(&reference.book, chapter).is_some_and(|known| known.contains(&verse))
                };
                if !fits(reference.chapter, reference.verse)
                    || !fits(reference.end_chapter, reference.end_verse)
                {
                    problems.push(format!(
                        "{here}: [{text}] refers to {reference}, which is not in the Bible"
                    ));
                }
            }
            if let Some(problem) = coverage(guide, chapter_verses) {
                problems.push(format!("{here}: {problem}"));
            }
        }
    }
    Ok(problems)
}

/// The verses of the chapter each step names, in the order of the steps: the paragraphs under
/// the guide's first heading that start with a reference to verses of the chapter itself.
fn steps(guide: &Guide) -> Vec<(u16, u16)> {
    let mut headings = 0;
    let mut starting = false;
    let mut steps = Vec::new();
    for node in &guide.nodes {
        match node {
            Node::Heading(_) => {
                headings += 1;
                starting = true;
            }
            Node::Break(_) => starting = true,
            Node::Text(Text {
                reference: Some(reference),
                ..
            }) if starting
                && headings == 1
                && reference.book == guide.book
                && reference.chapter == guide.chapter
                && reference.end_chapter == guide.chapter =>
            {
                steps.push((reference.verse, reference.end_verse));
                starting = false;
            }
            _ => starting = false,
        }
    }
    steps
}

/// What is wrong with how the steps cover the chapter's verses, if anything.
fn coverage(guide: &Guide, verses: &[u16]) -> Option<String> {
    let steps = steps(guide);
    if steps.is_empty() {
        return Some("has no steps through the chapter".to_owned());
    }
    let mut next = 0;
    for (first, last) in steps {
        let Some(start) = verses.iter().position(|verse| *verse == first) else {
            continue; // Reported above as not in the Bible.
        };
        if start != next {
            return Some(if start < next {
                format!("the step from verse {first} goes back over verses already covered")
            } else {
                let skipped: Vec<String> = verses[next..start].iter().map(u16::to_string).collect();
                format!("the steps leave out verse {}", skipped.join(", "))
            });
        }
        next = verses
            .iter()
            .position(|verse| *verse == last)
            .map_or(start + 1, |end| end + 1);
    }
    (next < verses.len()).then(|| {
        let skipped: Vec<String> = verses[next..].iter().map(u16::to_string).collect();
        format!("the steps leave out verse {}", skipped.join(", "))
    })
}

/// How many books and chapters the guides cover.
pub fn summary(books: &[BookGuides]) -> GuideSummary {
    GuideSummary {
        books: books.len(),
        chapters: books.iter().map(|book| book.guides.len()).sum(),
    }
}

#[cfg(test)]
mod tests {
    use bible_core::content::plain_text;
    use bible_core::module::{Guides, ModuleWriter};
    use tempfile::TempDir;

    use super::*;

    const MARK: &str = "\
<!-- Guides to Mark.
     Written for Sinai. -->
# Mark

## 1

Good news *begins*
here.

### What happens

- [1–8] John prepares the way.
- [2:1–5] **Later**, a roof.
- See [the Word](JHN 1:1) and [these](9-11).

## 2

Forgiveness.
";

    fn reference(
        book: &str,
        chapter: u16,
        verse: u16,
        end_chapter: u16,
        end_verse: u16,
    ) -> Reference {
        Reference {
            book: book.into(),
            chapter,
            verse,
            end_chapter,
            end_verse,
        }
    }

    fn references(guide: &Guide) -> Vec<(String, Reference)> {
        guide
            .nodes
            .iter()
            .filter_map(|node| match node {
                Node::Text(Text {
                    text,
                    reference: Some(reference),
                    ..
                }) => Some((text.clone(), reference.clone())),
                _ => None,
            })
            .collect()
    }

    #[test]
    fn a_book_of_guides_is_read_chapter_by_chapter() {
        let book = parse_book("MRK", MARK).unwrap();
        assert_eq!(book.name, "Mark");
        assert_eq!(book.guides.len(), 2);

        let first = &book.guides[0];
        assert_eq!(first.chapter, 1);
        assert_eq!(
            plain_text(&first.nodes),
            // A heading is not text, and sits between "here." and "1–8".
            "Good news begins here.1–8 John prepares the way. 2:1–5 Later, a roof. \
             See the Word and these."
        );
        // The lines of a paragraph are one paragraph; each item is a paragraph of its own.
        let breaks = first
            .nodes
            .iter()
            .filter(|node| matches!(node, Node::Break(_)))
            .count();
        assert_eq!(breaks, 2, "{:?}", first.nodes);
        assert!(first.nodes.contains(&Node::Text(Text {
            text: "begins".into(),
            marks: vec![Mark::Italic],
            ..Text::default()
        })));
        assert!(first.nodes.contains(&Node::Text(Text {
            text: "Later".into(),
            marks: vec![Mark::Bold],
            ..Text::default()
        })));
        assert_eq!(
            references(first),
            [
                ("1–8".into(), reference("MRK", 1, 1, 1, 8)),
                ("2:1–5".into(), reference("MRK", 2, 1, 2, 5)),
                ("the Word".into(), reference("JHN", 1, 1, 1, 1)),
                ("these".into(), reference("MRK", 1, 9, 1, 11)),
            ]
        );
        assert_eq!(plain_text(&book.guides[1].nodes), "Forgiveness.");
    }

    #[test]
    fn quotation_marks_are_set_as_a_printer_sets_them() {
        for (typed, set) in [
            (
                "\"Come,\" he said, God's house",
                "“Come,” he said, God’s house",
            ),
            ("(\"God with us\")", "(“God with us”)"),
            ("*\"I am\"* and \"*I am*\"", "*“I am”* and “*I am*”"),
            ("[\"loved\"](JHN 3:16)", "[“loved”](JHN 3:16)"),
            (
                "\"It says, 'I desire mercy.'\"",
                "“It says, ‘I desire mercy.’”",
            ),
            ("\"'Come,' he said\"", "“‘Come,’ he said”"),
            ("the sons' tents", "the sons’ tents"),
        ] {
            assert_eq!(set_quotes(typed), set);
        }
    }

    #[test]
    fn mistakes_in_a_file_are_reported_with_their_line() {
        let wrong = |text: &str| parse_book("MRK", text).unwrap_err().to_string();
        assert!(wrong("# Mark\nText before a chapter.\n\n## 1\n").contains("line 3"));
        assert!(wrong("# Mark\n## one\n").contains("`## 3`"));
        assert!(wrong("# Mark\n## 1\nA.\n## 1\nB.\n").contains("twice"));
        assert!(wrong("# Mark\n## 1\nAn *open mark.\n").contains("not closed"));
        assert!(wrong("# Mark\n## 1\nSee [1-8.\n").contains("not closed"));
        assert!(wrong("# Mark\n## 1\nSee [here](XYZ 1:1).\n").contains("XYZ"));
        assert!(wrong("## 1\nNo name.\n").contains("name"));
        assert!(parse_book("XYZ", MARK).is_err());
    }

    #[test]
    fn a_folder_of_guides_becomes_a_module_checked_against_a_bible() {
        let dir = TempDir::new().unwrap();
        let source = dir.path().join("en");
        std::fs::create_dir(&source).unwrap();
        std::fs::write(source.join("MRK.md"), MARK).unwrap();
        std::fs::write(source.join("README.md"), "Not a book.").unwrap();

        let info = ModuleInfo {
            id: "guide-en".into(),
            name: "Chapter guides".into(),
            abbreviation: "Guide".into(),
            language: "en".into(),
            license: "GPL-3.0-or-later".into(),
            source: Some("Written for Sinai".into()),
        };
        let output = dir.path().join("guide-en.sqlite");
        let books = import_guides(&source, &output, &info).unwrap();
        assert_eq!(
            summary(&books),
            GuideSummary {
                books: 1,
                chapters: 2
            }
        );
        let guides = Guides::open(&output).unwrap();
        assert_eq!(guides.chapter("MRK", 2).unwrap().unwrap().nodes.len(), 1);

        // A Bible with Mark 1:1-10 and nothing else.
        let bible = dir.path().join("bible.sqlite");
        let mut writer = ModuleWriter::create(&bible, &info).unwrap();
        writer.add_book("MRK", "Mark").unwrap();
        for verse in 1..=10 {
            writer
                .add_verse("MRK", 1, verse, &[Node::text("Words.")])
                .unwrap();
        }
        writer.finish().unwrap();
        let problems = check_against(&books, &Module::open(&bible).unwrap()).unwrap();
        assert_eq!(
            problems,
            [
                "MRK 1: [2:1–5] refers to MRK 2:1-5, which is not in the Bible",
                "MRK 1: [the Word] refers to JHN 1:1, which is not in the Bible",
                "MRK 1: [these] refers to MRK 1:9-11, which is not in the Bible",
                "MRK 1: the steps leave out verse 9, 10",
                "MRK 2 is not in the Bible",
            ]
        );
    }

    /// A Bible with one chapter of Job 40, its verses numbered as given.
    fn job_40(dir: &TempDir, numbers: &[u16]) -> Module {
        let info = ModuleInfo {
            id: "bible".into(),
            name: "Bible".into(),
            abbreviation: "B".into(),
            language: "sv".into(),
            license: "Public Domain".into(),
            source: None,
        };
        let path = dir.path().join("job.sqlite");
        let mut writer = ModuleWriter::create(&path, &info).unwrap();
        writer.add_book("JOB", "Job").unwrap();
        for verse in numbers {
            writer
                .add_verse("JOB", 40, *verse, &[Node::text("Ord.")])
                .unwrap();
        }
        writer.finish().unwrap();
        Module::open(&path).unwrap()
    }

    fn check(guide: &str, bible: &Module) -> Vec<String> {
        let text = format!(
            "# Job\n\n## 40\n\nThe point.\n\n### What happens\n\n{guide}\n\n### Why it matters\n\n- [3] Not a step, after the second heading.\n"
        );
        check_against(&[parse_book("JOB", &text).unwrap()], bible).unwrap()
    }

    #[test]
    fn the_steps_go_by_the_verses_the_bible_has_once_each_in_order() {
        let dir = TempDir::new().unwrap();
        // Verse 2 joined to verse 1, as it is in one translation.
        let bible = job_40(&dir, &[1, 3, 4, 5, 6]);

        assert!(check("- [1–4] One.\n- [5–6] Two.", &bible).is_empty());
        assert!(check("- [1] One.\n- [3–6] Two.", &bible).is_empty());
        assert_eq!(
            check("- [1–3] One.\n- [6] Two.", &bible),
            ["JOB 40: the steps leave out verse 4, 5"]
        );
        assert_eq!(
            check("- [1–4] One.\n- [4–6] Two.", &bible),
            ["JOB 40: the step from verse 4 goes back over verses already covered"]
        );
        assert_eq!(
            check("- [1–5] One.", &bible),
            ["JOB 40: the steps leave out verse 6"]
        );
        assert_eq!(
            check("- [1–2] One.\n- [3–6] Two.", &bible),
            ["JOB 40: [1–2] refers to JOB 40:1-2, which is not in the Bible"]
        );
        assert_eq!(
            check("Just words.", &bible),
            ["JOB 40: has no steps through the chapter"]
        );
    }
}

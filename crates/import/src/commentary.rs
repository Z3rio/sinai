//! Reads commentary modules in `CrossWire`'s SWORD format: the `zCom` and `zCom4` drivers, with
//! OSIS markup and the KJV versification (Matthew Henry's Concise, Jamieson-Fausset-Brown).
//!
//! A commentary is stored like a Bible (see [`crate::sword`]), with three differences:
//!
//! - **No verse marks.** An entry's text does not say which verse it is on; its slot's place in
//!   the index does, through the KJV versification in [`crate::versification`].
//! - **Linked entries.** An entry on several verses is stored once, and the slots of the verses
//!   after the first are copies of the first one's record. Consecutive slots with the same
//!   location are one entry over a range of verses.
//! - **`zCom4`** has 12-byte index records, so that one entry can be longer than 64 KB.
//!
//! The OSIS markup becomes the content form of `bible_core::content`. Kept: paragraphs, bold and
//! italic text, titles (as section headings), and references to scripture (as references that
//! go to the passage). What the form cannot hold is left out and counted in
//! [`Commentary::dropped`]: tables are flattened to a paragraph a row, a reference inside a title
//! keeps its words but not its link, and an element not listed here keeps its words only.
//!
//! What a module keeps before an entry (`x-preverse`: the book's introduction, the chapter's
//! outline) becomes the chapter's introduction, verse 0, when it comes before verse 1; elsewhere
//! (a section title within a chapter) it stays at the top of the entry. A slot for a book's or a
//! chapter's heading that has words is an introduction too, chapter 0 for the book. A heading
//! that only says the chapter's number ("Chapter 2", "PSALM 70") and a label that only says the
//! entry's verses ("Verses 1-2") are left out: the entry's place already says so.

use std::collections::BTreeMap;
use std::path::Path;

use bible_core::content::{Heading, HeadingKind, Mark, Node, Reference, Text};
use bible_core::module::Entry;

use crate::Error;
use crate::sword::{self, Driver, Location, Testament, attribute, tidy, unescape};
use crate::versification::{BOOKS, OLD_TESTAMENT};

/// A commentary read from a SWORD module.
#[derive(Debug, Clone, Default)]
pub struct Commentary {
    /// The books with entries, in canonical order: the USFM code, the English name, and the
    /// entries in order of their first verse.
    pub books: Vec<(String, String, Vec<Entry>)>,
    /// Markup the content form cannot hold, and how often it was met.
    pub dropped: BTreeMap<String, usize>,
}

/// Reads a SWORD commentary module, unpacked at `root` (the folder with `mods.d` and
/// `modules`).
pub fn read_commentary(root: &Path) -> Result<Commentary, Error> {
    let conf = sword::read_conf(root)?;
    let record = match conf.driver {
        Driver::ZCom => 10,
        Driver::ZCom4 => 12,
        Driver::ZText => {
            return Err(Error::Unsupported(
                "this is a Bible, not a commentary: build it with --sword".into(),
            ));
        }
    };
    let mut commentary = Commentary::default();
    for (testament, books) in [
        ("ot", &BOOKS[..OLD_TESTAMENT]),
        ("nt", &BOOKS[OLD_TESTAMENT..]),
    ] {
        if !conf.data.join(format!("{testament}.bzv")).exists() {
            continue;
        }
        let mut read = Testament::open(&conf.data, testament, record)?;
        let entries = read_testament(&mut read, books, &mut commentary.dropped)?;
        for ((code, name, _), entries) in books.iter().zip(entries) {
            if !entries.is_empty() {
                commentary
                    .books
                    .push(((*code).to_owned(), (*name).to_owned(), entries));
            }
        }
    }
    Ok(commentary)
}

/// A place in the versification: a book (by its position in the testament), a chapter and a
/// verse. Verse 0 is a chapter's heading slot, chapter 0 the book's.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Place {
    book: usize,
    chapter: u16,
    verse: u16,
}

/// The place of every slot of a testament holding `books`: first the module's and the
/// testament's introductions (no place), then for each book its heading, and for each chapter
/// its heading and its verses.
fn places(books: &[(&str, &str, &[u16])]) -> Vec<Option<Place>> {
    let mut places = vec![None, None];
    for (book, (_, _, chapters)) in books.iter().enumerate() {
        places.push(Some(Place {
            book,
            chapter: 0,
            verse: 0,
        }));
        for (chapter, &verses) in (1..).zip(chapters.iter()) {
            places.extend((0..=verses).map(|verse| {
                Some(Place {
                    book,
                    chapter,
                    verse,
                })
            }));
        }
    }
    places
}

/// Slots that share one text: an entry over the verses `first` to `last`, or a heading slot.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Group {
    at: Location,
    first: Place,
    last: Place,
}

/// Puts linked slots together: a verse whose slot has the same location as the verse before it
/// belongs to the same entry. An empty verse ends an entry; an empty heading slot between two
/// chapters does not.
fn groups(slots: &[Location], places: &[Option<Place>]) -> Vec<Group> {
    let mut groups: Vec<Group> = Vec::new();
    let mut open = false;
    for (at, place) in slots.iter().zip(places) {
        let Some(place) = *place else { continue };
        if at.size == 0 {
            open &= place.verse == 0;
            continue;
        }
        match groups.last_mut() {
            Some(group)
                if open && place.verse > 0 && group.at == *at && group.first.book == place.book =>
            {
                group.last = place;
            }
            _ => {
                groups.push(Group {
                    at: *at,
                    first: place,
                    last: place,
                });
                open = place.verse > 0;
            }
        }
    }
    groups
}

/// The entries of one testament, a list for each of its books.
fn read_testament(
    read: &mut Testament,
    books: &[(&str, &str, &[u16])],
    dropped: &mut BTreeMap<String, usize>,
) -> Result<Vec<Vec<Entry>>, Error> {
    let places = places(books);
    if places.len() != read.slots.len() {
        return Err(Error::Damaged(format!(
            "the index has {} slots where the KJV versification has {}",
            read.slots.len(),
            places.len()
        )));
    }
    let mut entries: Vec<Vec<Entry>> = vec![Vec::new(); books.len()];
    let mut introductions: BTreeMap<(usize, u16), Vec<Node>> = BTreeMap::new();
    for group in groups(&read.slots, &places) {
        let text = read.text(group.at)?;
        let Place {
            book,
            chapter,
            verse,
        } = group.first;
        if verse == 0 {
            introductions
                .entry((book, chapter))
                .or_default()
                .extend(convert(&text, chapter, dropped));
            continue;
        }
        let (before, main) = split_preverse(&text);
        let before = convert(&before, chapter, dropped);
        let mut nodes = Vec::new();
        if verse == 1 && has_words(&before) {
            introductions
                .entry((book, chapter))
                .or_default()
                .extend(before);
        } else {
            nodes.extend(before);
        }
        let mut main = settle(convert(&main, chapter, dropped));
        if group.last.chapter == chapter {
            drop_restated_range(&mut main, verse, group.last.verse);
        }
        nodes.extend(main);
        let nodes = settle(nodes);
        if has_words(&nodes) {
            entries[book].push(Entry {
                book: books[book].0.to_owned(),
                chapter,
                verse,
                end_chapter: group.last.chapter,
                end_verse: group.last.verse,
                nodes,
            });
        }
    }
    for ((book, chapter), nodes) in introductions {
        let nodes = settle(nodes);
        if has_words(&nodes) {
            entries[book].push(Entry {
                book: books[book].0.to_owned(),
                chapter,
                verse: 0,
                end_chapter: chapter,
                end_verse: 0,
                nodes,
            });
        }
    }
    for list in &mut entries {
        list.sort_by_key(|entry| (entry.chapter, entry.verse));
    }
    Ok(entries)
}

/// The tags of some OSIS: where each starts and ends, and what is between `<` and `>`.
fn tags(osis: &str) -> impl Iterator<Item = (usize, usize, &str)> {
    osis.match_indices('<').filter_map(|(start, _)| {
        let close = osis[start..].find('>')?;
        Some((start, start + close + 1, &osis[start + 1..start + close]))
    })
}

/// Splits an entry into what the module keeps before it and the entry itself. What comes before
/// runs from the first `x-preverse` milestone to the end of the last one: Matthew Henry's
/// Concise sometimes has a chapter's outline between two of them.
fn split_preverse(osis: &str) -> (String, String) {
    let preverse = |tag: &str, end: &str| {
        attribute(tag, "subType") == Some("x-preverse") && attribute(tag, end).is_some()
    };
    let opening = tags(osis).find(|(_, _, tag)| preverse(tag, "sID"));
    let closing = tags(osis).filter(|(_, _, tag)| preverse(tag, "eID")).last();
    match (opening, closing) {
        (Some((start, end, _)), Some((close_start, close_end, _))) if end <= close_start => (
            osis[end..close_start].to_owned(),
            format!("{}{}", &osis[..start], &osis[close_end..]),
        ),
        _ => (String::new(), osis.to_owned()),
    }
}

/// Whether some text in the nodes has words, not only space.
fn has_words(nodes: &[Node]) -> bool {
    nodes
        .iter()
        .any(|node| matches!(node, Node::Text(run) if !run.text.trim().is_empty()))
}

/// Turns an entry's OSIS into nodes. `chapter` is the chapter the entry is in, to leave out a
/// title that only says its number. Markup the nodes cannot hold is counted in `dropped`.
fn convert(osis: &str, chapter: u16, dropped: &mut BTreeMap<String, usize>) -> Vec<Node> {
    let mut build = Builder::default();
    let mut drop = |what: &str| *dropped.entry(what.to_owned()).or_default() += 1;
    let mut at = 0;
    for (start, end, tag) in tags(osis) {
        if start < at {
            continue;
        }
        build.text(&osis[at..start]);
        at = end;
        let closing = tag.starts_with('/');
        let empty = tag.ends_with('/');
        let name: String = tag
            .trim_start_matches('/')
            .chars()
            .take_while(char::is_ascii_alphanumeric)
            .collect();
        match name.as_str() {
            "div" => {
                if attribute(tag, "type") == Some("x-p") && attribute(tag, "sID").is_some() {
                    build.paragraph();
                }
            }
            "title" if closing => {
                if let Some(text) = build.heading.take() {
                    let text = tidy(&text).trim().to_owned();
                    if !text.is_empty() && !restates_chapter(&text, chapter) {
                        build.nodes.push(Node::Heading(Heading {
                            heading: HeadingKind::Section,
                            text,
                        }));
                    }
                }
            }
            "title" if !empty => build.heading = Some(String::new()),
            "hi" if closing => {
                build.marks.pop();
            }
            "hi" if !empty => build.marks.push(match attribute(tag, "type") {
                Some("bold") => Some(Mark::Bold),
                Some("italic") => Some(Mark::Italic),
                other => {
                    drop(&format!(
                        "hi type=\"{}\" (words kept, style left out)",
                        other.unwrap_or("")
                    ));
                    None
                }
            }),
            "reference" if closing => build.reference = None,
            "reference" if !empty => {
                if build.heading.is_some() {
                    drop("reference inside a title (words kept, link left out)");
                } else {
                    build.reference = attribute(tag, "osisRef").and_then(reference);
                    if build.reference.is_none() {
                        drop("reference to no passage that can be read (words kept)");
                    }
                }
            }
            "table" if !closing => drop("table (each row kept as a paragraph)"),
            "row" if !closing => {
                build.paragraph();
                build.cells = 0;
            }
            "cell" if !closing => {
                if build.cells > 0 {
                    build.text(" ");
                }
                build.cells += 1;
            }
            // The ends of what is handled above, and structure the entry's place already gives
            // (chapters) or names for a table of contents (milestones).
            "table" | "row" | "cell" | "title" | "hi" | "reference" | "chapter" | "milestone" => {}
            other if !closing => drop(&format!("<{other}> (words kept)")),
            _ => {}
        }
    }
    build.text(&osis[at..]);
    build.nodes
}

/// Puts the nodes of an entry together, one tag and one piece of text at a time.
#[derive(Default)]
struct Builder {
    nodes: Vec<Node>,
    /// One for each `hi` element open, and the mark it gives, if any.
    marks: Vec<Option<Mark>>,
    reference: Option<Reference>,
    /// The words of the title being read.
    heading: Option<String>,
    /// The cells met in the table row being read.
    cells: usize,
}

impl Builder {
    fn text(&mut self, raw: &str) {
        if raw.is_empty() {
            return;
        }
        let text = tidy(&unescape(raw));
        if let Some(heading) = &mut self.heading {
            heading.push_str(&text);
            return;
        }
        let mut marks: Vec<Mark> = Vec::new();
        for mark in self.marks.iter().flatten() {
            if !marks.contains(mark) {
                marks.push(*mark);
            }
        }
        self.nodes.push(Node::Text(Text {
            text,
            marks,
            reference: self.reference.clone(),
            ..Text::default()
        }));
    }

    fn paragraph(&mut self) {
        if self.heading.is_none() {
            self.nodes.push(Node::paragraph());
        }
    }
}

/// Whether a title only says the chapter's number: "Chapter 2", "CHAPTER 2", "Psalm 70".
fn restates_chapter(title: &str, chapter: u16) -> bool {
    let lower = title.trim_end_matches('.').to_lowercase();
    ["chapter ", "psalm "].iter().any(|word| {
        lower
            .strip_prefix(word)
            .and_then(|number| number.trim().parse::<u16>().ok())
            == Some(chapter)
    })
}

/// Leaves out a first label that only says the entry's verses, as Matthew Henry's Concise
/// starts each entry ("Verses 1-2", "Verse 31").
fn drop_restated_range(nodes: &mut Vec<Node>, first: u16, last: u16) {
    let Some(Node::Text(label)) = nodes.first() else {
        return;
    };
    let Some(numbers) = label
        .text
        .strip_prefix("Verses ")
        .or_else(|| label.text.strip_prefix("Verse "))
    else {
        return;
    };
    let (from, to) = numbers.split_once('-').unwrap_or((numbers, numbers));
    if label.marks == [Mark::Bold]
        && from.trim().parse() == Ok(first)
        && to.trim().parse() == Ok(last)
    {
        nodes.remove(0);
        let settled = settle(std::mem::take(nodes));
        *nodes = settled;
    }
}

/// Tidies the nodes of an entry: neighbouring text with the same marks as one node, no space
/// at the start or end of a paragraph or twice in a row, and no paragraph break that starts
/// nothing (at the start or end, twice, or next to a heading).
fn settle(nodes: Vec<Node>) -> Vec<Node> {
    let nodes = unbold_runaway(nodes);
    let mut out: Vec<Node> = Vec::new();
    for node in nodes {
        match node {
            Node::Text(mut run) => {
                let after_space = match out.last() {
                    None | Some(Node::Break(_) | Node::Heading(_)) => true,
                    Some(Node::Text(before)) => before.text.ends_with(' '),
                    Some(Node::Note(_)) => false,
                };
                if after_space {
                    let leading = run.text.len() - run.text.trim_start().len();
                    run.text.drain(..leading);
                }
                if run.text.is_empty() {
                    continue;
                }
                match out.last_mut() {
                    Some(Node::Text(before))
                        if before.marks == run.marks && before.reference == run.reference =>
                    {
                        before.text.push_str(&run.text);
                    }
                    _ => out.push(Node::Text(run)),
                }
            }
            Node::Break(_) => {
                trim_end(&mut out);
                if !matches!(out.last(), None | Some(Node::Break(_) | Node::Heading(_))) {
                    out.push(node);
                }
            }
            Node::Heading(_) => {
                trim_end(&mut out);
                if matches!(out.last(), Some(Node::Break(_))) {
                    out.pop();
                }
                out.push(node);
            }
            Node::Note(_) => out.push(node),
        }
    }
    trim_end(&mut out);
    while matches!(out.last(), Some(Node::Break(_))) {
        out.pop();
        trim_end(&mut out);
    }
    out
}

/// Takes the bold off a paragraph that is mostly bold. A commentary sets in bold only the words
/// it explains, a short phrase before the explanation; a long paragraph in bold is a `<hi>`
/// that the source never closed (76 entries of JFB, its introduction to Mark among them).
fn unbold_runaway(mut nodes: Vec<Node>) -> Vec<Node> {
    /// Shorter paragraphs are left as they are: a phrase explained may stand alone.
    const LONG: usize = 200;
    let mut start = 0;
    while start < nodes.len() {
        let end = nodes[start..]
            .iter()
            .position(|node| matches!(node, Node::Break(_) | Node::Heading(_)))
            .map_or(nodes.len(), |at| start + at);
        let (mut all, mut bold) = (0, 0);
        for node in &nodes[start..end] {
            if let Node::Text(run) = node {
                let length = run.text.chars().count();
                all += length;
                if run.marks.contains(&Mark::Bold) {
                    bold += length;
                }
            }
        }
        if all > LONG && bold * 5 > all * 3 {
            for node in &mut nodes[start..end] {
                if let Node::Text(run) = node {
                    run.marks.retain(|mark| *mark != Mark::Bold);
                }
            }
        }
        start = end + 1;
    }
    nodes
}

/// Takes the space off the end of the text that ends the nodes so far.
fn trim_end(nodes: &mut Vec<Node>) {
    while let Some(Node::Text(run)) = nodes.last_mut() {
        let kept = run.text.trim_end().len();
        run.text.truncate(kept);
        if !run.text.is_empty() {
            break;
        }
        nodes.pop();
    }
}

/// The passage an `osisRef` points to: `Isa.34.11`, or a range such as `Gen.1.3-Gen.1.5`. Of
/// several, the first; a range that runs into another book or backwards is its first verse.
fn reference(osis_ref: &str) -> Option<Reference> {
    let first = osis_ref.split_whitespace().next()?;
    let first = first.rsplit_once(':').map_or(first, |(_, place)| place);
    let (start, end) = first.split_once('-').unwrap_or((first, first));
    let place = |text: &str| -> Option<(&str, u16, u16)> {
        let mut parts = text.split('.');
        let book = parts.next()?;
        let code = sword::BOOKS.iter().find(|(osis, _)| *osis == book)?.1;
        let chapter = parts.next()?.parse().ok()?;
        let verse = parts.next()?.parse().ok()?;
        parts.next().is_none().then_some((code, chapter, verse))
    };
    let (book, chapter, verse) = place(start)?;
    let (end_chapter, end_verse) = match place(end) {
        Some((end_book, end_chapter, end_verse))
            if end_book == book && (end_chapter, end_verse) >= (chapter, verse) =>
        {
            (end_chapter, end_verse)
        }
        _ => (chapter, verse),
    };
    Some(Reference {
        book: book.to_owned(),
        chapter,
        verse,
        end_chapter,
        end_verse,
    })
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use bible_core::content::plain_text;

    use super::*;

    fn bold(text: &str) -> Node {
        Node::Text(Text {
            text: text.into(),
            marks: vec![Mark::Bold],
            ..Text::default()
        })
    }

    fn linked(text: &str, to: &str) -> Node {
        Node::Text(Text {
            text: text.into(),
            reference: Some(to.parse().unwrap()),
            ..Text::default()
        })
    }

    fn heading(text: &str) -> Node {
        Node::Heading(Heading {
            heading: HeadingKind::Section,
            text: text.into(),
        })
    }

    fn converted(osis: &str) -> (Vec<Node>, BTreeMap<String, usize>) {
        let mut dropped = BTreeMap::new();
        (settle(convert(osis, 2, &mut dropped)), dropped)
    }

    #[test]
    fn a_paragraph_left_in_bold_by_the_source_is_set_plain() {
        let long = "But no reason whatever is assigned for this opinion. ".repeat(5);
        let (nodes, _) = converted(&format!(
            "<div sID=\"a\" type=\"x-p\"/><hi type=\"bold\">{long}</hi>\
             <div eID=\"a\" type=\"x-p\"/><div sID=\"b\" type=\"x-p\"/>\
             <hi type=\"bold\">1. the heavens--</hi>as in the beginning.<div eID=\"b\" type=\"x-p\"/>"
        ));
        assert_eq!(
            nodes,
            [
                Node::text(long.trim_end()),
                Node::paragraph(),
                bold("1. the heavens--"),
                Node::text("as in the beginning."),
            ]
        );
    }

    #[test]
    fn osis_keeps_paragraphs_bold_text_titles_and_references() {
        let (nodes, dropped) = converted(concat!(
            "<title type=\"x-s2\">Chapter 2</title> <title type=\"x-s3\">",
            "<reference osisRef=\"Gen.2.1-Gen.2.3\">Ge 2:1-3</reference>. The Sabbath.</title> ",
            "<div sID=\"a\" type=\"x-p\"/><hi type=\"bold\">1. the heavens--</hi>as in ",
            "<reference osisRef=\"Isa.34.11\">Is 34:11</reference>, and <hi type=\"italic\">so</hi> ",
            "on &amp; on. <div eID=\"a\" type=\"x-p\"/> <div sID=\"b\" type=\"x-p\"/> ",
            "<div sID=\"c\" type=\"x-p\"/>  God  rested.<lb/> <div eID=\"c\" type=\"x-p\"/>",
        ));
        assert_eq!(
            nodes,
            [
                heading("Ge 2:1-3. The Sabbath."),
                bold("1. the heavens--"),
                Node::text("as in "),
                linked("Is 34:11", "ISA 34:11"),
                Node::text(", and "),
                Node::Text(Text {
                    text: "so".into(),
                    marks: vec![Mark::Italic],
                    ..Text::default()
                }),
                Node::text(" on & on."),
                Node::paragraph(),
                Node::text("God rested."),
            ]
        );
        assert_eq!(
            dropped.keys().collect::<Vec<_>>(),
            [
                "<lb> (words kept)",
                "reference inside a title (words kept, link left out)"
            ]
        );
    }

    #[test]
    fn a_table_becomes_a_paragraph_a_row() {
        let (nodes, dropped) = converted(concat!(
            "<title type=\"x-IS\">Chapter Outline</title> <table> <row><cell>The first sabbath.",
            "</cell><cell>(1-3)</cell></row> </table> <table> <row><cell>Man is placed in it.",
            "</cell><cell>(15)</cell></row> </table>",
        ));
        assert_eq!(
            nodes,
            [
                heading("Chapter Outline"),
                Node::text("The first sabbath. (1-3)"),
                Node::paragraph(),
                Node::text("Man is placed in it. (15)"),
            ]
        );
        assert_eq!(
            dropped.get("table (each row kept as a paragraph)"),
            Some(&2)
        );
    }

    #[test]
    fn references_read_ranges_and_refuse_what_they_cannot() {
        let read = |text| reference(text).map(|found| found.to_string());
        assert_eq!(read("Gen.1.3-Gen.1.5").as_deref(), Some("GEN 1:3-5"));
        assert_eq!(read("1John.5.20").as_deref(), Some("1JN 5:20"));
        assert_eq!(read("Gen.1.31-Gen.2.3").as_deref(), Some("GEN 1:31-2:3"));
        // A range that runs backwards or into another book is its first verse.
        assert_eq!(read("Num.15.4-Num.7.28").as_deref(), Some("NUM 15:4"));
        assert_eq!(read("Gen.50.26-Exod.1.1").as_deref(), Some("GEN 50:26"));
        assert_eq!(read("Bible:Matt.5.3 Luke.6.20").as_deref(), Some("MAT 5:3"));
        assert_eq!(read("Isa.34"), None);
        assert_eq!(read("Nowhere.1.1"), None);
    }

    #[test]
    fn what_comes_before_an_entry_is_split_off() {
        let (before, main) = split_preverse(concat!(
            "<div type=\"x-milestone\" subType=\"x-preverse\" sID=\"pv9\"/><title>Outline</title>",
            "<div sID=\"p\" type=\"x-p\"/><div type=\"x-milestone\" subType=\"x-preverse\" ",
            "eID=\"pv9\"/><hi type=\"bold\">Verses 1-3</hi> After six days.",
        ));
        assert_eq!(
            before,
            "<title>Outline</title><div sID=\"p\" type=\"x-p\"/>"
        );
        assert_eq!(main, "<hi type=\"bold\">Verses 1-3</hi> After six days.");
        assert_eq!(split_preverse("Plain.").1, "Plain.");

        // An outline between two of them comes before the entry too.
        let (before, main) = split_preverse(concat!(
            "<div subType=\"x-preverse\" sID=\"a\"/><title>Chapter 21</title><div ",
            "subType=\"x-preverse\" eID=\"a\"/>Outline (1-8) <div subType=\"x-preverse\" ",
            "sID=\"b\"/><div subType=\"x-preverse\" eID=\"b\"/>Birth of Isaac.",
        ));
        assert_eq!(
            settle(convert(&before, 21, &mut BTreeMap::new())),
            [Node::text("Outline (1-8)")]
        );
        assert_eq!(main, "Birth of Isaac.");
    }

    #[test]
    fn a_label_that_restates_the_verses_is_left_out() {
        let mut nodes = vec![
            bold("Verses 1-2"),
            Node::paragraph(),
            Node::text("The first verse."),
        ];
        drop_restated_range(&mut nodes, 1, 2);
        assert_eq!(nodes, [Node::text("The first verse.")]);

        // A label that says something else stays.
        let mut nodes = vec![bold("Verses 32-39"), Node::text(" David.")];
        drop_restated_range(&mut nodes, 32, 44);
        assert_eq!(plain_text(&nodes), "Verses 32-39 David.");
        assert!(restates_chapter("CHAPTER 2", 2));
        assert!(restates_chapter("Psalm 70.", 70));
        assert!(!restates_chapter("Chapter 2", 3));
        assert!(!restates_chapter("Chapter Outline", 2));
    }

    #[test]
    fn linked_slots_are_one_entry_over_a_range_of_verses() {
        // Two books: one chapter of three verses, then one of two.
        let books: &[(&str, &str, &[u16])] = &[("OBA", "Obadiah", &[3]), ("JON", "Jonah", &[2])];
        let places = places(books);
        assert_eq!(places.len(), 2 + (1 + 1 + 3) + (1 + 1 + 2));
        let at = |offset, size| Location {
            block: 0,
            offset,
            size,
        };
        let slots = [
            at(0, 0),  // the module
            at(0, 0),  // the testament
            at(0, 0),  // Obadiah
            at(5, 9),  // Obadiah 1, its heading: an introduction
            at(20, 9), // 1:1, linked to
            at(20, 9), // 1:2
            at(20, 9), // 1:3
            at(0, 0),  // Jonah
            at(0, 0),  // Jonah 1
            at(20, 9), // 1:1: the same text, but another book
            at(40, 9), // 1:2
        ];
        let found: Vec<(u16, u16, u16, usize)> = groups(&slots, &places)
            .iter()
            .map(|group| {
                (
                    group.first.chapter,
                    group.first.verse,
                    group.last.verse,
                    group.first.book,
                )
            })
            .collect();
        assert_eq!(
            found,
            [(1, 0, 0, 0), (1, 1, 3, 0), (1, 1, 1, 1), (1, 2, 2, 1)]
        );

        // An empty verse between two equal records ends the entry.
        let slots = [
            at(0, 0),
            at(0, 0),
            at(0, 0),
            at(0, 0),
            at(20, 9),
            at(0, 0),
            at(20, 9),
        ];
        assert_eq!(groups(&slots, &places).len(), 2);
    }
}

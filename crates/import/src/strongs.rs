//! Reads Strong's own dictionaries of the Hebrew and Greek words into a lexicon module, from the
//! XML Open Scriptures keeps (github.com/openscriptures/strongs): the Hebrew in OSIS
//! (`StrongHebrewG.xml`, edited by David Troidl and David Instone-Brewer), the Greek in Ulrik
//! Petersen's own format (`strongsgreek.xml`). Both say "Public Domain".
//!
//! Only Strong's own parts are taken: the word, its transliteration and pronunciation, where it
//! comes from, what it means and how the KJV renders it. The Hebrew file also numbers each word
//! in the Theological Wordbook of the Old Testament, which is not public domain, and outlines its
//! senses from an unnamed source; neither is read. A word written in the text of an entry with
//! its number becomes the number and its transliteration, `H24 ʼâbîyb`, so it can be looked up.

use std::collections::HashMap;
use std::fmt::Write as _;
use std::path::Path;

use bible_core::module::{LexiconEntry, LexiconWriter, ModuleInfo, is_strong_number};
use roxmltree::{Document, Node, ParsingOptions};

use crate::Error;

/// Words the Greek file names by a number no word has, and the numbers meant: Hebrew words taken
/// for Greek ones, and slips of a digit ("little-spirited" is from the word for spirit, G5590).
const MISPRINTS: &[(&str, &str)] = &[
    ("G3203", "G3303"),
    ("G5689", "H5689"),
    ("G5869", "H5869"),
    ("G6590", "G5590"),
    ("G7343", "H7343"),
];

/// What was kept of the two dictionaries, and what was not.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Summary {
    /// The Hebrew and Aramaic words written.
    pub hebrew: usize,
    /// The Greek words written.
    pub greek: usize,
    /// Numbers the dictionaries skip (Strong left some Greek numbers unused), left out.
    pub unused: usize,
}

const OSIS: &str = "http://www.bibletechnologies.net/2003/OSIS/namespace";

/// Builds the module at `out` from the text of the Hebrew and the Greek files.
pub fn import(hebrew: &str, greek: &str, out: &Path, info: &ModuleInfo) -> Result<Summary, Error> {
    // The Greek file declares its own layout (a DTD) before its entries.
    let parse = |text, name| {
        let options = ParsingOptions {
            allow_dtd: true,
            ..ParsingOptions::default()
        };
        Document::parse_with_options(text, options)
            .map_err(|error| Error::Damaged(format!("the {name} dictionary: {error}")))
    };
    let hebrew = parse(hebrew, "Hebrew")?;
    let greek = parse(greek, "Greek")?;

    let hebrew_entries: Vec<Node> = hebrew
        .descendants()
        .filter(|node| node.has_tag_name((OSIS, "div")) && node.attribute("type") == Some("entry"))
        .collect();
    let greek_entries: Vec<Node> = greek
        .descendants()
        .filter(|node| node.has_tag_name("entry"))
        .collect();

    // Every word's transliteration, for the numbers an entry names (the Greek names them bare).
    let mut spelled: HashMap<String, String> = HashMap::new();
    for entry in &hebrew_entries {
        if let Some(word) = child(*entry, (OSIS, "w")) {
            spelled.insert(
                word.attribute("ID").unwrap_or_default().to_owned(),
                word.attribute("xlit").unwrap_or_default().to_owned(),
            );
        }
    }
    for entry in &greek_entries {
        if let (Some(number), Some(word)) = (greek_number(*entry), child(*entry, "greek")) {
            spelled.insert(
                number,
                word.attribute("translit").unwrap_or_default().to_owned(),
            );
        }
    }

    let mut writer = LexiconWriter::create(out, info)?;
    let mut summary = Summary {
        hebrew: 0,
        greek: 0,
        unused: 0,
    };
    for entry in &hebrew_entries {
        writer.add(&hebrew_entry(*entry)?)?;
        summary.hebrew += 1;
    }
    for entry in &greek_entries {
        match greek_entry(*entry, &spelled)? {
            Some(found) => {
                writer.add(&found)?;
                summary.greek += 1;
            }
            None => summary.unused += 1,
        }
    }
    writer.finish()?;
    Ok(summary)
}

/// A Hebrew entry: `<w ID lemma xlit POS>` for the word (POS holds the pronunciation), then notes
/// for where it comes from (`exegesis`), what it means (`explanation`) and how the KJV renders it
/// (`translation`).
fn hebrew_entry(entry: Node) -> Result<LexiconEntry, Error> {
    let word = child(entry, (OSIS, "w"))
        .ok_or_else(|| Error::Damaged(format!("a Hebrew entry without its word: {entry:?}")))?;
    let attribute = |name| word.attribute(name).unwrap_or_default().to_owned();
    let note = |kind| {
        entry
            .children()
            .find(|node| node.has_tag_name((OSIS, "note")) && node.attribute("type") == Some(kind))
            .map(|note| hebrew_text(note))
            .unwrap_or_default()
    };
    let found = LexiconEntry {
        strong: attribute("ID"),
        lemma: attribute("lemma"),
        transliteration: attribute("xlit"),
        pronunciation: attribute("POS"),
        derivation: note("exegesis"),
        // Braces are the editors' mark for a meaning they supplied: nothing to the reader.
        definition: note("explanation").replace(['{', '}'], ""),
        renderings: note("translation").replace(['{', '}'], ""),
    };
    checked(found)
}

/// The words of a Hebrew note: a word named with its number as the number and its spelling,
/// emphasis as plain words, and the editors' notes on misprints left out.
fn hebrew_text(note: Node) -> String {
    let mut text = String::new();
    for node in note.children() {
        if node.is_text() {
            text.push_str(node.text().unwrap_or_default());
        } else if node.has_tag_name((OSIS, "w")) {
            let spelling = node
                .attribute("xlit")
                .or_else(|| node.attribute("lemma"))
                .unwrap_or_default();
            match node.attribute("src") {
                Some(number) => {
                    let _ = write!(text, "H{number} {spelling}");
                }
                None => text.push_str(spelling),
            }
        } else if !node.has_tag_name((OSIS, "note")) {
            text.push_str(&hebrew_text(node));
        }
    }
    tidy(&text)
}

/// A Greek entry: its number (`strongs="00001"`), `<greek unicode translit>` for the word,
/// `<pronunciation strongs>`, then `strongs_derivation`, `strongs_def` and `kjv_def`. Some
/// entries say what the word means in the derivation alone, and some go on after the KJV's
/// renderings; both belong to the meaning. None for a number Strong left unused.
fn greek_entry(
    entry: Node,
    spelled: &HashMap<String, String>,
) -> Result<Option<LexiconEntry>, Error> {
    let number = greek_number(entry)
        .ok_or_else(|| Error::Damaged(format!("a Greek entry without its number: {entry:?}")))?;
    let Some(word) = child(entry, "greek") else {
        return Ok(None);
    };
    let part = |name| {
        child(entry, name)
            .map(|node| greek_text(node.children(), spelled))
            .unwrap_or_default()
    };
    let (mut derivation, mut definition) = (part("strongs_derivation"), part("strongs_def"));
    if definition.is_empty() {
        definition = std::mem::take(&mut derivation);
    }
    let renderings = part("kjv_def");
    let renderings = spell_marks(
        renderings
            .trim_start_matches(':')
            .trim_start_matches("--")
            .trim_start(),
    );
    if let Some(kjv) = child(entry, "kjv_def") {
        let after = greek_text(kjv.next_siblings().skip(1), spelled);
        // A bare number is a page's, left in by mistake.
        if after.contains(|c: char| !c.is_ascii_digit()) {
            // The renderings ended a sentence the meaning had left open.
            if !definition.ends_with(['.', ':', ';', ',', '!', '?']) {
                definition.push('.');
            }
            definition = format!("{definition} {after}");
        }
    }
    let found = LexiconEntry {
        strong: number,
        lemma: word.attribute("unicode").unwrap_or_default().to_owned(),
        transliteration: word.attribute("translit").unwrap_or_default().to_owned(),
        pronunciation: child(entry, "pronunciation")
            .and_then(|node| node.attribute("strongs"))
            .unwrap_or_default()
            .to_owned(),
        derivation,
        definition,
        renderings,
    };
    checked(found).map(Some)
}

/// The words of a stretch of a Greek entry: Greek as its letters, a number named as the number
/// and its spelling, and the numbers listed to see at the end of an entry left out.
fn greek_text<'a, 'input: 'a>(
    nodes: impl Iterator<Item = Node<'a, 'input>>,
    spelled: &HashMap<String, String>,
) -> String {
    let mut text = String::new();
    for node in nodes {
        if node.is_text() {
            text.push_str(node.text().unwrap_or_default());
        } else if node.has_tag_name("greek") {
            text.push_str(node.attribute("unicode").unwrap_or_default());
        } else if node.has_tag_name("pronunciation") {
            text.push_str(node.attribute("strongs").unwrap_or_default());
        } else if node.has_tag_name("strongsref") {
            let letter = if node.attribute("language") == Some("HEBREW") {
                'H'
            } else {
                'G'
            };
            let digits = node
                .attribute("strongs")
                .unwrap_or_default()
                .trim_start_matches('0');
            let number = format!("{letter}{digits}");
            let number = MISPRINTS
                .iter()
                .find(|(wrong, _)| *wrong == number)
                .map_or(number, |(_, right)| (*right).to_owned());
            match spelled.get(&number).filter(|spelling| !spelling.is_empty()) {
                Some(spelling) => {
                    let _ = write!(text, "{number} {spelling}");
                }
                None => text.push_str(&number),
            }
        } else if !node.has_tag_name("see") {
            text.push_str(&greek_text(node.children(), spelled));
        }
    }
    tidy(&text)
}

/// Strong marks a rendering made together with other words `+` and one made by idiom `X`. The
/// Hebrew file spells these `[phrase]` and `[idiom]`, so the Greek is spelled so too.
fn spell_marks(renderings: &str) -> String {
    renderings
        .split(' ')
        .map(|word| {
            let bare = word.trim_start_matches('(');
            let open = &word[..word.len() - bare.len()];
            let spelled = match bare {
                "X" => "[idiom]".to_owned(),
                "+" => "[phrase]".to_owned(),
                _ => match bare.strip_prefix('+') {
                    Some(rest) if rest.starts_with('…') => format!("[phrase] {rest}"),
                    _ => bare.to_owned(),
                },
            };
            format!("{open}{spelled}")
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// `G1` for `<entry strongs="00001">`.
fn greek_number(entry: Node) -> Option<String> {
    let digits = entry.attribute("strongs")?.trim_start_matches('0');
    Some(format!("G{digits}"))
}

/// The first child element with the name.
fn child<'a, 'input>(
    node: Node<'a, 'input>,
    name: impl Into<roxmltree::ExpandedName<'a, 'a>> + Copy,
) -> Option<Node<'a, 'input>> {
    node.children().find(|child| child.has_tag_name(name))
}

/// One space wherever the files break a line or pad, and none at the ends.
fn tidy(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Some entries begin their meaning in the origin and leave only what follows from it as the
/// meaning: "God" would say "figuratively, a magistrate". Gives such a meaning its beginning back.
fn with_whole_meaning(mut entry: LexiconEntry) -> LexiconEntry {
    if !["figuratively", "by implication", "by extension"]
        .iter()
        .any(|start| entry.definition.starts_with(start))
    {
        return entry;
    }
    let mut depth = 0;
    let mut clause = 0;
    let mut meaning = None;
    for (at, c) in entry.derivation.char_indices() {
        if at == clause
            && depth == 0
            && ["a ", "to ", "properly"]
                .iter()
                .any(|start| entry.derivation[at..].starts_with(start))
            && !entry.derivation[at..].starts_with("a primitive")
        {
            meaning = Some(at);
            break;
        }
        match c {
            '(' => depth += 1,
            ')' => depth -= 1,
            ';' | ' ' if clause == at => clause = at + 1,
            ';' => clause = at + 1,
            _ => {}
        }
    }
    if let Some(at) = meaning {
        let begun = entry.derivation.split_off(at);
        let begun = begun.trim_end_matches([';', ' ']);
        entry.definition = format!("{begun}; {}", entry.definition);
        entry.derivation.truncate(entry.derivation.trim_end().len());
    }
    entry
}

/// The files end the origin at its first semicolon, even one within brackets: "from ὤψ (the
/// countenance;" and then "from G3700); man-faced" as the meaning. Gives such a bracket back whole
/// to the origin, or to the meaning where that is what it explains, and closes a meaning's
/// bracket that was left open at its end.
fn with_whole_brackets(mut entry: LexiconEntry) -> LexiconEntry {
    let step = |c: char| match c {
        '(' => 1,
        ')' => -1,
        _ => 0,
    };
    // After the first `end` in `text` that stands outside brackets, `depth` deep at the start.
    let after = |text: &str, mut depth: i32, end: char| {
        text.char_indices().find_map(|(at, c)| {
            depth += step(c);
            (c == end && depth == 0).then_some(at + 1)
        })
    };
    let open: i32 = entry.derivation.chars().map(step).sum();
    if open > 0
        && let Some(closed) = after(&entry.definition, open, ')')
    {
        let mut clause = 0;
        while let Some(next) = after(&entry.derivation[clause..], 0, ';') {
            clause += next;
        }
        let begun = &entry.derivation[clause..];
        let meaning = if ["to ", "properly"]
            .iter()
            .any(|start| begun.trim_start().starts_with(start))
        {
            Some(clause)
        } else {
            begun
                .find("preposition denoting")
                .map(|at| clause + at + "preposition".len())
        };
        if let Some(at) = meaning {
            let begun = entry.derivation.split_off(at);
            entry.definition = format!("{} {}", begun.trim_start(), entry.definition);
        } else if let Some(end) = after(&entry.definition[closed..], 0, ';')
            && !entry.definition[closed + end..].trim().is_empty()
        {
            let meaning = entry.definition.split_off(closed + end);
            entry.derivation = format!("{} {}", entry.derivation, entry.definition);
            meaning.trim_start().clone_into(&mut entry.definition);
        }
    }
    if entry.definition.chars().map(step).sum::<i32>() == 1 && !entry.definition.ends_with('.') {
        entry.definition.push(')');
    }
    entry
}

/// An entry as the module takes it, or what is wrong with it.
fn checked(entry: LexiconEntry) -> Result<LexiconEntry, Error> {
    let entry = with_whole_meaning(with_whole_brackets(entry));
    if !is_strong_number(&entry.strong) || entry.lemma.is_empty() || entry.definition.is_empty() {
        return Err(Error::Damaged(format!(
            "an entry without its number, word or meaning: {entry:?}"
        )));
    }
    Ok(entry)
}

#[cfg(test)]
mod tests {
    use bible_core::module::Lexicon;
    use tempfile::TempDir;

    use super::*;

    const HEBREW: &str = r#"<?xml version="1.0" encoding="utf-8"?>
<osis xmlns="http://www.bibletechnologies.net/2003/OSIS/namespace"><osisText><div type="glossary">
  <div type="entry" n="1">
    <w gloss="4a" lemma="אָב" morph="n-m" POS="awb" xlit="ʼâb" ID="H1" xml:lang="heb">אב</w>
    <list><item>1) father of an individual</item></list>
    <note type="exegesis">a primitive word;</note>
    <note type="explanation"><hi>father</hi>, in a literal and immediate, or figurative and remote application</note>
    <note type="translation">chief, (fore-) father(-less), [idiom] patrimony, principal.</note>
  </div>
  <div type="entry" n="50">
    <w lemma="אֲבִישׁוּעַ" POS="ab-ee-shoo'-ah" xlit="ʼĂbîyshûwaʻ" ID="H50">אבישוע</w>
    <note type="x-typo">xlit corrected to <catchWord>ʼĂbîyshûwaʻ</catchWord></note>
    <note type="exegesis">from <w lemma="אָב" POS="awb" src="1" xlit="ʼâb" /> and <w lemma="שׁוֹעַ" POS="sho'-ah" src="7771" xlit="shôwaʻ" />;<note type="x-typo">a misprint</note>
      father of plenty (i.e. prosperous);</note>
    <note type="explanation"><hi>Abishua</hi>, the name of two Israelites</note>
    <note type="translation">Abishua.</note>
  </div>
</div></osisText></osis>"#;

    const GREEK: &str = r#"<?xml version='1.0' encoding='utf-8' standalone='yes'?>
<!DOCTYPE strongsdictionary [
   <!ELEMENT strongsdictionary (prologue, entries) >
   <!ATTLIST entry strongs CDATA #REQUIRED >
 ]>
<strongsdictionary><prologue>Public Domain -- Copy Freely</prologue><entries>
<entry strongs="00002">
 <strongs>2</strongs>   <greek BETA="*)AARW/N" unicode="Ἀαρών" translit="Aarṓn"/>   <pronunciation strongs="ah-ar-ohn'"/>
 <strongs_derivation>of Hebrew origin (<strongsref language="HEBREW" strongs="0001"/>);</strongs_derivation><strongs_def> Aaron, the brother
 of Moses</strongs_def><kjv_def>:--Aaron, (+ Moses and) X Aaron, +…fore.</kjv_def>
<see language="HEBREW" strongs="0001"/>
</entry>
<entry strongs="00302">
 <strongs>302</strongs>   <greek BETA="A)/N" unicode="ἄν" translit="án" />   <pronunciation strongs="an" />
 <strongs_derivation>a primary particle, denoting a supposition</strongs_derivation><kjv_def>:--(what-, who-)soever.</kjv_def> Usually
 unexpressed. Also contracted for <strongsref language="GREEK" strongs="2"/>.
<see language="GREEK" strongs="2" />
</entry>
<entry strongs="02717">
 <strongs>2717</strongs>
</entry>
</entries></strongsdictionary>"#;

    fn info() -> ModuleInfo {
        ModuleInfo {
            id: "strongs".into(),
            name: "Strong's dictionaries".into(),
            abbreviation: "Strong's".into(),
            language: "en".into(),
            license: "Public domain".into(),
            source: None,
        }
    }

    #[test]
    fn strongs_own_parts_are_kept_and_the_numbers_an_entry_names_are_spelled() {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join("strongs.sqlite");
        let summary = import(HEBREW, GREEK, &path, &info()).unwrap();
        assert_eq!(
            summary,
            Summary {
                hebrew: 2,
                greek: 2,
                unused: 1
            }
        );
        let lexicon = Lexicon::open(&path).unwrap();

        let father = lexicon.entry("H1").unwrap().unwrap();
        assert_eq!(father.lemma, "אָב");
        assert_eq!(father.transliteration, "ʼâb");
        assert_eq!(father.pronunciation, "awb");
        assert_eq!(father.derivation, "a primitive word;");
        assert_eq!(
            father.definition,
            "father, in a literal and immediate, or figurative and remote application"
        );
        assert_eq!(
            father.renderings,
            "chief, (fore-) father(-less), [idiom] patrimony, principal."
        );

        let abishua = lexicon.entry("H50").unwrap().unwrap();
        assert_eq!(
            abishua.derivation,
            "from H1 ʼâb and H7771 shôwaʻ; father of plenty (i.e. prosperous);"
        );

        let aaron = lexicon.entry("G2").unwrap().unwrap();
        assert_eq!(aaron.lemma, "Ἀαρών");
        assert_eq!(aaron.transliteration, "Aarṓn");
        assert_eq!(aaron.pronunciation, "ah-ar-ohn'");
        assert_eq!(aaron.derivation, "of Hebrew origin (H1 ʼâb);");
        assert_eq!(aaron.definition, "Aaron, the brother of Moses");
        assert_eq!(
            aaron.renderings,
            "Aaron, ([phrase] Moses and) [idiom] Aaron, [phrase] …fore."
        );

        let particle = lexicon.entry("G302").unwrap().unwrap();
        assert_eq!(particle.derivation, "");
        assert_eq!(
            particle.definition,
            "a primary particle, denoting a supposition. Usually unexpressed. Also contracted for G2 Aarṓn."
        );
        assert_eq!(particle.renderings, "(what-, who-)soever.");

        assert_eq!(lexicon.entry("G2717").unwrap(), None);
    }

    fn entry_of(origin: &str, meaning: &str) -> LexiconEntry {
        LexiconEntry {
            strong: "G1".into(),
            lemma: "α".into(),
            transliteration: String::new(),
            pronunciation: String::new(),
            derivation: origin.into(),
            definition: meaning.into(),
            renderings: String::new(),
        }
    }

    #[test]
    fn a_bracket_cut_in_two_is_made_whole() {
        for (origin, meaning, whole_origin, whole_meaning) in [
            // The bracket belongs to the origin.
            (
                "from G435 anḗr and ὤψ (the countenance;",
                "from G3700 optánomai); man-faced, i.e. a human being",
                "from G435 anḗr and ὤψ (the countenance; from G3700 optánomai);",
                "man-faced, i.e. a human being",
            ),
            (
                "a primary verb, δόκω (used only in certain tenses;",
                "compare G1166 deiknýō) of the same meaning; to think",
                "a primary verb, δόκω (used only in certain tenses; compare G1166 deiknýō) of the same \
                 meaning;",
                "to think",
            ),
            // It belongs to a meaning the origin began.
            (
                "a primary verb; to take (in many ways;",
                "while G138 is more violent)",
                "a primary verb;",
                "to take (in many ways; while G138 is more violent)",
            ),
            (
                "a primary preposition denoting origin (the point), from, out (of place;",
                "literal or figurative). Often used in composition; often of completion.",
                "a primary preposition",
                "denoting origin (the point), from, out (of place; literal or figurative). Often used \
                 in composition; often of completion.",
            ),
            // The end of a meaning's bracket is lost.
            (
                "from G2857 Kolossaí;",
                "a Colossæan, (i.e. inhabitant of Colossæ",
                "from G2857 Kolossaí;",
                "a Colossæan, (i.e. inhabitant of Colossæ)",
            ),
            // Nothing to mend, and nothing to mend it with.
            ("from G1 (a; b);", "a (c)", "from G1 (a; b);", "a (c)"),
            ("from G1 (a;", "a beach", "from G1 (a;", "a beach"),
        ] {
            let entry = with_whole_brackets(entry_of(origin, meaning));
            assert_eq!(
                (entry.derivation.as_str(), entry.definition.as_str()),
                (whole_origin, whole_meaning)
            );
        }
    }

    #[test]
    fn a_meaning_begun_in_the_origin_is_made_whole() {
        let whole = |origin: &str, meaning: &str| {
            let entry = with_whole_meaning(entry_of(origin, meaning));
            (entry.derivation, entry.definition)
        };
        let pair = |a: &str, b: &str| (a.to_owned(), b.to_owned());
        assert_eq!(
            whole(
                "of uncertain affinity; a deity, the supreme Divinity;",
                "figuratively, a magistrate"
            ),
            pair(
                "of uncertain affinity;",
                "a deity, the supreme Divinity; figuratively, a magistrate"
            )
        );
        assert_eq!(
            whole("properly, to distinguish;", "by implication, to try"),
            pair("", "properly, to distinguish; by implication, to try")
        );
        // Only an origin, and a meaning whole already.
        for (origin, meaning) in [
            (
                "from G303 aná (to; a thing) and G4579;",
                "figuratively, to excite",
            ),
            ("a primitive root;", "figuratively, to stop"),
            ("from G1; a deity;", "a magistrate"),
        ] {
            assert_eq!(whole(origin, meaning), pair(origin, meaning));
        }
    }
}

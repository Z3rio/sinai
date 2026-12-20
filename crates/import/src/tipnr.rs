//! Reads STEP Bible's TIPNR ("Translators Individualised Proper Names with all References"),
//! the list of every person and place in the Bible with the verses each is named in.
//!
//! The file is tab-separated text. A record starts with a line `$========== PERSON(s)` (or
//! `PLACE`, `PLACE+PERSON`, `OTHER`), then a line about the person or place, then one line, starting
//! with `–`, for each form of the name: its Strong's number and every verse it is used in. A
//! line `– Total` ends the forms; lines starting with `@` hold descriptions, which this importer
//! does not read (STEP Bible says they were written with an AI model). See the file's own header
//! for every field.
//!
//! Data created by www.STEPBible.org based on work at Tyndale House Cambridge (CC BY 4.0).

use bible_core::canon;
use bible_core::study::{Kind, Reference};

/// One person or place.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Record {
    /// The unique name, such as `Joseph@Gen.30.24-Rev`: the name, then where they are first
    /// named and the last book they are named in.
    pub id: String,
    /// Person or place. Records of other things (months, gods, titles) are not read.
    pub kind: Option<Kind>,
    /// The name as the ESV gives it, with spaces for the underscores of the unique name.
    pub name: String,
    /// For a person: a line saying who they are, such as "Jacob's son living at the time of the
    /// Patriarchs". For a place: the land it is in, when the file gives one.
    pub summary: Option<String>,
    /// For a place: the name OpenBible.info knows it by, and, when the place has not been
    /// found, what it is near: `Bethel_2= near Ai (Ai@Gen.12.8-Neh=H5857G)`.
    pub openbible: Option<String>,
    /// Unique names of the father and the mother, when known.
    pub father: Option<String>,
    /// See `father`.
    pub mother: Option<String>,
    /// Unique names of brothers and sisters.
    pub siblings: Vec<String>,
    /// Unique names of husbands and wives.
    pub partners: Vec<String>,
    /// Unique names of sons and daughters.
    pub children: Vec<String>,
    /// The forms of the name, each with its Strong's number and verses.
    pub forms: Vec<Form>,
}

/// One form of a name: a spelling, a Greek form, another name for the same person.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Form {
    /// The plain Strong's number, as Bible modules write it: `H3130`, `G2501`.
    pub strong: String,
    /// The name in English Bibles: the ESV's first, then other spellings (the KJV's among them).
    pub names: Vec<String>,
    /// Every verse this form names the person or place in.
    pub verses: Vec<Reference>,
}

/// What reading the file found, besides the records.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Read {
    /// People and places.
    pub records: Vec<Record>,
    /// References that name no verse of a book in the canon (the Septuagint's, mostly).
    pub skipped_references: usize,
}

/// Reads TIPNR's text.
pub fn parse(text: &str) -> Read {
    let mut read = Read::default();
    let mut lines = text.lines().map(|line| line.trim_end_matches('\r'));
    let mut current: Option<Record> = None;
    while let Some(line) = lines.next() {
        if let Some(section) = line.strip_prefix('$') {
            if let Some(done) = current.take() {
                read.records.push(done);
            }
            let layout = section_layout(section.split('\t').next().unwrap_or_default());
            let Some(layout) = layout else { continue };
            // The line after the section mark describes the person or place; in the file's
            // header the same marks introduce field descriptions, which have no `@` in them.
            let Some(head) = lines.next() else { break };
            current = record(layout, head);
        } else if let Some(form) = line.strip_prefix('–')
            && let Some(record) = current.as_mut()
            && let Some(form) = parse_form(form, &mut read.skipped_references)
        {
            record.forms.push(form);
        }
    }
    if let Some(done) = current {
        read.records.push(done);
    }
    read
}

/// How the line about a person or place is laid out.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Layout {
    Person,
    Place,
    /// A place named after a person (`PLACE+PERSON`): a place, in a person's fields.
    PlaceAsPerson,
}

fn section_layout(section: &str) -> Option<Layout> {
    let section = section.trim_start_matches('=').trim();
    match section {
        "PERSON(s)" => Some(Layout::Person),
        "PLACE" => Some(Layout::Place),
        "PLACE+PERSON" => Some(Layout::PlaceAsPerson),
        _ => None,
    }
}

/// Reads the line about a person or place.
fn record(layout: Layout, line: &str) -> Option<Record> {
    let fields: Vec<&str> = line.split('\t').map(str::trim).collect();
    let field = |at: usize| fields.get(at).copied().unwrap_or_default();
    let (id, _strong) = field(0).split_once('=')?;
    let (name, _) = id.split_once('@')?;
    let mut record = Record {
        id: id.to_owned(),
        kind: Some(if layout == Layout::Person {
            Kind::Person
        } else {
            Kind::Place
        }),
        name: name.replace('_', " "),
        ..Record::default()
    };
    match layout {
        Layout::Person => {
            record.summary = text(field(1));
            let (father, mother) = field(2).split_once('+').unwrap_or((field(2), ""));
            record.father = link(father);
            record.mother = link(mother);
            record.siblings = links(field(3));
            record.partners = links(field(4));
            record.children = links(field(5));
        }
        Layout::Place => {
            record.openbible = text(field(1));
            record.summary = text(field(6));
        }
        // Its fields describe the person it is named after, not where it is.
        Layout::PlaceAsPerson => {}
    }
    Some(record)
}

/// A field's text, or nothing for an empty field or the `>` that stands for one.
fn text(field: &str) -> Option<String> {
    let field = field.trim();
    (!field.is_empty() && field != ">").then(|| field.to_owned())
}

/// A unique name in a list of relatives, without the marks after it: `(?)` for an uncertain
/// link, `(d)` for a descendant, `(a)` for an ancestor, `(f)` for a founder.
fn link(text: &str) -> Option<String> {
    let text = text.trim();
    let text = text.split_once('(').map_or(text, |(name, _)| name).trim();
    let text = text.split_once('=').map_or(text, |(name, _)| name).trim();
    text.contains('@').then(|| text.to_owned())
}

fn links(text: &str) -> Vec<String> {
    text.split(',').filter_map(link).collect()
}

/// Reads a form line (after its `–`). Lines that sum up the forms, list a clan named after the
/// person (`Group`) or stand for someone left unnamed (`Mentioned`) are not forms of the name.
fn parse_form(line: &str, skipped: &mut usize) -> Option<Form> {
    let fields: Vec<&str> = line.split('\t').map(str::trim).collect();
    let significance = fields.first()?.trim();
    if significance.starts_with("Total")
        || significance.starts_with("Group")
        || significance.starts_with("Mentioned")
    {
        return None;
    }
    let numbers = fields.get(2)?;
    // `H3130G«H3130=יוֹסֵף`: the disambiguated number, then the plain one and the word.
    let (_, plain) = numbers.split_once('«')?;
    let plain = plain.split_once('=').map_or(plain, |(number, _)| number);
    let strong = plain_strong(plain)?;
    let names = fields
        .get(3)
        .map(|names| {
            names
                .split(';')
                .map(|name| name.split_once('=').map_or(name, |(name, _)| name).trim())
                .filter(|name| !name.is_empty())
                .map(str::to_owned)
                .collect()
        })
        .unwrap_or_default();
    let verses = fields
        .get(4)
        .map(|refs| {
            refs.split(';')
                .map(str::trim)
                .filter(|reference| !reference.is_empty())
                .filter_map(|reference| {
                    let found = reference_of(reference);
                    if found.is_none() {
                        *skipped += 1;
                    }
                    found
                })
                .collect()
        })
        .unwrap_or_default();
    Some(Form {
        strong,
        names,
        verses,
    })
}

/// `H0175` or `H6152a` as a Bible module writes it: `H175`, `H6152`.
fn plain_strong(number: &str) -> Option<String> {
    let mut chars = number.trim().chars();
    let prefix = chars.next().filter(|c| matches!(c, 'H' | 'G'))?;
    let digits: String = chars.take_while(char::is_ascii_digit).collect();
    let digits = digits.trim_start_matches('0');
    (!digits.is_empty()).then(|| format!("{prefix}{digits}"))
}

/// `Exo.7.10a` as a verse. A psalm's title (`Psa.3.0`) belongs to its first verse, where the
/// King James Version prints it. The Septuagint's references (`LXX.Est.3.1`) give nothing.
pub fn reference_of(reference: &str) -> Option<Reference> {
    let mut parts = reference.split('.');
    let book = parts.next()?.to_ascii_uppercase();
    let chapter = parts.next()?.parse().ok()?;
    let verse = parts.next()?;
    let digits: String = verse.chars().take_while(char::is_ascii_digit).collect();
    let verse: u16 = digits.parse().ok()?;
    if parts.next().is_some() {
        return None;
    }
    let book = canon::lookup(&book)?.code.to_owned();
    Some(Reference {
        book,
        chapter,
        verse: verse.max(1),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Two men called Joseph and a place, as the file has them (shortened), with the file's
    /// field descriptions before them, which must not be read as records.
    const SAMPLE: &str = "\
$==========PERSON(s)\t\t\t
UnifiedName=uStrong\tDescription\tParents Male+Female\tSiblings\tPartners\tOffspring
– Significance\tUniqueName\tdStrong«eStrong=Heb/Grk\tTranslated name
$========== PERSON(s)\t\t\t
Joseph@Gen.30.24-Rev=H3130G\tJacob's son living at the time of the Patriarchs\tIsrael@Gen.25.26-Rev + Rachel@Gen.29.6-Mat\tReuben@Gen.29.32-Rev, Benjamin@Gen.35.18-Php\tAsenath@Gen.41.45-\tManasseh@Gen.41.51-Rev, Ephraim@Gen.41.52-1Ch\tTribe of Joseph\t#A man\tMale
– Named\tJoseph@Gen.30.24-Rev\tH3130G«H3130=יוֹסֵף\tJoseph\tGen.30.24; Gen.37.2a; Gen.37.2b; Gen.37.3
– Named\tZaphenath-paneah|Joseph@Gen.30.24-Rev\tH6847«H6847=צָֽפְנַת פַּעְנֵחַ\tZaphenath-paneah =ESV,NIV; Zaphnath-paaneah =KJV\tGen.41.45
– Greek\tJoseph@Gen.30.24-Rev\tG2501N«G2501=Ἰωσήφ\tJoseph\tJhn.4.5; Heb.11.22; LXX.Gen.50.1;
– Total\tJoseph or Zaphenath-paneah\tJoseph\tH3130G, H6847\tGen.30.24; Gen.30.25\t230
@Briefest= Jacob's son
@Brief= Son of Jacob, ruler in Egypt
@Article= Written with an AI model.
@Ambiguity=
$========== PERSON(s)\t\t\t
Joseph@Mat.1.16-Jhn=G2501G\tMary's husband living at the time of the New Testament\tJacob@Mat.1.15- + \tAlphaeus@Mat.10.3-Act(?)\tMary@Mat.1.16-Act\t\t>\t#A man\tMale
– Named\tJoseph@Mat.1.16-Jhn\tG2501G«G2501=Ἰωσήφ\tJoseph\tMat.1.16; Mat.2.13
– Mentioned\tJoseph_servant@Mat.1.16\tG1401H=.\t[ ]\tMat.1.17
– Total\tJoseph\tJoseph\tG2501G\tMat.1.16; 2.13\t2
$========== OTHER\t\t\t
Abib@Exo.13.4-Est=H0024G\tName of the 1st month\t\t\t\t\t>\t#Name\tTime
– Named\tAbib@Exo.13.4-Est\tH0024G«H0024=אָבִיב\tAbib\tExo.13.4
$========== PLACE\t\t\t
Abdon@Jos.19.28-1Ch=H5658G\tEbron\t\t\thttps://www.google.com/maps/@33.04,35.14,14z\thttps://palopenmaps.org\tTribe of Asher\t#A location\tPlace
– Named\tAbdon@Jos.19.28-1Ch\tH5658G«H5658=עַבְדּוֹן\tAbdon\tJos.21.30; 1Ch.6.74
– Named\tEbron|Abdon@Jos.19.28-1Ch\tH5683«H5683=עֶבְרֹן\tEbron =ESV; Abdon =NIV; Hebron =KJV\tJos.19.28
– Group\tAbdonites@Jos.19.28-1Ch\tH5659«H5659=x\tAbdonite\tJos.19.29
– Total\tAbdon or Ebron\tAbdon, Ebron\tH5658G, H5683\tJos.19.28; 21.30\t3
";

    fn verse(book: &str, chapter: u16, verse: u16) -> Reference {
        Reference {
            book: book.into(),
            chapter,
            verse,
        }
    }

    #[test]
    fn people_and_places_are_read_and_other_records_left_out() {
        let read = parse(SAMPLE);
        let ids: Vec<_> = read.records.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(
            ids,
            [
                "Joseph@Gen.30.24-Rev",
                "Joseph@Mat.1.16-Jhn",
                "Abdon@Jos.19.28-1Ch"
            ]
        );
        assert_eq!(read.skipped_references, 1, "the Septuagint's reference");
    }

    #[test]
    fn a_person_has_family_and_forms_with_verses() {
        let read = parse(SAMPLE);
        let joseph = &read.records[0];
        assert_eq!(joseph.kind, Some(Kind::Person));
        assert_eq!(joseph.name, "Joseph");
        assert_eq!(
            joseph.summary.as_deref(),
            Some("Jacob's son living at the time of the Patriarchs")
        );
        assert_eq!(joseph.father.as_deref(), Some("Israel@Gen.25.26-Rev"));
        assert_eq!(joseph.mother.as_deref(), Some("Rachel@Gen.29.6-Mat"));
        assert_eq!(
            joseph.siblings,
            ["Reuben@Gen.29.32-Rev", "Benjamin@Gen.35.18-Php"]
        );
        assert_eq!(joseph.partners, ["Asenath@Gen.41.45-"]);
        assert_eq!(joseph.children.len(), 2);

        let strongs: Vec<_> = joseph.forms.iter().map(|f| f.strong.as_str()).collect();
        assert_eq!(strongs, ["H3130", "H6847", "G2501"]);
        // A name twice in one verse (Gen.37.2a and b) is one verse.
        assert_eq!(
            joseph.forms[0].verses,
            [
                verse("GEN", 30, 24),
                verse("GEN", 37, 2),
                verse("GEN", 37, 2),
                verse("GEN", 37, 3)
            ]
        );
        assert_eq!(
            joseph.forms[1].names,
            ["Zaphenath-paneah", "Zaphnath-paaneah"]
        );
        assert_eq!(
            joseph.forms[2].verses,
            [verse("JHN", 4, 5), verse("HEB", 11, 22)]
        );

        // An uncertain link keeps the person and drops the mark; an unknown mother is none.
        let husband = &read.records[1];
        assert_eq!(husband.mother, None);
        assert_eq!(husband.siblings, ["Alphaeus@Mat.10.3-Act"]);
        assert_eq!(
            husband.forms.len(),
            1,
            "someone only mentioned is not a form"
        );
    }

    #[test]
    fn a_place_keeps_its_openbible_name_and_land() {
        let read = parse(SAMPLE);
        let abdon = &read.records[2];
        assert_eq!(abdon.kind, Some(Kind::Place));
        assert_eq!(abdon.openbible.as_deref(), Some("Ebron"));
        assert_eq!(abdon.summary.as_deref(), Some("Tribe of Asher"));
        assert_eq!(
            abdon.forms.len(),
            2,
            "a clan is not a form of the place's name"
        );
        assert_eq!(abdon.forms[1].names, ["Ebron", "Abdon", "Hebron"]);
    }

    #[test]
    fn references_and_numbers_are_written_as_modules_write_them() {
        assert_eq!(reference_of("1Sa.6.18"), Some(verse("1SA", 6, 18)));
        assert_eq!(reference_of("Psa.60.0"), Some(verse("PSA", 60, 1)));
        assert_eq!(reference_of("Exo.7.10b"), Some(verse("EXO", 7, 10)));
        assert_eq!(reference_of("LXX.Est.3.1"), None);
        assert_eq!(reference_of("Xyz.1.1"), None);
        assert_eq!(plain_strong("H0175").as_deref(), Some("H175"));
        assert_eq!(plain_strong("H6152a").as_deref(), Some("H6152"));
        assert_eq!(plain_strong("."), None);
    }
}

//! People and places: joins the sources into the prepared data Sinai commits, and builds the
//! study module from that data.
//!
//! Two steps, because one of the sources may not be passed on as it is. STEP Bible asks that its
//! TIPNR file not be posted elsewhere, so it stays out of the repository. [`prepare`] reads it with
//! the other sources and keeps only what the app needs; [`write_prepared`] writes that as three
//! tab-separated files (`people.tsv`, `places.tsv`, `mentions.tsv`) that are committed and diff
//! well. [`build_module`] then turns those files into the module, with no raw source needed.
//!
//! - **Who and where**: STEP Bible's TIPNR (CC BY 4.0), see [`crate::tipnr`].
//! - **Descriptions**: Easton's Bible Dictionary (1897, public domain), shortened.
//! - **Meanings of names**: Hitchcock's Bible Names Dictionary (1869, public domain).
//! - **Points**: OpenBible.info's Bible Geocoding Data (CC BY 4.0), see [`crate::openbible`].

use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::path::{Path, PathBuf};

use bible_core::module::Module;
use bible_core::study::{Entry, Kind, Point, Reference, Relation, StudyInfo, StudyWriter};

use crate::{Error, openbible, tipnr, zld};

/// The longest description kept from Easton, in characters, before it is cut at a sentence.
const DESCRIPTION_LIMIT: usize = 640;

/// Where the sources are.
#[derive(Debug, Clone)]
pub struct Sources {
    /// STEP Bible's TIPNR text file.
    pub tipnr: PathBuf,
    /// Easton's Bible Dictionary, an unpacked SWORD module (the folder holding `mods.d`).
    pub easton: PathBuf,
    /// Hitchcock's Bible Names Dictionary, an unpacked SWORD module.
    pub hitchcock: PathBuf,
    /// OpenBible.info's `ancient.jsonl`.
    pub openbible: PathBuf,
}

/// A family link: `other` is `from`'s father, mother and so on.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Link {
    /// The person the link is about.
    pub from: String,
    /// How the other is related to them.
    pub relation: Relation,
    /// The relative.
    pub other: String,
}

/// The verses one form of a name names a person or place in.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Named {
    /// The person or place.
    pub id: String,
    /// The plain Strong's number of the form.
    pub strong: String,
    /// The verses, in the order of the source, each once.
    pub verses: Vec<Reference>,
}

/// Everything the app needs about people and places.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Prepared {
    /// People and places, ordered by id.
    pub entries: Vec<Entry>,
    /// Family links between people.
    pub links: Vec<Link>,
    /// Where each is named, by Strong's number.
    pub mentions: Vec<Named>,
}

/// How well the sources joined.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Report {
    /// People read.
    pub people: usize,
    /// Places read.
    pub places: usize,
    /// Entries given a meaning from Hitchcock.
    pub meanings: usize,
    /// Entries given a description from Easton.
    pub descriptions: usize,
    /// Places given a point of their own.
    pub points: usize,
    /// Places shown at a place they are near, their own site being unknown.
    pub near: usize,
    /// Verses named, counting each person or place and number once a verse.
    pub mentions: usize,
    /// References that name no verse of the canon.
    pub skipped_references: usize,
}

/// Reads and joins the sources.
pub fn prepare(sources: &Sources) -> Result<(Prepared, Report), Error> {
    let read_text = |path: &Path| {
        std::fs::read_to_string(path).map_err(|source| Error::Read {
            path: path.to_owned(),
            source,
        })
    };
    let names = tipnr::parse(&read_text(&sources.tipnr)?);
    let sites = openbible::parse(&read_text(&sources.openbible)?)?;
    let easton = Dictionary::new(zld::read_dictionary(&sources.easton)?);
    let hitchcock = Dictionary::new(zld::read_dictionary(&sources.hitchcock)?);
    Ok(join(&names, &sites, &easton, &hitchcock))
}

/// A dictionary keyed by headword, with letters only (`BETH-EL` and `Bethel` are one key).
struct Dictionary {
    entries: HashMap<String, String>,
}

impl Dictionary {
    fn new(entries: Vec<zld::Entry>) -> Self {
        let mut keyed = HashMap::new();
        for entry in entries {
            keyed.entry(headword(&entry.key)).or_insert(entry.text);
        }
        Self { entries: keyed }
    }

    fn get(&self, name: &str) -> Option<(&str, &str)> {
        self.entries
            .get_key_value(&headword(name))
            .map(|(key, text)| (key.as_str(), text.as_str()))
    }
}

fn headword(name: &str) -> String {
    name.chars()
        .filter(|c| c.is_alphabetic())
        .flat_map(char::to_uppercase)
        .collect()
}

/// Joins the read sources.
fn join(
    names: &tipnr::Read,
    sites: &[openbible::Site],
    easton: &Dictionary,
    hitchcock: &Dictionary,
) -> (Prepared, Report) {
    let records: Vec<&tipnr::Record> = names
        .records
        .iter()
        .filter(|record| record.kind.is_some())
        .collect();
    let known: HashSet<&str> = records.iter().map(|record| record.id.as_str()).collect();
    let mut report = Report {
        skipped_references: names.skipped_references,
        ..Report::default()
    };

    let descriptions = describe(&records, easton);
    let points = locate(&records, sites);

    let mut entries = Vec::new();
    let mut links = BTreeSet::new();
    let mut mentions = Vec::new();
    for record in &records {
        let kind = record.kind.unwrap_or(Kind::Person);
        let meaning = candidate_names(record)
            .iter()
            .find_map(|name| hitchcock.get(name))
            .map(|(_, text)| plain(text))
            .filter(|text| !text.is_empty());
        let description = descriptions.get(record.id.as_str()).cloned();
        let point = points.get(record.id.as_str()).cloned();
        match kind {
            Kind::Person => report.people += 1,
            Kind::Place => report.places += 1,
        }
        report.meanings += usize::from(meaning.is_some());
        report.descriptions += usize::from(description.is_some());
        if let Some(point) = &point {
            if point.near.is_some() {
                report.near += 1;
            } else {
                report.points += 1;
            }
        }
        entries.push(Entry {
            id: record.id.clone(),
            kind,
            name: record.name.clone(),
            summary: record.summary.clone(),
            meaning,
            description,
            point,
        });

        let mut link = |relation: Relation, other: &str| {
            if known.contains(other) && other != record.id {
                links.insert(Link {
                    from: record.id.clone(),
                    relation,
                    other: other.to_owned(),
                });
            }
        };
        for (relation, others) in [
            (Relation::Father, record.father.iter().collect::<Vec<_>>()),
            (Relation::Mother, record.mother.iter().collect()),
            (Relation::Sibling, record.siblings.iter().collect()),
            (Relation::Partner, record.partners.iter().collect()),
            (Relation::Child, record.children.iter().collect()),
        ] {
            for other in others {
                link(relation, other);
            }
        }

        for named in mentions_of(record) {
            report.mentions += named.verses.len();
            mentions.push(named);
        }
    }

    entries.sort_by(|a, b| a.id.cmp(&b.id));
    mentions.sort_by(|a, b| (&a.id, &a.strong).cmp(&(&b.id, &b.strong)));
    (
        Prepared {
            entries,
            links: both_ways(links),
            mentions,
        },
        report,
    )
}

/// The verses each form of a record's name names it in, one list for each Strong's number.
fn mentions_of(record: &tipnr::Record) -> Vec<Named> {
    let mut by_number: BTreeMap<&str, Vec<Reference>> = BTreeMap::new();
    for form in &record.forms {
        let verses = by_number.entry(form.strong.as_str()).or_default();
        for verse in &form.verses {
            if !verses.contains(verse) {
                verses.push(verse.clone());
            }
        }
    }
    by_number
        .into_iter()
        .filter(|(_, verses)| !verses.is_empty())
        .map(|(strong, verses)| Named {
            id: record.id.clone(),
            strong: strong.to_owned(),
            verses,
        })
        .collect()
}

/// Every link both ways, so each person's card shows the family from their side. A child's link
/// to a parent is not turned round here: whether the parent is the father or the mother comes
/// from the child's own record.
fn both_ways(links: BTreeSet<Link>) -> Vec<Link> {
    let mut both = BTreeSet::new();
    for link in links {
        let back = match link.relation {
            Relation::Father | Relation::Mother => Some(Relation::Child),
            Relation::Sibling => Some(Relation::Sibling),
            Relation::Partner => Some(Relation::Partner),
            Relation::Child => None,
        };
        if let Some(back) = back {
            both.insert(Link {
                from: link.other.clone(),
                relation: back,
                other: link.from.clone(),
            });
        }
        both.insert(link);
    }
    both.into_iter().collect()
}

/// The names a record might be under in a dictionary: its own, then every spelling of its forms
/// (the King James Version's among them, which the old dictionaries follow).
fn candidate_names(record: &tipnr::Record) -> Vec<String> {
    let mut names = vec![record.name.clone()];
    for form in &record.forms {
        for name in &form.names {
            if !names.contains(name) {
                names.push(name.clone());
            }
        }
    }
    names
}

/// One paragraph of a dictionary entry, and the verses it cites.
struct Paragraph {
    verses: HashSet<Reference>,
    text: String,
}

/// One person's or place's part of a dictionary entry.
struct Section {
    paragraphs: Vec<Paragraph>,
    /// Only a verse of the person's own, not merely one in the same chapter, ties this part to
    /// them.
    exact: bool,
}

impl Section {
    fn verses(&self) -> impl Iterator<Item = &Reference> {
        self.paragraphs
            .iter()
            .flat_map(|paragraph| &paragraph.verses)
    }
}

/// The paragraphs of a piece of an entry, each with what it cites.
fn split_paragraphs(markup: &str) -> Vec<Paragraph> {
    markup
        .split("</p>")
        .map(|paragraph| Paragraph {
            verses: cited(paragraph),
            text: paragraphs(paragraph).join(" "),
        })
        .filter(|paragraph| !paragraph.text.is_empty())
        .collect()
}

/// Gives people and places their description from Easton.
///
/// Easton has one entry for each name, and an entry for a name shared by several people is in
/// numbered parts: "(1.) The elder of the two sons of Jacob… (2.) The husband of Mary…". A part
/// goes to the person or place whose verses it cites; when nothing it cites is theirs, nobody gets
/// it, which is better than the wrong Joseph. An entry in one part, for a name only one record
/// has, goes to that record. An entry with no numbered parts, for a name several records share,
/// is shared out a paragraph at a time ("One of the sons of Shashak… This is the name also of a
/// Levitical town…"), and a part's later paragraph that cites only another record's verses ends
/// the part and goes to that other record.
fn describe<'a>(records: &[&'a tipnr::Record], easton: &Dictionary) -> HashMap<&'a str, String> {
    let mut by_headword: BTreeMap<&str, Vec<&tipnr::Record>> = BTreeMap::new();
    for record in records {
        if let Some((key, _)) = candidate_names(record)
            .iter()
            .find_map(|name| easton.get(name))
        {
            by_headword.entry(key).or_default().push(record);
        }
    }
    let mut descriptions = HashMap::new();
    for (key, sharing) in by_headword {
        let Some(text) = easton.entries.get(key) else {
            continue;
        };
        let mut sections = sections(text);
        if sections.len() == 1 && sharing.len() == 1 {
            if let (Some(section), Some(record)) = (sections.first(), sharing.first()) {
                let texts: Vec<String> =
                    section.paragraphs.iter().map(|p| p.text.clone()).collect();
                let text = shorten(&texts);
                if says_something(&text) {
                    descriptions.insert(record.id.as_str(), text);
                }
            }
            continue;
        }
        if sections.len() == 1 {
            sections = split_paragraphs(text)
                .into_iter()
                .map(|paragraph| Section {
                    paragraphs: vec![paragraph],
                    exact: true,
                })
                .collect();
        }
        let verses: Vec<HashSet<&Reference>> = sharing
            .iter()
            .map(|record| record.forms.iter().flat_map(|form| &form.verses).collect())
            .collect();
        let mut scores = scores(&sections, &verses);
        scores.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)).then(a.2.cmp(&b.2)));
        let mut used_sections = HashSet::new();
        let mut used_records = HashSet::new();
        let mut offered = Vec::new();
        for (_, s, r) in scores {
            if used_sections.contains(&s) || used_records.contains(&r) {
                continue;
            }
            used_sections.insert(s);
            used_records.insert(r);
            let (Some(section), Some(record)) = (sections.get(s), sharing.get(r)) else {
                continue;
            };
            let mut kept = Vec::new();
            for (index, paragraph) in section.paragraphs.iter().enumerate() {
                let theirs = |at: &&Reference| verses[r].contains(at);
                let someone_else = (0..sharing.len())
                    .find(|&q| q != r && paragraph.verses.iter().any(|at| verses[q].contains(at)));
                if index > 0
                    && !paragraph.verses.is_empty()
                    && !paragraph.verses.iter().any(|at| theirs(&at))
                {
                    if let Some(q) = someone_else {
                        offered.push((q, paragraph.text.clone()));
                    }
                    break;
                }
                kept.push(paragraph.text.clone());
            }
            let text = shorten(&kept);
            if says_something(&text) {
                descriptions.insert(record.id.as_str(), text);
            }
        }
        for (q, text) in offered {
            let Some(record) = sharing.get(q) else {
                continue;
            };
            let text = shorten(&[text]);
            if says_something(&text) {
                descriptions.entry(record.id.as_str()).or_insert(text);
            }
        }
    }
    descriptions
}

/// How well each part of an entry fits each record that shares its name: ten for every verse it
/// cites that names the record, one for every verse it cites in a chapter that does. Only pairs
/// that fit at all are listed, as score, part and record.
fn scores(sections: &[Section], verses: &[HashSet<&Reference>]) -> Vec<(usize, usize, usize)> {
    let chapters: Vec<HashSet<(&str, u16)>> = verses
        .iter()
        .map(|all| {
            all.iter()
                .map(|at| (at.book.as_str(), at.chapter))
                .collect()
        })
        .collect();
    let mut found = Vec::new();
    for (s, section) in sections.iter().enumerate() {
        for (r, own) in verses.iter().enumerate() {
            let exact = section.verses().filter(|at| own.contains(at)).count();
            let near = section
                .verses()
                .filter(|at| chapters[r].contains(&(at.book.as_str(), at.chapter)))
                .count();
            let score = if section.exact {
                exact * 10
            } else {
                exact * 10 + near
            };
            if score > 0 {
                found.push((score, s, r));
            }
        }
    }
    found
}

/// Whether a description says more than where to look ("1 Chr. 6:44."): five words at least.
fn says_something(text: &str) -> bool {
    text.split_whitespace()
        .filter(|word| word.chars().filter(|c| c.is_alphabetic()).count() > 2)
        .count()
        >= 5
}

/// Splits a dictionary entry into its numbered parts, or one part when it has none. Text before
/// the first part (often what the name means) is left out.
fn sections(text: &str) -> Vec<Section> {
    let mut starts = Vec::new();
    let mut from = 0;
    for number in 1.. {
        let mark = format!("({number}.)");
        match text[from..].find(&mark) {
            Some(at) => {
                starts.push((from + at, mark.len()));
                from += at + mark.len();
            }
            None => break,
        }
    }
    if starts.len() < 2 {
        return vec![Section {
            paragraphs: split_paragraphs(text),
            exact: false,
        }];
    }
    let mut found = Vec::new();
    for (index, (start, length)) in starts.iter().enumerate() {
        let end = starts.get(index + 1).map_or(text.len(), |(next, _)| *next);
        found.push(Section {
            paragraphs: split_paragraphs(&text[start + length..end]),
            exact: false,
        });
    }
    found
}

/// The verses a dictionary entry cites: `<ref osisRef="Bible:Gen.30.23">`.
fn cited(text: &str) -> HashSet<Reference> {
    let mut verses = HashSet::new();
    let mut rest = text;
    while let Some(at) = rest.find("osisRef=\"") {
        rest = &rest[at + "osisRef=\"".len()..];
        let Some((reference, after)) = rest.split_once('"') else {
            break;
        };
        rest = after;
        if let Some(at) = openbible::osis_reference(reference.trim_start_matches("Bible:")) {
            verses.insert(at);
        }
    }
    verses
}

/// Where one paragraph ends and the next starts, while tags are taken out. Line breaks in the
/// markup itself are only spaces.
const PARAGRAPH: char = '\u{2029}';

/// The paragraphs of a dictionary entry as plain text: tags gone, the headword's title left out.
fn paragraphs(markup: &str) -> Vec<String> {
    let mut text = String::with_capacity(markup.len());
    let mut rest = markup;
    while let Some(open) = rest.find('<') {
        text.push_str(&rest[..open]);
        let Some(close) = rest[open..].find('>') else {
            rest = "";
            break;
        };
        let tag = &rest[open + 1..open + close];
        rest = &rest[open + close + 1..];
        if tag == "title" {
            rest = rest.split_once("</title>").map_or("", |(_, after)| after);
        } else if tag == "/p" || tag.starts_with("lb") {
            text.push(PARAGRAPH);
        }
    }
    text.push_str(rest);
    unescape(&text)
        .split(PARAGRAPH)
        .map(|paragraph| paragraph.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|paragraph| !paragraph.is_empty())
        .collect()
}

/// An entry's text as one plain line.
fn plain(markup: &str) -> String {
    paragraphs(markup).join(" ")
}

fn unescape(text: &str) -> String {
    text.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

/// Keeps the opening of a description: whole paragraphs while they fit, or the first paragraph
/// cut at the end of a sentence, with an ellipsis.
fn shorten(paragraphs: &[String]) -> String {
    let mut kept: Vec<&str> = Vec::new();
    let mut length = 0;
    for paragraph in paragraphs {
        let size = paragraph.chars().count();
        if !kept.is_empty() && length + size > DESCRIPTION_LIMIT {
            break;
        }
        if size <= DESCRIPTION_LIMIT {
            kept.push(paragraph);
            length += size;
            continue;
        }
        // The first paragraph is too long: cut it at the last sentence that ends in time.
        let mut cut = None;
        for (at, _) in paragraph.match_indices(". ") {
            if paragraph[..at].chars().count() > DESCRIPTION_LIMIT {
                break;
            }
            let next = paragraph[at + 2..].chars().next();
            if next.is_some_and(|c| c.is_uppercase() || c == '“') && at > 80 {
                cut = Some(at + 1);
            }
        }
        let shortened = if let Some(at) = cut {
            format!("{} …", &paragraph[..at])
        } else {
            let words: String = paragraph.chars().take(DESCRIPTION_LIMIT).collect();
            let words = words
                .rsplit_once(' ')
                .map_or(words.as_str(), |(head, _)| head);
            format!("{words} …")
        };
        return if kept.is_empty() {
            shortened
        } else {
            kept.join("\n\n")
        };
    }
    kept.join("\n\n")
}

/// Gives places their point from OpenBible.info.
///
/// TIPNR names each place as OpenBible.info knows it (`Bethel 1` written `Bethel_1`), and for a
/// place nobody has found it says what it is near: `Beth-millo= near Shechem (Shechem@…)`. A
/// place is found by that name, then by the TIPNR names OpenBible.info links to its places; one
/// that is only near another is shown at the other's point, saying so.
fn locate(records: &[&tipnr::Record], sites: &[openbible::Site]) -> HashMap<String, Point> {
    let by_name: HashMap<&str, &openbible::Site> = sites
        .iter()
        .map(|site| (site.name.as_str(), site))
        .collect();
    let mut by_link: HashMap<&str, &openbible::Site> = HashMap::new();
    for site in sites {
        for id in &site.tipnr {
            by_link.entry(id.as_str()).or_insert(site);
            by_link.entry(first_place(id)).or_insert(site);
        }
    }
    let mut by_base: HashMap<String, Vec<&openbible::Site>> = HashMap::new();
    for site in sites {
        by_base.entry(base_name(&site.name)).or_default().push(site);
    }
    let own = |site: &openbible::Site, name: &str| {
        site.point.map(|(longitude, latitude)| Point {
            longitude,
            latitude,
            near: None,
            site: site
                .identification
                .clone()
                .filter(|found| !found.eq_ignore_ascii_case(name)),
        })
    };

    let mut points = HashMap::new();
    let mut near_others = Vec::new();
    for record in records.iter().filter(|r| r.kind == Some(Kind::Place)) {
        let field = record.openbible.as_deref().unwrap_or_default();
        let (name, relation) = field.split_once('=').unwrap_or((field, ""));
        let name = name.trim().replace('_', " ");
        let found = by_name
            .get(name.as_str())
            .or_else(|| by_link.get(record.id.as_str()))
            .or_else(|| by_link.get(first_place(&record.id)))
            .copied()
            .or_else(|| by_verses(record, &by_base))
            .and_then(|site| own(site, &record.name));
        if let Some(point) = found {
            points.insert(record.id.clone(), point);
        } else if let Some(other) = near_what(relation) {
            near_others.push((record.id.clone(), other));
        }
    }
    let names: HashMap<&str, &str> = records
        .iter()
        .map(|record| (record.id.as_str(), record.name.as_str()))
        .collect();
    for (id, other) in near_others {
        let Some(point) = points.get(&other) else {
            continue;
        };
        let near = names.get(other.as_str()).map(|name| (*name).to_owned());
        points.insert(
            id,
            Point {
                longitude: point.longitude,
                latitude: point.latitude,
                near,
                site: None,
            },
        );
    }
    points
}

/// A name as places are told apart by it: `Mount Gilboa`, `Gilboa` and `Horonaim 2` are
/// `gilboa`, `gilboa` and `horonaim`.
fn base_name(name: &str) -> String {
    let name = name.trim().to_lowercase();
    let name = name.strip_prefix("mount ").unwrap_or(&name);
    let name = name.trim_end_matches(|c: char| c.is_ascii_digit()).trim();
    name.replace('_', " ")
}

/// The site, among those with the record's name, that is named in the most of the record's own
/// verses; or the only one with that name.
fn by_verses<'a>(
    record: &tipnr::Record,
    by_base: &HashMap<String, Vec<&'a openbible::Site>>,
) -> Option<&'a openbible::Site> {
    let verses: HashSet<&Reference> = record.forms.iter().flat_map(|form| &form.verses).collect();
    let mut candidates: Vec<&openbible::Site> = Vec::new();
    for name in candidate_names(record) {
        for site in by_base.get(&base_name(&name)).into_iter().flatten() {
            if !candidates.iter().any(|known| std::ptr::eq(*known, *site)) {
                candidates.push(site);
            }
        }
    }
    let shared =
        |site: &openbible::Site| site.verses.iter().filter(|at| verses.contains(at)).count();
    let best = candidates
        .iter()
        .map(|site| (shared(site), *site))
        .max_by_key(|(count, _)| *count)?;
    if best.0 > 0 || candidates.len() == 1 {
        Some(best.1)
    } else {
        None
    }
}

/// `Beth-horon@Jos.10.10-2Ch` without what follows the first place: `Beth-horon@Jos.10.10`.
fn first_place(id: &str) -> &str {
    let Some((name, place)) = id.split_once('@') else {
        return id;
    };
    match place.find('-') {
        Some(dash) => &id[..name.len() + 1 + dash],
        None => id,
    }
}

/// The unique name in ` near Shechem (Shechem@Gen.12.6-Act=H7927G)` or ` in Jerusalem (…)`.
fn near_what(relation: &str) -> Option<String> {
    let relation = relation.trim();
    if !(relation.starts_with("near ") || relation.starts_with("in ")) {
        return None;
    }
    let (_, inside) = relation.split_once('(')?;
    let inside = inside.split_once(')').map_or(inside, |(inside, _)| inside);
    let id = inside.split_once('=').map_or(inside, |(id, _)| id).trim();
    id.contains('@').then(|| id.to_owned())
}

// ---------------------------------------------------------------------------------------------
// The prepared files.

const PEOPLE: &str = "people.tsv";
const PLACES: &str = "places.tsv";
const MENTIONS: &str = "mentions.tsv";

const PEOPLE_HEAD: &str =
    "id\tname\tsummary\tfather\tmother\tsiblings\tpartners\tchildren\tmeaning\tdescription";
const PLACES_HEAD: &str =
    "id\tname\tsummary\tlongitude\tlatitude\tnear\tsite\tmeaning\tdescription";
const MENTIONS_HEAD: &str = "id\tstrong\tverses";

/// Writes the prepared data into `folder` as three tab-separated files.
pub fn write_prepared(prepared: &Prepared, folder: &Path) -> Result<(), Error> {
    std::fs::create_dir_all(folder).map_err(|source| Error::Read {
        path: folder.to_owned(),
        source,
    })?;
    let mut family: HashMap<&str, BTreeMap<Relation, Vec<&str>>> = HashMap::new();
    for link in &prepared.links {
        family
            .entry(link.from.as_str())
            .or_default()
            .entry(link.relation)
            .or_default()
            .push(link.other.as_str());
    }
    let mut people = vec![PEOPLE_HEAD.to_owned()];
    let mut places = vec![PLACES_HEAD.to_owned()];
    for entry in &prepared.entries {
        let optional = |text: &Option<String>| escape(text.as_deref().unwrap_or_default());
        match entry.kind {
            Kind::Person => {
                let relatives = family.get(entry.id.as_str());
                let list = |relation: Relation| {
                    relatives
                        .and_then(|all| all.get(&relation))
                        .map(|ids| ids.join(" "))
                        .unwrap_or_default()
                };
                people.push(
                    [
                        escape(&entry.id),
                        escape(&entry.name),
                        optional(&entry.summary),
                        list(Relation::Father),
                        list(Relation::Mother),
                        list(Relation::Sibling),
                        list(Relation::Partner),
                        list(Relation::Child),
                        optional(&entry.meaning),
                        optional(&entry.description),
                    ]
                    .join("\t"),
                );
            }
            Kind::Place => {
                let point = entry.point.as_ref();
                places.push(
                    [
                        escape(&entry.id),
                        escape(&entry.name),
                        optional(&entry.summary),
                        point.map_or_else(String::new, |p| format!("{:.6}", p.longitude)),
                        point.map_or_else(String::new, |p| format!("{:.6}", p.latitude)),
                        point.map_or_else(String::new, |p| optional(&p.near)),
                        point.map_or_else(String::new, |p| optional(&p.site)),
                        optional(&entry.meaning),
                        optional(&entry.description),
                    ]
                    .join("\t"),
                );
            }
        }
    }
    let mut mentions = vec![MENTIONS_HEAD.to_owned()];
    for named in &prepared.mentions {
        let verses: Vec<String> = named
            .verses
            .iter()
            .map(|at| format!("{}.{}.{}", at.book, at.chapter, at.verse))
            .collect();
        mentions.push(format!(
            "{}\t{}\t{}",
            named.id,
            named.strong,
            verses.join(" ")
        ));
    }
    for (name, lines) in [(PEOPLE, people), (PLACES, places), (MENTIONS, mentions)] {
        let path = folder.join(name);
        std::fs::write(&path, lines.join("\n") + "\n")
            .map_err(|source| Error::Read { path, source })?;
    }
    Ok(())
}

/// Reads the prepared data back from `folder`.
pub fn read_prepared(folder: &Path) -> Result<Prepared, Error> {
    let read = |name: &str| {
        let path = folder.join(name);
        std::fs::read_to_string(&path).map_err(|source| Error::Read { path, source })
    };
    let mut prepared = Prepared::default();
    let damaged = |file: &str, line: usize| Error::Damaged(format!("{file} line {}", line + 1));

    for (number, line) in rows(&read(PEOPLE)?, PEOPLE_HEAD) {
        let fields: Vec<&str> = line.split('\t').collect();
        let [
            id,
            name,
            summary,
            father,
            mother,
            siblings,
            partners,
            children,
            meaning,
            description,
        ] = fields[..]
        else {
            return Err(damaged(PEOPLE, number));
        };
        for (relation, others) in [
            (Relation::Father, father),
            (Relation::Mother, mother),
            (Relation::Sibling, siblings),
            (Relation::Partner, partners),
            (Relation::Child, children),
        ] {
            for other in others.split(' ').filter(|other| !other.is_empty()) {
                prepared.links.push(Link {
                    from: id.to_owned(),
                    relation,
                    other: other.to_owned(),
                });
            }
        }
        prepared.entries.push(Entry {
            id: id.to_owned(),
            kind: Kind::Person,
            name: unescape_field(name),
            summary: optional(summary),
            meaning: optional(meaning),
            description: optional(description),
            point: None,
        });
    }
    for (number, line) in rows(&read(PLACES)?, PLACES_HEAD) {
        let fields: Vec<&str> = line.split('\t').collect();
        let [
            id,
            name,
            summary,
            longitude,
            latitude,
            near,
            site,
            meaning,
            description,
        ] = fields[..]
        else {
            return Err(damaged(PLACES, number));
        };
        let point = match (longitude.parse::<f64>(), latitude.parse::<f64>()) {
            (Ok(longitude), Ok(latitude)) => Some(Point {
                longitude,
                latitude,
                near: optional(near),
                site: optional(site),
            }),
            _ => None,
        };
        prepared.entries.push(Entry {
            id: id.to_owned(),
            kind: Kind::Place,
            name: unescape_field(name),
            summary: optional(summary),
            meaning: optional(meaning),
            description: optional(description),
            point,
        });
    }
    for (number, line) in rows(&read(MENTIONS)?, MENTIONS_HEAD) {
        let [id, strong, verses] = line.split('\t').collect::<Vec<_>>()[..] else {
            return Err(damaged(MENTIONS, number));
        };
        let verses = verses
            .split(' ')
            .map(|verse| tipnr::reference_of(verse).ok_or_else(|| damaged(MENTIONS, number)))
            .collect::<Result<_, _>>()?;
        prepared.mentions.push(Named {
            id: id.to_owned(),
            strong: strong.to_owned(),
            verses,
        });
    }
    prepared.entries.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(prepared)
}

/// The data lines of a file, with their line numbers, after checking its head.
fn rows<'a>(text: &'a str, head: &str) -> Vec<(usize, &'a str)> {
    text.lines()
        .enumerate()
        .filter(|(number, line)| !(line.is_empty() || *number == 0 && *line == head))
        .collect()
}

/// A field's text with tabs, line breaks and backslashes written as `\t`, `\n` and `\\`, so each
/// record stays on one line.
fn escape(text: &str) -> String {
    text.replace('\\', "\\\\")
        .replace('\t', "\\t")
        .replace('\n', "\\n")
}

fn unescape_field(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut chars = text.chars();
    while let Some(c) = chars.next() {
        if c == '\\' {
            match chars.next() {
                Some('n') => out.push('\n'),
                Some('t') => out.push('\t'),
                Some(other) => out.push(other),
                None => out.push('\\'),
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn optional(field: &str) -> Option<String> {
    (!field.is_empty()).then(|| unescape_field(field))
}

/// What building the module wrote.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Built {
    /// People and places.
    pub entries: usize,
    /// Verses named.
    pub mentions: usize,
    /// Mentions given the word the Bible spelled from names them by.
    pub spelled: usize,
}

/// Builds the study module at `output` from the prepared files in `folder`. With `spelling`,
/// the King James Version, every mention also gets the word that names them there, by which
/// the names are found in translations without Strong's numbers.
pub fn build_module(
    folder: &Path,
    output: &Path,
    info: &StudyInfo,
    spelling: Option<&Module>,
) -> Result<Built, Error> {
    let prepared = read_prepared(folder)?;
    if let Some(parent) = output
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
    {
        std::fs::create_dir_all(parent).map_err(|source| Error::Read {
            path: parent.to_owned(),
            source,
        })?;
    }
    let mut writer = StudyWriter::create(output, info)?;
    for entry in &prepared.entries {
        writer.add_entry(entry)?;
    }
    for link in &prepared.links {
        writer.add_relation(&link.from, link.relation, &link.other)?;
    }
    let mut mentions = 0;
    for named in &prepared.mentions {
        for verse in &named.verses {
            writer.add_mention(&named.id, &named.strong, verse)?;
        }
        mentions += named.verses.len();
    }
    let spelled = match spelling {
        Some(bible) => writer.spell_from(bible)?,
        None => 0,
    };
    writer.finish()?;
    Ok(Built {
        entries: prepared.entries.len(),
        mentions,
        spelled,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(id: &str, kind: Kind, verses: &[(&str, u16, u16)]) -> tipnr::Record {
        let (name, _) = id.split_once('@').unwrap();
        tipnr::Record {
            id: id.into(),
            kind: Some(kind),
            name: name.into(),
            forms: vec![tipnr::Form {
                strong: "H3130".into(),
                names: vec![name.into()],
                verses: verses
                    .iter()
                    .map(|(book, chapter, verse)| Reference {
                        book: (*book).into(),
                        chapter: *chapter,
                        verse: *verse,
                    })
                    .collect(),
            }],
            ..tipnr::Record::default()
        }
    }

    fn dictionary(entries: &[(&str, &str)]) -> Dictionary {
        Dictionary::new(
            entries
                .iter()
                .map(|(key, text)| zld::Entry {
                    key: (*key).into(),
                    text: (*text).into(),
                })
                .collect(),
        )
    }

    #[test]
    fn each_part_of_a_shared_entry_goes_to_the_person_it_cites() {
        let jacobs_son = record("Joseph@Gen.30.24-Rev", Kind::Person, &[("GEN", 30, 24)]);
        let husband = record("Joseph@Mat.1.16-Jhn", Kind::Person, &[("MAT", 1, 16)]);
        let unknown = record("Joseph@Ezr.10.42", Kind::Person, &[("EZR", 10, 42)]);
        let easton = dictionary(&[(
            "JOSEPH",
            concat!(
                "<entryFree n=\"Joseph\"><title>Joseph</title><p>Remover or increaser. (1.) ",
                "The elder of the two sons of Jacob by Rachel (<ref osisRef=\"Bible:Gen.30.23\">",
                "Gen. 30:23</ref>, <ref osisRef=\"Bible:Gen.30.24\">24</ref>).</p>",
                "<p>(2.) The husband of Mary, a carpenter of Nazareth (<ref osisRef=\"Bible:Matt.1.16\">Matt. 1:16</ref>).",
                "</p><p>(3.) One of the sons of Asaph (<ref osisRef=\"Bible:1Chr.25.2\">",
                "1 Chr. 25:2</ref>).</p></entryFree>",
            ),
        )]);
        let records = [&jacobs_son, &husband, &unknown];
        let found = describe(&records, &easton);
        assert_eq!(
            found.get("Joseph@Gen.30.24-Rev").map(String::as_str),
            Some("The elder of the two sons of Jacob by Rachel (Gen. 30:23, 24).")
        );
        assert_eq!(
            found.get("Joseph@Mat.1.16-Jhn").map(String::as_str),
            Some("The husband of Mary, a carpenter of Nazareth (Matt. 1:16).")
        );
        assert_eq!(found.get("Joseph@Ezr.10.42"), None, "no part is about him");
    }

    #[test]
    fn an_entry_in_paragraphs_about_a_man_and_a_town_is_shared_between_them() {
        let man = record("Abdon@1Ch.8.23", Kind::Person, &[("1CH", 8, 23)]);
        let town = record("Abdon@Jos.19.28-1Ch", Kind::Place, &[("JOS", 21, 30)]);
        let easton = dictionary(&[(
            "ABDON",
            concat!(
                "<p>One of the “sons” of Shashak, a chief of the tribe of Benjamin ",
                "(<ref osisRef=\"Bible:1Chr.8.23\">1 Chr. 8:23</ref>).</p>",
                "<p>This is the name also of a Levitical town of the Gershonites ",
                "(<ref osisRef=\"Bible:Josh.21.30\">Josh. 21:30</ref>).</p>",
                "<p>1 Chr. 6:74.</p>",
            ),
        )]);
        let found = describe(&[&man, &town], &easton);
        // The same when the man and the town share a numbered part.
        let judge = record("Abdon@Jdg.12.13-", Kind::Person, &[("JDG", 12, 13)]);
        let numbered = dictionary(&[(
            "ABDON",
            concat!(
                "<p>(1.) The son of Hillel, the tenth judge of Israel ",
                "(<ref osisRef=\"Bible:Judg.12.13\">Judg. 12:13</ref>).</p>",
                "<p>(2.) One of the “sons” of Shashak, a chief of the tribe of Benjamin ",
                "(<ref osisRef=\"Bible:1Chr.8.23\">1 Chr. 8:23</ref>).</p>",
                "<p>This is the name also of a Levitical town of the Gershonites ",
                "(<ref osisRef=\"Bible:Josh.21.30\">Josh. 21:30</ref>).</p>",
            ),
        )]);
        let shared = describe(&[&judge, &man, &town], &numbered);
        assert!(shared["Abdon@1Ch.8.23"].ends_with("(1 Chr. 8:23)."));
        assert!(shared["Abdon@Jos.19.28-1Ch"].starts_with("This is the name also"));
        assert!(shared["Abdon@Jdg.12.13-"].starts_with("The son of Hillel"));
        assert!(found["Abdon@1Ch.8.23"].starts_with("One of the “sons” of Shashak"));
        assert!(found["Abdon@Jos.19.28-1Ch"].starts_with("This is the name also"));
        assert!(!says_something("1 Chr. 6:74."));
    }

    #[test]
    fn a_long_description_is_cut_at_a_sentence() {
        let long = format!(
            "<p>{} Gen. 30:23 is cited. {}</p><p>Second.</p>",
            "A sentence that goes on. ".repeat(20),
            "More words follow here. ".repeat(20)
        );
        let text = shorten(&paragraphs(&long));
        assert!(text.ends_with(". …"), "{text}");
        assert!(text.chars().count() <= DESCRIPTION_LIMIT + 2);
        assert!(!text.contains("Gen. …"));
        assert_eq!(
            shorten(&paragraphs("<p>One.</p><p>Two &amp; three.</p>")),
            "One.\n\nTwo & three."
        );
    }

    #[test]
    fn places_are_found_by_name_by_link_or_by_what_they_are_near() {
        let mut shechem = record("Shechem@Gen.12.6-Act", Kind::Place, &[]);
        shechem.openbible = Some("Shechem".into());
        let mut abdon = record("Abdon@Jos.19.28-1Ch", Kind::Place, &[]);
        abdon.openbible = Some("Ebron".into());
        let mut millo = record("Beth-millo@Jdg.9.6-2Ki", Kind::Place, &[]);
        millo.openbible = Some("Beth-millo= near Shechem (Shechem@Gen.12.6-Act=H7927G)".into());
        let mut lost = record("Lost@Gen.1.1", Kind::Place, &[]);
        lost.openbible = Some("Lost".into());
        let sites = [
            openbible::Site {
                name: "Shechem".into(),
                tipnr: vec![],
                point: Some((35.28, 32.21)),
                identification: Some("Tell Balata".into()),
                verses: vec![],
            },
            openbible::Site {
                name: "Abdon".into(),
                tipnr: vec!["Abdon@Jos.19.28".into()],
                point: Some((35.16, 33.05)),
                identification: Some("Abdon".into()),
                verses: vec![],
            },
        ];
        let mut horonaim = record("Horonaim@2Sa.13.34-Jer", Kind::Place, &[("JER", 48, 3)]);
        horonaim.openbible = Some("Horonaim".into());
        let site = |name: &str, longitude: f64, verse: (&str, u16, u16)| openbible::Site {
            name: name.into(),
            tipnr: vec![],
            point: Some((longitude, 31.0)),
            identification: None,
            verses: vec![Reference {
                book: verse.0.into(),
                chapter: verse.1,
                verse: verse.2,
            }],
        };
        let sites = [
            sites[0].clone(),
            sites[1].clone(),
            site("Horonaim 1", 35.0, ("2SA", 13, 34)),
            site("Horonaim 2", 35.7, ("JER", 48, 3)),
        ];
        let records = [&shechem, &abdon, &millo, &lost, &horonaim];
        let points = locate(&records, &sites);
        assert!(
            (points["Horonaim@2Sa.13.34-Jer"].longitude - 35.7).abs() < 1e-9,
            "the one named in its verses"
        );
        let shechem = &points["Shechem@Gen.12.6-Act"];
        assert_eq!(shechem.site.as_deref(), Some("Tell Balata"));
        assert!((points["Abdon@Jos.19.28-1Ch"].longitude - 35.16).abs() < 1e-9);
        assert_eq!(
            points["Abdon@Jos.19.28-1Ch"].site, None,
            "it is its own name"
        );
        let millo = &points["Beth-millo@Jdg.9.6-2Ki"];
        assert_eq!(millo.near.as_deref(), Some("Shechem"));
        assert!((millo.latitude - 32.21).abs() < 1e-9);
        assert!(!points.contains_key("Lost@Gen.1.1"));
    }

    #[test]
    fn the_prepared_files_read_back_and_build_a_module() {
        let mut son = record("Joseph@Gen.30.24-Rev", Kind::Person, &[("GEN", 30, 24)]);
        son.mother = Some("Rachel@Gen.29.6-Mat".into());
        son.summary = Some("Jacob's son\twith a tab".into());
        let rachel = record("Rachel@Gen.29.6-Mat", Kind::Person, &[("GEN", 29, 6)]);
        let mut bethel = record("Bethel@Gen.12.8-Hos", Kind::Place, &[("GEN", 12, 8)]);
        bethel.openbible = Some("Bethel".into());
        let read = tipnr::Read {
            records: vec![son, rachel, bethel],
            skipped_references: 0,
        };
        let sites = [openbible::Site {
            name: "Bethel".into(),
            tipnr: vec![],
            point: Some((35.22, 31.93)),
            identification: Some("Beitin".into()),
            verses: vec![],
        }];
        let hitchcock = dictionary(&[("JOSEPH", "<def>increase; addition</def>")]);
        let easton = dictionary(&[(
            "BETH-EL",
            "<p>House of God.\nA place in Central Palestine.</p>",
        )]);
        let (prepared, report) = join(&read, &sites, &easton, &hitchcock);
        assert_eq!((report.people, report.places, report.points), (2, 1, 1));
        assert_eq!(report.meanings, 1);
        assert_eq!(report.descriptions, 1);
        // The mother link comes with the child link the other way.
        assert_eq!(prepared.links.len(), 2);

        let dir = tempfile::TempDir::new().unwrap();
        write_prepared(&prepared, dir.path()).unwrap();
        let back = read_prepared(dir.path()).unwrap();
        assert_eq!(back.entries, prepared.entries);
        assert_eq!(back.mentions, prepared.mentions);
        let mut links = back.links.clone();
        links.sort();
        assert_eq!(links, prepared.links);

        let module = dir.path().join("study.sqlite");
        let info = StudyInfo {
            id: "people-places".into(),
            name: "People and places".into(),
            license: "CC BY 4.0".into(),
            source: None,
        };
        let built = build_module(dir.path(), &module, &info, None).unwrap();
        assert_eq!(built.entries, 3);
        let study = bible_core::study::Study::open(&module).unwrap();
        let card = study.card("Rachel@Gen.29.6-Mat").unwrap();
        assert_eq!(card.relatives[0].name, "Joseph");
        assert_eq!(
            study
                .card("Bethel@Gen.12.8-Hos")
                .unwrap()
                .entry
                .description
                .as_deref(),
            Some("House of God. A place in Central Palestine.")
        );
    }

    #[test]
    fn a_first_place_drops_the_last_book() {
        assert_eq!(first_place("Abdon@Jos.19.28-1Ch"), "Abdon@Jos.19.28");
        assert_eq!(first_place("Abana@2Ki.5.12"), "Abana@2Ki.5.12");
        assert_eq!(
            near_what(" in Jerusalem (Jerusalem@Gen.14.18-Rev=H3389)").as_deref(),
            Some("Jerusalem@Gen.14.18-Rev")
        );
        assert_eq!(near_what(" same as Bethul (Bethul@Jos.19.4=H1329)"), None);
    }
}

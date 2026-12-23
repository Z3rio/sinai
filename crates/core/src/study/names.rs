//! The people and places in a translation without Strong's numbers.
//!
//! In the King James Version a name is found by its Strong's number and verse. A translation
//! without the numbers, such as Svenska 1917 or most Bibles a reader adds, has to be read the
//! other way round: the study module says, verse by verse, who the KJV names and by which word
//! (`Moses`), and the same verse of the other translation has a word that names them too
//! (`Mose`). Which word that is, is learned from the whole text at once:
//!
//! 1. **Words that can be names.** A word written with a capital and seldom without one: in
//!    Swedish only names are capitalised, and a word at the start of a sentence ("Tala", "Och")
//!    is also found in small letters elsewhere. A word with a capital within a sentence is a
//!    name however common it is otherwise ("Abram and Lot", though "the lot fell"). Capitalised words joined by a hyphen are one
//!    (`Beer-Seba`), and a name that goes on in small letters after a hyphen is looked at whole
//!    as well as in its parts (`Beth-shemesh`, but `Kristus-brev`). Some languages write peoples, and what belongs to a place, in small
//!    letters: a word in small letters that begins as such a word does may be one too
//!    (`araméerna` after `Aram`), but it names only whom that word names, or, if it is long, a
//!    name it is spelled like and begins as (`daniterna`, the Danites).
//! 2. **Which KJV word each is.** For every KJV name word and every word of the translation,
//!    in how many verses they stand together. A word is taken as a form of a KJV name when it
//!    is spelled alike (`Mose` and `Moses`, `Davids` and `David`, `Jesaja` and `Isaiah`, after
//!    letters that are written differently from language to language are made the same) and is
//!    seldom found where no one of that name is; or, spelled unlike, when it stands with the
//!    KJV name in at least three verses and nearly always does (`Kristus` for `Christ`). A
//!    word that one name is spelled like is not given to another that merely stands beside it
//!    (`Nebats` is Nebat's, not Jeroboam's).
//! 3. **Each verse.** A word of a verse names whom the KJV word it is a form of names in the
//!    same verse, exactly as tapping that word in the KJV would. The same verse may have another
//!    number there ([`Counting`]). Where the verse has none, the neighbouring verses are tried,
//!    one and two either side, since a translation may move a name or count in a way Sinai does
//!    not know.
//!
//! It favours finding too few over finding wrongly: a word is only ever linked to someone the
//! KJV names in that verse or the next two. On Svenska 1917 it finds about 97 % of the names
//! the KJV can tap, in a quarter of a second.

use std::collections::{HashMap, HashSet};
use std::ops::Range;

use rusqlite::params;
use serde::{Deserialize, Serialize};

use super::{Kind, Reference, Study, capitalised};
use crate::module::Module;
use crate::numbering::Counting;
use crate::search::{searchable, words};
use crate::{Error, Result};

/// How alike a word must be spelled to a KJV name, from 0 to 1, to be a form of it.
const ALIKE: f64 = 0.6;
/// A word spelled at least this alike needs less evidence.
const CLOSE: f64 = 0.85;
/// Of the verses a word spelled alike stands in, the share that must name someone the KJV name
/// names somewhere: for words spelled closely, and for the rest.
const CLOSE_SHARE: f64 = 0.1;
const ALIKE_SHARE: f64 = 0.3;
/// A word spelled unlike a KJV name is a form of it when they stand together in at least this
/// many verses, the word nearly always with the name, and the name not too seldom with the word.
const UNLIKE_TOGETHER: u32 = 3;
const UNLIKE_SHARE: f64 = 0.6;
const UNLIKE_REACH: f64 = 0.04;
/// Of two KJV names a word spelled unlike both stands with, the weaker keeps it only if it is
/// at least this good.
const UNLIKE_RIVAL: f64 = 0.5;
/// The verses tried, in order, for a name not found in its own verse.
const NEAR: [i32; 4] = [1, -1, 2, -2];

/// A word of a verse that names a person or place.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct NamedWord {
    /// The verse, as the translation numbers it.
    pub verse: u16,
    /// The word, as it stands in the verse: `Davids`, `Beer-Seba`. Every time it is in that
    /// verse it names the same.
    pub word: String,
    /// The person or place.
    pub id: String,
    /// Their name in English.
    pub name: String,
    /// Person or place.
    pub kind: Kind,
}

/// The names found in one translation, chapter by chapter.
#[derive(Debug, Default)]
pub struct TextNames {
    books: Vec<String>,
    chapters: HashMap<(u16, u16), Vec<NamedWord>>,
    named: usize,
    missed: Vec<(Reference, String)>,
}

impl TextNames {
    /// Finds the people and places the KJV names in `bible`, a translation that counts its verses
    /// as `counting` says, with or without some more counted differently.
    pub fn find(study: &Study, bible: &Module, counting: &Counting) -> Result<Self> {
        let mut spelled = Spelled::read(study, counting)?;
        let text = Text::read(bible, &mut spelled.books)?;
        Ok(link(&spelled, &text))
    }

    /// The words of a chapter that name someone, verse by verse and in the order they stand;
    /// a word naming two people (rarely) once for each, the one named most often first.
    pub fn chapter(&self, book: &str, chapter: u16) -> &[NamedWord] {
        self.books
            .iter()
            .position(|known| known == book)
            .and_then(|at| u16::try_from(at).ok())
            .and_then(|at| self.chapters.get(&(at, chapter)))
            .map_or(&[], Vec::as_slice)
    }

    /// Every word found, chapter by chapter.
    pub fn each(&self) -> impl Iterator<Item = (&str, u16, &NamedWord)> {
        self.chapters.iter().flat_map(|((book, chapter), words)| {
            let book = self.books[usize::from(*book)].as_str();
            words.iter().map(move |word| (book, *chapter, word))
        })
    }

    /// How many times the KJV names someone with a word it can tap (each person once a verse),
    /// and how many of those were found in this translation.
    pub fn found(&self) -> (usize, usize) {
        (self.named, self.named - self.missed.len())
    }

    /// The KJV's names not found: the verse and the person or place.
    pub fn missed(&self) -> &[(Reference, String)] {
        &self.missed
    }
}

/// Where the words of a verse's text are, as names are looked for in it: runs of letters and
/// digits, as search reads them, except that capitalised words joined by a hyphen are one
/// (`Beer-Seba`, `Bet-Lehem`). The interface cuts the text the same way (`nameWords` in
/// `apps/desktop/src/people.ts`): change both together. A capitalised word, a hyphen and a word
/// in small letters (`Beth-shemesh`) stay two here; the finder also tries them as one, and the
/// interface joins them where it found that one names someone.
pub fn name_words(text: &str) -> Vec<Range<usize>> {
    let starts_upper = |range: &Range<usize>| {
        text[range.clone()]
            .chars()
            .next()
            .is_some_and(char::is_uppercase)
    };
    let mut found: Vec<Range<usize>> = Vec::new();
    for range in words(text) {
        if let Some(last) = found.last_mut()
            && &text[last.end..range.start] == "-"
            && starts_upper(last)
            && starts_upper(&range)
        {
            last.end = range.end;
        } else {
            found.push(range);
        }
    }
    found
}

/// A verse: the book (by its place in a list of books), chapter and verse.
type Key = (u16, u16, u16);

/// A person or place, as a found word gives them.
struct Head {
    key: String,
    name: String,
    kind: Kind,
    /// How often they are named, to put the best known first.
    mentions: u32,
}

/// What the study module says the KJV names, by which word, verse by verse as the translation
/// counts them.
struct Spelled {
    /// The books, numbered in the order first seen; the translation's are numbered alike.
    books: Interner,
    heads: Vec<Head>,
    /// The KJV's name words (`Moses`, `Beth-el`).
    names: Vec<String>,
    /// For each verse, each KJV name word in it and whom it names there.
    verses: HashMap<Key, Vec<Named>>,
}

/// A name in a verse of the KJV.
struct Named {
    /// The word, in [`Spelled::names`].
    name: u32,
    /// Whom it names there, in [`Spelled::heads`].
    heads: Vec<u32>,
    /// The KJV prints it, as a word that can be tapped. Otherwise the name stands where the KJV
    /// has no word for it (a psalm's title), and the entry's own name stands in for the word.
    printed: bool,
}

impl Spelled {
    fn read(study: &Study, counting: &Counting) -> Result<Self> {
        let mut heads = Vec::new();
        let mut rows: HashMap<i64, u32> = HashMap::new();
        let mut statement = study.conn.prepare(
            "SELECT entries.id, entries.key, entries.name, entries.kind,
               (SELECT COUNT(*) FROM mentions WHERE mentions.entry = entries.id)
             FROM entries",
        )?;
        let mut found = statement.query([])?;
        while let Some(row) = found.next()? {
            let kind: String = row.get(3)?;
            rows.insert(row.get(0)?, index(heads.len()));
            heads.push(Head {
                key: row.get(1)?,
                name: row.get(2)?,
                kind: Kind::parse(&kind).ok_or(Error::Incomplete("an entry of an unknown kind"))?,
                mentions: row.get(4)?,
            });
        }

        let mut books = Interner::default();
        let mut words = Interner::default();
        let mut verses: HashMap<Key, Vec<Named>> = HashMap::new();
        let mut statement = study.conn.prepare(
            "SELECT mentions.book, mentions.chapter, mentions.verse,
               COALESCE(mentions.word, entries.name), mentions.entry, mentions.word IS NOT NULL
             FROM mentions JOIN entries ON entries.id = mentions.entry
             ORDER BY 1, 2, 3, 4, 5",
        )?;
        let mut found = statement.query(params![])?;
        while let Some(row) = found.next()? {
            let book: String = row.get(0)?;
            let at = (row.get(1)?, row.get(2)?);
            let (chapter, verse) = counting.own(&book, at).unwrap_or(at);
            let key = (
                u16::try_from(books.id(&book)).unwrap_or(u16::MAX),
                chapter,
                verse,
            );
            let word: String = row.get(3)?;
            let name = words.id(&word);
            let Some(&head) = rows.get(&row.get::<_, i64>(4)?) else {
                continue;
            };
            let printed: bool = row.get(5)?;
            let here = verses.entry(key).or_default();
            match here.iter_mut().find(|known| known.name == name) {
                Some(known) => {
                    if !known.heads.contains(&head) {
                        known.heads.push(head);
                    }
                    known.printed |= printed;
                }
                None => here.push(Named {
                    name,
                    heads: vec![head],
                    printed,
                }),
            }
        }
        Ok(Self {
            books,
            heads,
            names: words.words,
            verses,
        })
    }
}

/// A translation's text, as names are looked for in it.
struct Text {
    /// Its words that can be names.
    words: Vec<String>,
    /// Each verse's words that can be names, in the order they first stand, each once.
    verses: HashMap<Key, Vec<u32>>,
    /// The words in small letters among them, each with the capitalised words that begin alike.
    stems: HashMap<u32, Vec<u32>>,
}

impl Text {
    /// Reads the text, with its books numbered as `books` numbers them (adding any it lacks).
    fn read(bible: &Module, books: &mut Interner) -> Result<Self> {
        let mut capitals = Interner::default();
        let mut written: Vec<u32> = Vec::new();
        let mut small = Interner::default();
        let mut small_written: Vec<u32> = Vec::new();
        // Each verse's capitalised words, and its words in small letters.
        let mut verses: HashMap<Key, (Vec<u32>, Vec<u32>)> = HashMap::new();
        let mut amid: HashSet<u32> = HashSet::new();
        let tally =
            |words: &mut Interner, written: &mut Vec<u32>, found: &mut Vec<u32>, word: &str| {
                let id = words.id(word);
                if written.len() <= id as usize {
                    written.resize(id as usize + 1, 0);
                }
                written[id as usize] += 1;
                if !found.contains(&id) {
                    found.push(id);
                }
            };
        bible.each_verse(|book, chapter, verse, nodes| {
            let key = (
                u16::try_from(books.id(book)).unwrap_or(u16::MAX),
                chapter,
                verse,
            );
            let (text, _) = searchable(&nodes);
            let (mut found, mut lower) = (Vec::new(), Vec::new());
            let cut = name_words(&text);
            for (at, range) in cut.iter().enumerate() {
                let word = &text[range.clone()];
                if capitalised(word) {
                    tally(&mut capitals, &mut written, &mut found, word);
                    // Within a sentence only a name has a capital ("Abram and Lot").
                    if text[..range.start]
                        .trim_end()
                        .ends_with(|letter: char| letter.is_alphanumeric() || ",;".contains(letter))
                    {
                        amid.insert(capitals.id(word));
                    }
                    // A name may go on in small letters after a hyphen (`Beth-shemesh`): the
                    // two together may be a name too, as well as each alone (`Kristus-brev`).
                    if let Some(next) = cut.get(at + 1)
                        && &text[range.end..next.start] == "-"
                        && !text[next.clone()].starts_with(char::is_uppercase)
                    {
                        let joined = &text[range.start..next.end];
                        tally(&mut capitals, &mut written, &mut found, joined);
                    }
                } else if !word.chars().next().is_some_and(char::is_uppercase) {
                    tally(&mut small, &mut small_written, &mut lower, word);
                }
            }
            verses.insert(key, (found, lower));
        })?;
        // A word written in small letters as often as with a capital, and with a capital only
        // where a sentence starts, is a common word, not a name (`lot`, but `Abram and Lot`).
        let small_count = |word: &str| {
            small
                .ids
                .get(word)
                .map_or(0, |&id| small_written[id as usize])
        };
        let common: HashSet<u32> = capitals
            .words
            .iter()
            .enumerate()
            .filter(|(id, word)| {
                !amid.contains(&index(*id)) && small_count(&word.to_lowercase()) >= written[*id]
            })
            .map(|(id, _)| index(id))
            .collect();
        // Some languages write peoples, and what belongs to a place, in small letters
        // (`araméerna` after `Aram`, `moabitiska` after `Moab`): a word in small letters that
        // begins as a name does may be one too, if the evidence says so.
        let mut begun: HashMap<String, Vec<u32>> = HashMap::new();
        for (id, word) in capitals.words.iter().enumerate() {
            if let Some(stem) = stem(word)
                && !common.contains(&index(id))
            {
                begun.entry(stem).or_default().push(index(id));
            }
        }
        let mut derived: HashMap<u32, u32> = HashMap::new();
        let mut stems: HashMap<u32, Vec<u32>> = HashMap::new();
        for (id, word) in small.words.iter().enumerate() {
            if word.chars().count() > STEM
                && let Some(alike) = stem(word).and_then(|stem| begun.get(&stem))
            {
                let as_name = capitals.id(word);
                derived.insert(index(id), as_name);
                stems.insert(as_name, alike.clone());
            }
        }
        let verses = verses
            .into_iter()
            .map(|(key, (mut found, lower))| {
                found.retain(|id| !common.contains(id));
                found.extend(lower.iter().filter_map(|id| derived.get(id)));
                (key, found)
            })
            .collect();
        Ok(Self {
            words: capitals.words,
            verses,
            stems,
        })
    }
}

/// The letters a word in small letters shares with a name it is made from.
const STEM: usize = 4;

/// A word in small letters at least this long may be a name it is spelled like.
const LONG: usize = 7;

/// A word's first [`STEM`] letters, in small letters; nothing for a shorter word.
fn stem(word: &str) -> Option<String> {
    let stem: String = word
        .chars()
        .flat_map(char::to_lowercase)
        .take(STEM)
        .collect();
    (stem.chars().count() == STEM && stem.chars().all(char::is_alphabetic)).then_some(stem)
}

/// How a KJV name and a word of the translation go together.
#[derive(Debug, Clone, Copy)]
struct Claim {
    name: u32,
    /// Spelled alike, rather than only found together.
    alike: bool,
    /// How alike, for a word spelled alike; for one spelled unlike, how well they go together.
    score: f64,
}

/// The words of the translation that are forms of the KJV's names.
struct Forms {
    /// For each word, the KJV names it is a form of.
    by_word: HashMap<u32, Vec<Claim>>,
    /// Every pair of a KJV name and a word that is a form of it.
    pairs: HashSet<(u32, u32)>,
}

/// Where a word stands: its verse, and how many words into it.
type Place = (u16, usize);

/// Whom the words name: by the verse (as the translation numbers it) and the word, the people.
type Links = HashMap<(Key, u32), Vec<u32>>;
/// The KJV's names found: the verse (as the translation numbers it) and the person.
type Found = HashSet<(Key, u32)>;

fn link(spelled: &Spelled, text: &Text) -> TextNames {
    let forms = forms(spelled, text);
    let mut links = Links::new();
    let mut found = Found::new();
    link_verses(spelled, text, &forms, &mut links, &mut found);
    link_near(spelled, text, &forms, &mut links, &mut found);
    let (named, missed) = tally(spelled, &found);
    TextNames {
        books: spelled.books.words.clone(),
        chapters: by_chapter(spelled, text, links),
        named,
        missed,
    }
}

/// Links each word of a verse to whom the KJV word it is a form of names in the same verse:
/// the best of them, by spelling first, and any as good.
fn link_verses(
    spelled: &Spelled,
    text: &Text,
    forms: &Forms,
    links: &mut Links,
    found: &mut Found,
) {
    for (key, named) in &spelled.verses {
        let Some(words) = text.verses.get(key) else {
            continue;
        };
        // The names that have a word spelled like them here: a word only found with them is
        // not theirs as well (Sefarvaims stands beside Hena and Iva, which have their own).
        let spelled_here: HashSet<u32> = words
            .iter()
            .filter_map(|word| forms.by_word.get(word))
            .flatten()
            .filter(|claim| claim.alike)
            .map(|claim| claim.name)
            .collect();
        for &word in words {
            let Some(claims) = forms.by_word.get(&word) else {
                continue;
            };
            let here: Vec<&Claim> = claims
                .iter()
                .filter(|claim| named.iter().any(|known| known.name == claim.name))
                .filter(|claim| claim.alike || !spelled_here.contains(&claim.name))
                .collect();
            let Some(best) = here
                .iter()
                .map(|claim| (claim.alike, claim.score))
                .max_by(|a, b| a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)))
            else {
                continue;
            };
            let mut heads: Vec<u32> = Vec::new();
            for claim in here
                .iter()
                .filter(|claim| claim.alike == best.0 && claim.score >= best.1 - 1e-9)
            {
                for known in named.iter().filter(|known| known.name == claim.name) {
                    for head in &known.heads {
                        if !heads.contains(head) {
                            heads.push(*head);
                        }
                    }
                }
            }
            for head in &heads {
                found.insert((*key, *head));
            }
            links.insert((*key, word), heads);
        }
    }
}

/// Looks for the names not found in their own verse in the verses either side, where a
/// translation that counts verses differently has put them.
fn link_near(spelled: &Spelled, text: &Text, forms: &Forms, links: &mut Links, found: &mut Found) {
    let mut keys: Vec<&Key> = spelled.verses.keys().collect();
    keys.sort_unstable();
    for key in keys {
        for Named { name, heads, .. } in &spelled.verses[key] {
            if heads.iter().all(|head| found.contains(&(*key, *head))) {
                continue;
            }
            for step in NEAR {
                let Some(verse) = i32::from(key.2)
                    .checked_add(step)
                    .and_then(|verse| u16::try_from(verse).ok())
                else {
                    continue;
                };
                let other = (key.0, key.1, verse);
                let Some(words) = text.verses.get(&other) else {
                    continue;
                };
                let hit = words.iter().find(|word| {
                    forms.pairs.contains(&(*name, **word)) && !links.contains_key(&(other, **word))
                });
                if let Some(&word) = hit {
                    links.insert((other, word), heads.clone());
                    for head in heads {
                        found.insert((*key, *head));
                    }
                    break;
                }
            }
        }
    }
}

/// How many times the KJV names someone with a word it prints (each person once a verse), and
/// which of those were not found.
fn tally(spelled: &Spelled, found: &Found) -> (usize, Vec<(Reference, String)>) {
    let mut named = 0;
    let mut missed = Vec::new();
    for (key, names) in &spelled.verses {
        let mut heads: Vec<u32> = names
            .iter()
            .filter(|known| known.printed)
            .flat_map(|known| &known.heads)
            .copied()
            .collect();
        heads.sort_unstable();
        heads.dedup();
        named += heads.len();
        for head in heads {
            if !found.contains(&(*key, head)) {
                missed.push((
                    Reference {
                        book: spelled.books.words[usize::from(key.0)].clone(),
                        chapter: key.1,
                        verse: key.2,
                    },
                    spelled.heads[head as usize].key.clone(),
                ));
            }
        }
    }
    missed.sort_by(|a, b| {
        (&a.0.book, a.0.chapter, a.0.verse).cmp(&(&b.0.book, b.0.chapter, b.0.verse))
    });
    (named, missed)
}

/// The words found, chapter by chapter: by verse, then in the order they stand, and for a word
/// naming more than one, the one named most often first.
fn by_chapter(spelled: &Spelled, text: &Text, links: Links) -> HashMap<(u16, u16), Vec<NamedWord>> {
    // Each word with where it stands: its verse, and how far into the verse.
    let mut chapters: HashMap<(u16, u16), Vec<(Place, NamedWord)>> = HashMap::new();
    for ((key, word), mut heads) in links {
        let order = text.verses[&key]
            .iter()
            .position(|known| *known == word)
            .unwrap_or(usize::MAX);
        heads.sort_by(|a, b| {
            let (a, b) = (&spelled.heads[*a as usize], &spelled.heads[*b as usize]);
            b.mentions.cmp(&a.mentions).then_with(|| a.key.cmp(&b.key))
        });
        for head in heads {
            let head = &spelled.heads[head as usize];
            chapters.entry((key.0, key.1)).or_default().push((
                (key.2, order),
                NamedWord {
                    verse: key.2,
                    word: text.words[word as usize].clone(),
                    id: head.key.clone(),
                    name: head.name.clone(),
                    kind: head.kind,
                },
            ));
        }
    }
    chapters
        .into_iter()
        .map(|(chapter, mut words)| {
            // Stable, so a word's people keep the order just given.
            words.sort_by_key(|(at, _)| *at);
            (chapter, words.into_iter().map(|(_, word)| word).collect())
        })
        .collect()
}

/// What is counted over the whole text to find the forms of the KJV's names.
struct Counts {
    /// The verses each word of the translation stands in.
    standing: HashMap<u32, Vec<Key>>,
    /// In how many verses each KJV name stands.
    name_verses: Vec<u32>,
    /// In how many verses each KJV name and word of the translation stand together.
    together: HashMap<(u32, u32), u32>,
    /// Whom each KJV name names anywhere.
    whom: Vec<Vec<u32>>,
    /// The verses that name each person.
    naming: HashMap<u32, HashSet<Key>>,
}

impl Counts {
    fn of(spelled: &Spelled, text: &Text) -> Self {
        let mut counts = Self {
            standing: HashMap::new(),
            name_verses: vec![0; spelled.names.len()],
            together: HashMap::new(),
            whom: vec![Vec::new(); spelled.names.len()],
            naming: HashMap::new(),
        };
        for (key, words) in &text.verses {
            for word in words {
                counts.standing.entry(*word).or_default().push(*key);
            }
        }
        for (key, named) in &spelled.verses {
            let words = text.verses.get(key);
            for Named { name, heads, .. } in named {
                counts.name_verses[*name as usize] += 1;
                for word in words.into_iter().flatten() {
                    *counts.together.entry((*name, *word)).or_default() += 1;
                }
                let whom = &mut counts.whom[*name as usize];
                for head in heads {
                    if !whom.contains(head) {
                        whom.push(*head);
                    }
                    counts.naming.entry(*head).or_default().insert(*key);
                }
            }
        }
        counts
    }

    /// Of the verses `word` stands in, how many name someone the KJV name names somewhere: a
    /// person can be spelled two ways in the KJV (Tyre, Tyrus), so the name's own verses would
    /// count too few.
    fn covered(&self, name: u32, word: u32) -> usize {
        let whom = &self.whom[name as usize];
        self.standing.get(&word).map_or(0, |keys| {
            keys.iter()
                .filter(|key| {
                    whom.iter().any(|head| {
                        self.naming
                            .get(head)
                            .is_some_and(|verses| verses.contains(key))
                    })
                })
                .count()
        })
    }
}

/// The words of the translation that are forms of each KJV name.
fn forms(spelled: &Spelled, text: &Text) -> Forms {
    let counts = Counts::of(spelled, text);
    let name_sounds: Vec<Vec<char>> = spelled.names.iter().map(|name| sound(name)).collect();
    let mut word_sounds: HashMap<u32, Vec<char>> = HashMap::new();
    let mut by_word: HashMap<u32, Vec<Claim>> = HashMap::new();
    for (&(name, word), &both) in &counts.together {
        let stands = counts.standing.get(&word).map_or(0, Vec::len);
        let share = f64::from(both) / count(stands);
        let reach = f64::from(both) / f64::from(counts.name_verses[name as usize]);
        let heard = word_sounds
            .entry(word)
            .or_insert_with(|| sound(&text.words[word as usize]));
        let alike = likeness(&name_sounds[name as usize], heard);
        let claim = if alike >= ALIKE {
            let needed = if alike >= CLOSE {
                CLOSE_SHARE
            } else {
                ALIKE_SHARE
            };
            (count(counts.covered(name, word)) / count(stands) >= needed).then_some(Claim {
                name,
                alike: true,
                score: alike,
            })
        } else {
            (both >= UNLIKE_TOGETHER && share >= UNLIKE_SHARE && reach >= UNLIKE_REACH).then(|| {
                Claim {
                    name,
                    alike: false,
                    score: 2.0 * share * reach / (share + reach),
                }
            })
        };
        if let Some(claim) = claim {
            by_word.entry(word).or_default().push(claim);
        }
    }
    for claims in by_word.values_mut() {
        settle(claims, &counts.whom);
    }
    // A word in small letters names only whom a name it begins like names (`araméerna` what
    // `Aram` does), or a name it is spelled like if it is long and starts as the name does
    // (`daniterna`, the Danites). Other words spelled like a name are mostly common words:
    // neither `feber` (fever) nor `shelters` is Peter.
    let named_by = |words: &[u32]| -> HashSet<u32> {
        words
            .iter()
            .filter_map(|word| by_word.get(word))
            .flatten()
            .flat_map(|claim| counts.whom[claim.name as usize].iter().copied())
            .collect()
    };
    let allowed: Vec<(u32, HashSet<u32>)> = text
        .stems
        .iter()
        .filter(|(word, _)| by_word.contains_key(word))
        .map(|(word, stems)| (*word, named_by(stems)))
        .collect();
    for (word, heads) in allowed {
        let long = text.words[word as usize].chars().count() >= LONG;
        let heard = &word_sounds[&word];
        if let Some(claims) = by_word.get_mut(&word) {
            claims.retain(|claim| {
                (claim.alike && long && begins_alike(heard, &name_sounds[claim.name as usize]))
                    || counts.whom[claim.name as usize]
                        .iter()
                        .any(|head| heads.contains(head))
            });
        }
    }
    by_word.retain(|_, claims| !claims.is_empty());
    let pairs = by_word
        .iter()
        .flat_map(|(word, claims)| claims.iter().map(|claim| (claim.name, *word)))
        .collect();
    Forms { by_word, pairs }
}

/// Settles which KJV names a word is a form of. A word spelled like one name is not another's
/// for standing beside it, unless that other names the same people (Babel is Babylon's too). A
/// word spelled like none goes to the name it goes with best, and to any other nearly as good.
fn settle(claims: &mut Vec<Claim>, whom: &[Vec<u32>]) {
    let near: HashSet<u32> = claims
        .iter()
        .filter(|claim| claim.alike)
        .flat_map(|claim| whom[claim.name as usize].iter().copied())
        .collect();
    if near.is_empty() {
        let best = claims
            .iter()
            .map(|claim| claim.score)
            .fold(0.0_f64, f64::max);
        claims.retain(|claim| claim.score >= best * UNLIKE_RIVAL);
    } else {
        claims.retain(|claim| {
            claim.alike
                || whom[claim.name as usize]
                    .iter()
                    .any(|head| near.contains(head))
        });
    }
}

/// A count as a number to divide by, never zero.
fn count(n: usize) -> f64 {
    number(n.max(1))
}

fn number(n: usize) -> f64 {
    f64::from(u32::try_from(n).unwrap_or(u32::MAX))
}

fn index(n: usize) -> u32 {
    u32::try_from(n).unwrap_or(u32::MAX)
}

/// How a name sounds, roughly, whichever language spells it: small letters without accents,
/// letters written differently from language to language made one (`ph` and `f`, `c` and `k`,
/// `j`, `y` and `i`, `z` and `s`), doubled letters single, and `h` only at the start.
fn sound(word: &str) -> Vec<char> {
    let mut letters: Vec<char> = word
        .chars()
        .flat_map(char::to_lowercase)
        .filter_map(plain)
        .collect();
    for (from, to) in [
        ("ph", "f"),
        ("th", "t"),
        ("ch", "k"),
        ("sh", "s"),
        ("c", "k"),
        ("q", "k"),
        ("y", "i"),
        ("j", "i"),
        ("w", "v"),
        ("z", "s"),
        ("x", "ks"),
    ] {
        letters = replace(&letters, from, to);
    }
    letters.dedup();
    let mut sound = Vec::with_capacity(letters.len());
    for (at, letter) in letters.into_iter().enumerate() {
        if at == 0 || letter != 'h' {
            sound.push(letter);
        }
    }
    sound
}

fn replace(letters: &[char], from: &str, to: &str) -> Vec<char> {
    let from: Vec<char> = from.chars().collect();
    let mut out = Vec::with_capacity(letters.len() + 1);
    let mut at = 0;
    while at < letters.len() {
        if letters[at..].starts_with(&from) {
            out.extend(to.chars());
            at += from.len();
        } else {
            out.push(letters[at]);
            at += 1;
        }
    }
    out
}

/// A letter without its accent; nothing for what is not a letter.
fn plain(letter: char) -> Option<char> {
    Some(match letter {
        'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' | 'ā' | 'æ' => 'a',
        'ç' => 'c',
        'è' | 'é' | 'ê' | 'ë' | 'ē' => 'e',
        'ì' | 'í' | 'î' | 'ï' | 'ī' => 'i',
        'ñ' => 'n',
        'ò' | 'ó' | 'ô' | 'õ' | 'ö' | 'ø' | 'ō' => 'o',
        'ù' | 'ú' | 'û' | 'ü' | 'ū' => 'u',
        'ý' | 'ÿ' => 'y',
        letter if letter.is_alphabetic() => letter,
        _ => return None,
    })
}

/// How alike two names sound, from 0 to 1: one less the edits that turn one into the other,
/// for each letter of the longer. A word's last `s` may be left off (`Davids`, `Moses`).
fn likeness(name: &[char], word: &[char]) -> f64 {
    let mut best = alike(name, word);
    if word.len() > 3 && word.last() == Some(&'s') {
        best = best.max(alike(name, &word[..word.len() - 1]));
    }
    best
}

/// Whether two names sound alike in their first three letters, a first `h` left aside
/// (`Hararite` and `arariten`).
fn begins_alike(a: &[char], b: &[char]) -> bool {
    let start = |sound: &[char]| -> Option<[char; 3]> {
        let sound = sound.strip_prefix(&['h']).unwrap_or(sound);
        sound.get(..3)?.try_into().ok()
    };
    start(a).is_some_and(|a| start(b) == Some(a))
}

fn alike(a: &[char], b: &[char]) -> f64 {
    let longest = a.len().max(b.len());
    if longest == 0 {
        return 0.0;
    }
    1.0 - number(edits(a, b)) / number(longest)
}

/// Levenshtein's distance.
fn edits(a: &[char], b: &[char]) -> usize {
    let mut previous: Vec<usize> = (0..=b.len()).collect();
    let mut current = vec![0; b.len() + 1];
    for (i, x) in a.iter().enumerate() {
        current[0] = i + 1;
        for (j, y) in b.iter().enumerate() {
            current[j + 1] = (previous[j + 1] + 1)
                .min(current[j] + 1)
                .min(previous[j] + usize::from(x != y));
        }
        std::mem::swap(&mut previous, &mut current);
    }
    previous[b.len()]
}

/// Numbers strings in the order first seen.
#[derive(Default)]
struct Interner {
    ids: HashMap<String, u32>,
    words: Vec<String>,
}

impl Interner {
    fn id(&mut self, word: &str) -> u32 {
        if let Some(&id) = self.ids.get(word) {
            return id;
        }
        let id = index(self.words.len());
        self.ids.insert(word.to_owned(), id);
        self.words.push(word.to_owned());
        id
    }
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;
    use crate::content::{Node, Text as Run};
    use crate::module::{ModuleInfo, ModuleWriter};
    use crate::study::{Entry, StudyInfo, StudyWriter};

    type Verse<'a> = (&'a str, u16, u16, &'a str);

    /// A Bible module of `verses`. In the KJV's, `Moses/H4872` is a word with its number.
    fn bible(dir: &TempDir, file: &str, verses: &[Verse]) -> Module {
        let path = dir.path().join(file);
        let info = ModuleInfo {
            id: file.into(),
            name: file.into(),
            abbreviation: file.into(),
            language: "und".into(),
            license: "Public Domain".into(),
            source: None,
        };
        let mut writer = ModuleWriter::create(&path, &info).unwrap();
        let mut books: Vec<&str> = Vec::new();
        for (book, ..) in verses {
            if !books.contains(book) {
                books.push(book);
                writer.add_book(book, book).unwrap();
            }
        }
        for (book, chapter, verse, text) in verses {
            let mut nodes = Vec::new();
            for (at, piece) in text.split(' ').enumerate() {
                let space = if at == 0 { "" } else { " " };
                match piece.split_once('/') {
                    Some((word, strong)) => {
                        nodes.push(Node::text(space));
                        nodes.push(Node::Text(Run {
                            text: word.into(),
                            strong: vec![strong.into()],
                            ..Run::default()
                        }));
                    }
                    None => nodes.push(Node::text(format!("{space}{piece}"))),
                }
            }
            writer.add_verse(book, *chapter, *verse, &nodes).unwrap();
        }
        writer.finish().unwrap();
        Module::open(&path).unwrap()
    }

    /// A study module of `people`, each with the Strong's number they are named by, named
    /// wherever the KJV's verses carry that number.
    fn study(dir: &TempDir, people: &[(&str, &str, &str)], kjv: &Module) -> Study {
        let path = dir.path().join("study.sqlite");
        let info = StudyInfo {
            id: "people-places".into(),
            name: "People and places".into(),
            license: "CC BY 4.0".into(),
            source: None,
        };
        let mut writer = StudyWriter::create(&path, &info).unwrap();
        for (id, name, _) in people {
            writer
                .add_entry(&Entry {
                    id: (*id).into(),
                    kind: if name.starts_with("Jerusalem") || *name == "Zion" {
                        Kind::Place
                    } else {
                        Kind::Person
                    },
                    name: (*name).into(),
                    summary: None,
                    meaning: None,
                    description: None,
                    point: None,
                })
                .unwrap();
        }
        let mut failure = None;
        kjv.each_verse(|book, chapter, verse, nodes| {
            for node in &nodes {
                let Node::Text(run) = node else { continue };
                for (id, _, strong) in people {
                    if run.strong.iter().any(|number| number == strong) {
                        let at = Reference {
                            book: book.into(),
                            chapter,
                            verse,
                        };
                        if let Err(error) = writer.add_mention(id, strong, &at) {
                            failure = Some(error);
                        }
                    }
                }
            }
        })
        .unwrap();
        assert!(failure.is_none());
        writer.spell_from(kjv).unwrap();
        writer.finish().unwrap();
        Study::open(&path).unwrap()
    }

    fn found(names: &TextNames, book: &str, chapter: u16) -> Vec<(u16, String, String)> {
        names
            .chapter(book, chapter)
            .iter()
            .map(|named| (named.verse, named.word.clone(), named.id.clone()))
            .collect()
    }

    fn row(verse: u16, word: &str, id: &str) -> (u16, String, String) {
        (verse, word.into(), id.into())
    }

    const PEOPLE: [(&str, &str, &str); 7] = [
        ("Moses@Exo.2.10-Rev", "Moses", "H4872"),
        ("Aaron@Exo.4.14-Heb", "Aaron", "H175"),
        ("David@Rut.4.17-Rev", "David", "H1732"),
        ("Jeroboam@1Ki.11.26-2Ch", "Jeroboam", "H3379"),
        ("Nebat@1Ki.11.26-2Ch", "Nebat", "H5028"),
        ("Hur@Exo.17.10-24.14", "Hur", "H2354"),
        ("Israel@Gen.25.26-Rev", "Israel", "H3290"),
    ];

    const KJV: [Verse; 13] = [
        (
            "EXO",
            4,
            27,
            "And the LORD said to Aaron/H175 , Go to meet Moses/H4872 .",
        ),
        (
            "EXO",
            4,
            28,
            "And Moses/H4872 told Aaron/H175 all the words.",
        ),
        (
            "EXO",
            17,
            10,
            "So Joshua did as Moses/H4872 had said: and Moses/H4872 , Aaron/H175 , and Hur/H2354 went up.",
        ),
        (
            "1KI",
            12,
            2,
            "When Jeroboam/H3379 the son of Nebat/H5028 heard it.",
        ),
        (
            "1KI",
            15,
            1,
            "In the eighteenth year of king Jeroboam/H3379 the son of Nebat/H5028 reigned Abijam.",
        ),
        (
            "1KI",
            16,
            3,
            "Like the house of Jeroboam/H3379 the son of Nebat/H5028 .",
        ),
        (
            "1KI",
            16,
            26,
            "He walked in the way of Jeroboam/H3379 the son of Nebat/H5028 .",
        ),
        (
            "1KI",
            16,
            31,
            "To walk in the sins of Jeroboam/H3379 the son of Nebat/H5028 .",
        ),
        ("2SA", 5, 3, "And king David/H1732 made a league with them."),
        ("2SA", 6, 12, "It was told king David/H1732 , saying."),
        (
            "GEN",
            32,
            28,
            "Thy name shall be called no more Jacob/H3290 .",
        ),
        (
            "GEN",
            35,
            10,
            "Thy name shall not be called any more Jacob/H3290 .",
        ),
        (
            "PSA",
            3,
            1,
            "LORD, how are they increased that trouble me! A Psalm of David/H1732 .",
        ),
    ];

    const SWEDISH: [Verse; 15] = [
        (
            "EXO",
            4,
            27,
            "Och HERREN sade till Aron: Gå Mose till mötes i öknen.",
        ),
        (
            "EXO",
            4,
            28,
            "Och Mose omtalade för Aron alla HERRENS ord och alla tecken och under.",
        ),
        (
            "EXO",
            17,
            10,
            "Och Josua gjorde såsom Mose hade sagt. Hur och Aron gingo upp.",
        ),
        (
            "EXO",
            17,
            11,
            "Och när Mose höll upp sin hand, hade Israel övermakten.",
        ),
        ("1KI", 12, 2, "När Jerobeam, Nebats son, fick höra detta."),
        (
            "1KI",
            15,
            1,
            "I konung Jerobeams, Nebats sons, adertonde regeringsår blev Abiam konung.",
        ),
        ("1KI", 16, 3, "likt Jerobeams, Nebats sons, hus."),
        (
            "1KI",
            16,
            26,
            "Han vandrade på Jerobeams, Nebats sons, väg.",
        ),
        (
            "1KI",
            16,
            31,
            "Han vandrade i Jerobeams, Nebats sons, synder och tjänade Baal och Asera.",
        ),
        (
            "1KI",
            16,
            32,
            "Ty hur skulle det gå? Han gjorde som Nebats son.",
        ),
        ("2SA", 5, 3, "Och konung David slöt ett förbund med dem."),
        (
            "2SA",
            6,
            12,
            "Det blev berättat för konung David, och han gick och hämtade arken.",
        ),
        ("GEN", 32, 28, "Du skall icke mer heta Jakob, utan Israel."),
        (
            "GEN",
            35,
            10,
            "Du skall icke längre heta Jakob, utan Israel skall vara ditt namn.",
        ),
        (
            "PSA",
            3,
            2,
            "En psalm av David, när han flydde för sin son Absalom.",
        ),
    ];

    fn swedish_names(dir: &TempDir) -> TextNames {
        let kjv = bible(dir, "kjv.sqlite", &KJV);
        let study = study(dir, &PEOPLE, &kjv);
        let swedish = bible(dir, "swe.sqlite", &SWEDISH);
        TextNames::find(&study, &swedish, &Counting::default()).unwrap()
    }

    #[test]
    fn a_name_is_found_in_the_same_verse_however_the_translation_spells_it() {
        let dir = TempDir::new().unwrap();
        let names = swedish_names(&dir);
        assert_eq!(
            found(&names, "EXO", 4),
            [
                row(27, "Aron", "Aaron@Exo.4.14-Heb"),
                row(27, "Mose", "Moses@Exo.2.10-Rev"),
                row(28, "Mose", "Moses@Exo.2.10-Rev"),
                row(28, "Aron", "Aaron@Exo.4.14-Heb"),
            ]
        );
        assert_eq!(
            found(&names, "2SA", 5),
            [row(3, "David", "David@Rut.4.17-Rev")]
        );
    }

    #[test]
    fn a_word_that_only_stands_beside_a_name_is_not_taken_for_it() {
        let dir = TempDir::new().unwrap();
        let names = swedish_names(&dir);
        // Jeroboam is always "Nebat's son", but "Nebats" is Nebat, being spelled like him.
        assert_eq!(
            found(&names, "1KI", 15),
            [
                row(1, "Jerobeams", "Jeroboam@1Ki.11.26-2Ch"),
                row(1, "Nebats", "Nebat@1Ki.11.26-2Ch"),
            ]
        );
        // Where the KJV names no one, nothing is tapped, not even a word known elsewhere.
        assert!(
            found(&names, "1KI", 16)
                .iter()
                .all(|(verse, _, _)| *verse != 32)
        );
    }

    #[test]
    fn a_word_that_also_starts_sentences_is_not_a_name() {
        let dir = TempDir::new().unwrap();
        let names = swedish_names(&dir);
        // "Hur" is a man in Exodus 17:10, but also the Swedish "how", written small as often.
        let exodus = found(&names, "EXO", 17);
        assert!(exodus.iter().all(|(_, word, _)| word != "Hur"));
        assert!(exodus.contains(&row(10, "Aron", "Aaron@Exo.4.14-Heb")));
    }

    #[test]
    fn a_common_word_with_a_capital_within_a_sentence_is_a_name() {
        let dir = TempDir::new().unwrap();
        let people = [("Lot@Gen.11.27-2Pe", "Lot", "H3876")];
        let kjv = bible(
            &dir,
            "kjv.sqlite",
            &[
                (
                    "GEN",
                    13,
                    1,
                    "And Abram went up out of Egypt and Lot/H3876 with him",
                ),
                (
                    "GEN",
                    13,
                    5,
                    "And Lot/H3876 also which went with Abram had flocks",
                ),
            ],
        );
        let study = study(&dir, &people, &kjv);
        let bsb = bible(
            &dir,
            "bsb.sqlite",
            &[
                ("GEN", 13, 1, "So Abram went up out of Egypt with Lot"),
                (
                    "GEN",
                    13,
                    5,
                    "Now Lot, who was traveling with Abram, had flocks",
                ),
                ("JOS", 19, 1, "The second lot came out for Simeon"),
                ("JOS", 19, 10, "The third lot came up for Zebulun"),
                ("PRO", 16, 33, "The lot is cast into the lap"),
            ],
        );
        let names = TextNames::find(&study, &bsb, &Counting::default()).unwrap();
        assert_eq!(
            found(&names, "GEN", 13),
            [
                row(1, "Lot", "Lot@Gen.11.27-2Pe"),
                row(5, "Lot", "Lot@Gen.11.27-2Pe")
            ]
        );
    }

    #[test]
    fn a_name_spelled_unlike_is_learned_from_the_verses_they_share() {
        let dir = TempDir::new().unwrap();
        // Where the KJV says Jacob, the translation says Jakob (spelled alike) and Israel (not):
        // Israel is learned from the three verses they share.
        let mut kjv = KJV.to_vec();
        kjv.push((
            "GEN",
            46,
            2,
            "And God spake unto Jacob/H3290 in the visions.",
        ));
        let mut swedish = SWEDISH.to_vec();
        swedish.push(("GEN", 46, 2, "Och Gud sade till Israel i en syn om natten."));
        let kjv = bible(&dir, "kjv.sqlite", &kjv);
        let study = study(&dir, &PEOPLE, &kjv);
        let names = TextNames::find(
            &study,
            &bible(&dir, "swe.sqlite", &swedish),
            &Counting::default(),
        )
        .unwrap();
        assert_eq!(
            found(&names, "GEN", 46),
            [row(2, "Israel", "Israel@Gen.25.26-Rev")]
        );
        // But not where he has a word spelled like him: there "Israel" is only beside him.
        assert_eq!(
            found(&names, "GEN", 32),
            [row(28, "Jakob", "Israel@Gen.25.26-Rev")]
        );
    }

    #[test]
    fn a_people_written_in_small_letters_is_found_by_the_name_it_comes_from() {
        let dir = TempDir::new().unwrap();
        let people = [
            ("Moab@Gen.19.37b-Zep", "Moab", "H4124"),
            ("Peter@Mat.4.18-2Pe", "Peter", "G4074"),
            ("Phoebe@Rom.16.1", "Phoebe", "G5402"),
        ];
        let kjv = bible(
            &dir,
            "kjv.sqlite",
            &[
                ("NUM", 22, 3, "And Moab/H4124 was sore afraid of the people"),
                (
                    "DEU",
                    2,
                    9,
                    "Distress not the Moabites/H4124 neither contend",
                ),
                (
                    "MAT",
                    8,
                    14,
                    "And Jesus saw Peter's/G4074 wife's mother sick of a fever",
                ),
                ("ROM", 16, 1, "I commend unto you Phebe/G5402 our sister"),
            ],
        );
        let study = study(&dir, &people, &kjv);
        let swedish = bible(
            &dir,
            "swe.sqlite",
            &[
                ("NUM", 22, 3, "Och Moab blev mycket förskräckt för folket"),
                ("DEU", 2, 9, "Ansätt icke moabiterna och strid icke med dem"),
                (
                    "MAT",
                    8,
                    14,
                    "Och Jesus såg att Petrus svärmoder låg sjuk i feber",
                ),
                ("ROM", 16, 1, "Jag anbefaller åt eder Febe vår syster"),
            ],
        );
        let names = TextNames::find(&study, &swedish, &Counting::default()).unwrap();
        assert_eq!(
            found(&names, "DEU", 2),
            [row(9, "moabiterna", "Moab@Gen.19.37b-Zep")]
        );
        // "feber" (fever) begins as Febe does and is spelled like Peter, but is neither.
        assert_eq!(
            found(&names, "MAT", 8),
            [row(14, "Petrus", "Peter@Mat.4.18-2Pe")]
        );
    }

    #[test]
    fn a_name_that_goes_on_in_small_letters_after_a_hyphen_is_found_whole() {
        let dir = TempDir::new().unwrap();
        let people = [("Beth-shemesh@Jos.15.10-2Ch", "Beth-shemesh", "H1053")];
        let kjv = bible(
            &dir,
            "kjv.sqlite",
            &[(
                "1SA",
                6,
                9,
                "if it goeth up to Bethshemesh/H1053 then he hath done us",
            )],
        );
        let study = study(&dir, &people, &kjv);
        let bsb = bible(
            &dir,
            "bsb.sqlite",
            &[(
                "1SA",
                6,
                9,
                "If it goes up to Beth-shemesh then it is the LORD",
            )],
        );
        let names = TextNames::find(&study, &bsb, &Counting::default()).unwrap();
        assert_eq!(
            found(&names, "1SA", 6),
            [row(9, "Beth-shemesh", "Beth-shemesh@Jos.15.10-2Ch")]
        );
    }

    #[test]
    fn a_verse_counted_differently_is_looked_for_either_side() {
        let dir = TempDir::new().unwrap();
        let names = swedish_names(&dir);
        // The KJV has the psalm's title in verse 1, this translation makes it verse 2.
        assert_eq!(
            found(&names, "PSA", 3),
            [row(2, "David", "David@Rut.4.17-Rev")]
        );
    }

    #[test]
    fn it_says_how_many_of_the_kjvs_names_it_found() {
        let dir = TempDir::new().unwrap();
        let names = swedish_names(&dir);
        let (all, found) = names.found();
        // Only Hur in Exodus 17:10 is missed: his name is also a common word.
        assert_eq!(all - found, 1);
        assert_eq!(
            names.missed(),
            [(
                Reference {
                    book: "EXO".into(),
                    chapter: 17,
                    verse: 10
                },
                "Hur@Exo.17.10-24.14".to_owned()
            )]
        );
    }

    #[test]
    fn capitalised_words_joined_by_a_hyphen_are_one_name() {
        let text = "från Beer-Seba till Dan, ett Kristus-brev, I-Kabod";
        let words: Vec<&str> = name_words(text)
            .into_iter()
            .map(|range| &text[range])
            .collect();
        assert_eq!(
            words,
            [
                "från",
                "Beer-Seba",
                "till",
                "Dan",
                "ett",
                "Kristus",
                "brev",
                "I-Kabod"
            ]
        );
    }

    #[test]
    fn names_sound_alike_across_languages() {
        let likeness_of = |a: &str, b: &str| likeness(&sound(a), &sound(b));
        assert!((likeness_of("Arisai", "Arisai") - 1.0).abs() < 1e-9);
        assert!(likeness_of("Moses", "Mose") >= ALIKE);
        assert!(likeness_of("David", "Davids") >= CLOSE);
        assert!(likeness_of("Isaiah", "Jesaja") >= ALIKE);
        assert!(likeness_of("Bethany", "Betania") >= ALIKE);
        assert!(likeness_of("Nebuchadnezzar", "Nebukadnessar") >= CLOSE);
        assert!(likeness_of("Jeremiah", "Nerias") < ALIKE);
        assert!(likeness_of("Christ", "Messias") < ALIKE);
    }
}

//! Which verse of one translation is which of another. Everything Sinai keeps about verses is
//! numbered as the King James Version numbers them, and some translations count otherwise: a
//! psalm's title as its first verse, or a chapter that starts a few verses sooner or later.

use std::collections::HashMap;

use crate::Result;
use crate::content::Reference;
use crate::module::Module;

/// Where Svenska 1917 differs, apart from the psalms' titles.
const SWE1917: &str = include_str!("../data/swe1917-verses.tsv");

/// A chapter and a verse in it.
pub type At = (u16, u16);

/// Which way to go: from the King James Version's number to the translation's own, or back.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Way {
    FromKjv,
    ToKjv,
}

/// The number a verse has on the other side. `None` when that side has no such verse.
#[derive(Debug, PartialEq, Eq)]
pub struct Numbered {
    pub at: Option<At>,
    /// False when the two count the chapter differently and nothing says how: the verse with the
    /// same number may then be another one.
    pub sure: bool,
}

/// A verse of `book` of the translation `id`, `at` on the side `way` comes from. `kjv_last` and
/// `own_last` are the numbers of the last verse of the chapter in each.
pub fn renumber(id: &str, book: &str, at: At, way: Way, kjv_last: u16, own_last: u16) -> Numbered {
    let sure = |at| Numbered { at, sure: true };
    let mut known = false;
    for run in runs(id, book) {
        known = true;
        let (from, to) = match way {
            Way::FromKjv => (Some(run.kjv), run.own),
            Way::ToKjv => (run.own, Some(run.kjv)),
        };
        if let Some(from) = from
            && from.0 == at.0
            && (from.1..from.1 + run.count).contains(&at.1)
        {
            return sure(to.map(|to| (to.0, to.1 + at.1 - from.1)));
        }
    }
    // A psalm's title counted as its first verse, or as its first two.
    let titles = own_last.saturating_sub(kjv_last);
    if book == "PSA" && (1..=2).contains(&titles) {
        let verse = match way {
            Way::FromKjv => at.1 + titles,
            Way::ToKjv => at.1.saturating_sub(titles).max(1),
        };
        return sure(Some((at.0, verse)));
    }
    Numbered {
        at: Some(at),
        sure: known || kjv_last == own_last,
    }
}

/// How a translation counts its verses beside the King James Version, by whose numbers the
/// commentaries, the names, the cross-references and the themes are kept. The default is one
/// that counts alike.
#[derive(Debug, Default)]
pub struct Counting {
    id: String,
    /// The last verse in the King James Version and in the translation, for each psalm where
    /// they differ.
    psalms: HashMap<u16, (u16, u16)>,
}

impl Counting {
    /// How `own` counts its verses.
    pub fn of(own: &Module, kjv: &Module) -> Result<Self> {
        let theirs: HashMap<u16, u16> = kjv.last_verses("PSA")?.into_iter().collect();
        let psalms = own
            .last_verses("PSA")?
            .into_iter()
            .filter_map(|(psalm, last)| Some((psalm, (*theirs.get(&psalm)?, last))))
            .filter(|(_, (kjv, own))| kjv != own)
            .collect();
        Ok(Self {
            id: own.info().id.clone(),
            psalms,
        })
    }

    fn renumber(&self, book: &str, at: At, way: Way) -> Option<At> {
        // Verse 0 is a commentary's introduction to the chapter.
        if at.1 == 0 {
            return Some(at);
        }
        let (kjv, own) = self.psalms.get(&at.0).copied().unwrap_or_default();
        renumber(&self.id, book, at, way, kjv, own).at
    }

    /// Where the translation has a verse of the King James Version; none where it lacks it.
    pub fn own(&self, book: &str, at: At) -> Option<At> {
        self.renumber(book, at, Way::FromKjv)
    }

    /// The verse of the King James Version that a verse of the translation is.
    pub fn kjv(&self, book: &str, at: At) -> Option<At> {
        self.renumber(book, at, Way::ToKjv)
    }

    /// The chapters of the King James Version that a chapter of the translation has verses of.
    pub fn kjv_chapters(&self, book: &str, chapter: u16) -> Vec<u16> {
        let mut found: Vec<u16> = runs(&self.id, book)
            .filter(|run| run.own.is_some_and(|own| own.0 == chapter))
            .map(|run| run.kjv.0)
            .chain([chapter])
            .collect();
        found.sort_unstable();
        found.dedup();
        found
    }

    /// Turns a passage of the King James Version into the translation's numbers.
    pub fn renumber_passage(&self, passage: &mut Reference) {
        let own = |at| self.own(&passage.book, at).unwrap_or(at);
        let from = own((passage.chapter, passage.verse));
        let to = own((passage.end_chapter, passage.end_verse));
        (passage.chapter, passage.verse) = from;
        (passage.end_chapter, passage.end_verse) = to;
    }
}

/// Verses that follow each other on both sides.
struct Run {
    kjv: At,
    own: Option<At>,
    count: u16,
}

fn runs(id: &str, book: &str) -> impl Iterator<Item = Run> {
    let table = if id == "swe1917" { SWE1917 } else { "" };
    table.lines().filter_map(move |line| {
        let mut parts = line.split('\t');
        if parts.next()? != book {
            return None;
        }
        Some(Run {
            kjv: at(parts.next()?)?,
            own: at(parts.next()?),
            count: parts.next()?.parse().ok()?,
        })
    })
}

fn at(written: &str) -> Option<At> {
    let (chapter, verse) = written.split_once(':')?;
    Some((chapter.parse().ok()?, verse.parse().ok()?))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn swedish(book: &str, at: At, last: (u16, u16)) -> Option<At> {
        let there = renumber("swe1917", book, at, Way::FromKjv, last.0, last.1);
        assert!(there.sure);
        there.at
    }

    fn back(book: &str, at: At, last: (u16, u16)) -> Option<At> {
        renumber("swe1917", book, at, Way::ToKjv, last.0, last.1).at
    }

    #[test]
    fn a_chapter_that_starts_elsewhere_is_followed_both_ways() {
        assert_eq!(swedish("JON", (1, 17), (17, 16)), Some((2, 1)));
        assert_eq!(swedish("JON", (2, 10), (10, 11)), Some((2, 11)));
        assert_eq!(back("JON", (2, 11), (10, 11)), Some((2, 10)));
        assert_eq!(back("JON", (2, 1), (10, 11)), Some((1, 17)));
        // Two verses in one, one verse in two, and one that is not there.
        assert_eq!(swedish("DAN", (4, 5), (37, 34)), Some((4, 2)));
        assert_eq!(swedish("1SA", (4, 1), (22, 22)), Some((4, 1)));
        assert_eq!(back("1SA", (3, 22), (21, 22)), Some((4, 1)));
        assert_eq!(swedish("LUK", (17, 36), (37, 36)), None);
        assert_eq!(swedish("JHN", (3, 16), (36, 36)), Some((3, 16)));
    }

    #[test]
    fn a_psalms_title_may_be_counted_in_any_translation() {
        assert_eq!(swedish("PSA", (51, 1), (19, 21)), Some((51, 3)));
        assert_eq!(back("PSA", (51, 1), (19, 21)), Some((51, 1)));
        assert_eq!(back("PSA", (51, 3), (19, 21)), Some((51, 1)));
        let german = renumber("luther", "PSA", (3, 1), Way::FromKjv, 8, 9);
        assert_eq!((german.at, german.sure), (Some((3, 2)), true));
        // Psalm 13 counts its title and then two verses as one, so its length gives nothing away.
        assert_eq!(swedish("PSA", (13, 1), (6, 6)), Some((13, 2)));
        assert_eq!(swedish("PSA", (13, 6), (6, 6)), Some((13, 6)));
    }

    #[test]
    fn a_translations_counting_goes_both_ways() {
        let swedish = Counting {
            id: "swe1917".into(),
            psalms: HashMap::from([(51, (19, 21))]),
        };
        assert_eq!(swedish.own("PSA", (51, 1)), Some((51, 3)));
        assert_eq!(swedish.own("PSA", (51, 0)), Some((51, 0)));
        assert_eq!(swedish.own("PSA", (1, 1)), Some((1, 1)));
        assert_eq!(swedish.kjv("DAN", (4, 1)), Some((4, 4)));
        // Job 39 there is the end of 38, all of 39 and the start of 40 here.
        assert_eq!(swedish.kjv_chapters("JOB", 39), [38, 39, 40]);
        assert_eq!(swedish.kjv_chapters("GEN", 1), [1]);

        let mut passage = Reference {
            book: "DAN".into(),
            chapter: 3,
            verse: 30,
            end_chapter: 4,
            end_verse: 5,
        };
        swedish.renumber_passage(&mut passage);
        assert_eq!(passage.to_string(), "DAN 3:30-4:2");
        let mut same = passage.clone();
        Counting::default().renumber_passage(&mut same);
        assert_eq!(same, passage);
    }

    #[test]
    fn a_chapter_counted_otherwise_for_no_known_reason_is_not_sure() {
        let there = renumber("luther", "JON", (2, 1), Way::FromKjv, 10, 11);
        assert_eq!((there.at, there.sure), (Some((2, 1)), false));
        assert!(renumber("luther", "JHN", (3, 16), Way::FromKjv, 36, 36).sure);
    }

    #[test]
    fn every_line_of_the_table_reads() {
        let lines = SWE1917.lines().filter(|line| !line.starts_with('#'));
        for line in lines {
            let (book, _) = line.split_once('\t').unwrap();
            assert!(crate::canon::lookup(book).is_some(), "{line}");
            assert_eq!(line.split('\t').count(), 4, "{line}");
        }
        let read: usize = ["EXO", "NUM", "1SA", "JOB", "PSA"]
            .map(|book| runs("swe1917", book).count())
            .iter()
            .sum();
        assert_eq!(read, 2 + 4 + 6 + 6 + 4);
    }
}

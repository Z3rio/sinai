//! Which verse of one translation is which of another. Everything Sinai keeps about verses is
//! numbered as the King James Version numbers them, and some translations count otherwise: a
//! psalm's title as its first verse, or a chapter that starts a few verses sooner or later.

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

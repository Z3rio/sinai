//! Reading plans: a part of the Bible spread over a number of days.
//!
//! Plans are not typed out day by day. Each is a rule (which books, how many days) applied to
//! the chapters a translation actually has, so a translation that lacks a chapter, or numbers
//! its chapters differently, still gets a plan that covers exactly what it has.
//!
//! Which plan the reader follows, and since when, is the reader's own data and lives in the
//! [`Notebook`](crate::notes::Notebook). How far they have come is not stored at all: a day is
//! done when its chapters are marked read.
//!
//! # How chapters are spread
//!
//! By verses, not by chapters. Chapters differ far more than days should: Psalm 117 has 2
//! verses and Psalm 119 has 176, and the books of Chronicles open with lists that run long.
//! Counting verses keeps each day close to the same time spent reading, which is what a reader
//! feels; counting chapters would make some days five times longer than others. A chapter is
//! never split, since a chapter is what the reader marks as read, so days are as even as whole
//! chapters allow, and every day gets at least one. The cost: a translation that numbers its
//! verses a little differently may put a chapter on the day before or after.

use serde::{Deserialize, Serialize};

use crate::canon::{self, BookGroup};
use crate::module::ChapterLength;

/// The plans the app offers, in the order to offer them.
pub const PLANS: &[Definition] = &[
    Definition {
        id: "first-steps-30",
        days: 30,
        tracks: &[Selection::Chapters(FIRST_STEPS)],
    },
    Definition {
        id: "bible-year",
        days: 365,
        tracks: &[Selection::Groups(&[
            BookGroup::OldTestament,
            BookGroup::NewTestament,
        ])],
    },
    Definition {
        id: "new-testament-90",
        days: 90,
        tracks: &[Selection::Groups(&[BookGroup::NewTestament])],
    },
    Definition {
        id: "gospels-30",
        days: 30,
        tracks: &[Selection::Books(&["MAT", "MRK", "LUK", "JHN"])],
    },
    Definition {
        id: "psalms-proverbs-31",
        days: 31,
        // Two at once, as this plan is usually read: some psalms and a chapter of Proverbs a day.
        tracks: &[Selection::Books(&["PSA"]), Selection::Books(&["PRO"])],
    },
];

/// A first month with the Bible, a chapter a day: the shortest account of the life of Jesus,
/// then the chapters the whole story turns on, from the making of the world to the new one.
const FIRST_STEPS: &[(&str, u16)] = &[
    ("MRK", 1),
    ("MRK", 2),
    ("MRK", 3),
    ("MRK", 4),
    ("MRK", 5),
    ("MRK", 6),
    ("MRK", 7),
    ("MRK", 8),
    ("MRK", 9),
    ("MRK", 10),
    ("MRK", 11),
    ("MRK", 12),
    ("MRK", 13),
    ("MRK", 14),
    ("MRK", 15),
    ("MRK", 16),
    ("GEN", 1),
    ("GEN", 3),
    ("GEN", 12),
    ("EXO", 3),
    ("EXO", 20),
    ("PSA", 23),
    ("PSA", 51),
    ("ISA", 53),
    ("LUK", 15),
    ("JHN", 3),
    ("ACT", 2),
    ("ROM", 8),
    ("1CO", 13),
    ("REV", 21),
];

/// How a plan is made: which chapters, over how many days.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Definition {
    /// The plan's id, as the notebook stores it.
    pub id: &'static str,
    /// How many days it runs.
    pub days: u16,
    /// What is read, each part spread over all the days on its own. A day's reading is each
    /// part's share of it, in this order.
    pub tracks: &'static [Selection],
}

/// Which chapters a part of a plan reads: whole books in the order of the canon, or chosen
/// chapters in the order given.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Selection {
    /// Every book in these groups. The Old and New Testaments make the 66-book canon, without
    /// the Apocrypha even where a translation has it.
    Groups(&'static [BookGroup]),
    /// These books.
    Books(&'static [&'static str]),
    /// These chapters, in this order. A translation that lacks any of them has no such plan:
    /// chosen chapters are a path through the story, and one with gaps is not.
    Chapters(&'static [(&'static str, u16)]),
}

impl Selection {
    /// The chapters it reads of a translation's, given in canonical order, in the order read.
    fn chosen(self, chapters: &[ChapterLength]) -> Vec<&ChapterLength> {
        let in_books = |test: &dyn Fn(&str) -> bool| {
            chapters
                .iter()
                .filter(|length| test(&length.book))
                .collect()
        };
        match self {
            Self::Groups(groups) => in_books(&|book| {
                canon::lookup(book).is_some_and(|entry| groups.contains(&entry.group))
            }),
            Self::Books(books) => in_books(&|book| books.contains(&book)),
            Self::Chapters(wanted) => wanted
                .iter()
                .filter_map(|&(book, chapter)| {
                    chapters
                        .iter()
                        .find(|length| length.book == book && length.chapter == chapter)
                })
                .collect(),
        }
    }
}

/// A chapter to read on some day of a plan.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PlanChapter {
    /// The USFM book code.
    pub book: String,
    /// The chapter.
    pub chapter: u16,
}

/// A plan made for one translation: what to read on each day.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Plan {
    /// The plan's id.
    pub id: String,
    /// The chapters of each day, from the first day on.
    pub days: Vec<Vec<PlanChapter>>,
}

impl Definition {
    /// Looks up a plan by its id.
    pub fn find(id: &str) -> Option<Self> {
        PLANS.iter().find(|plan| plan.id == id).copied()
    }

    /// Makes the plan from a translation's chapters, given in canonical order. None when the
    /// translation has none of the books the plan reads.
    pub fn make(&self, chapters: &[ChapterLength]) -> Option<Plan> {
        let days = usize::from(self.days);
        let mut plan: Vec<Vec<PlanChapter>> = vec![Vec::new(); days];
        for track in self.tracks {
            let chosen = track.chosen(chapters);
            if let Selection::Chapters(wanted) = track
                && chosen.len() < wanted.len()
            {
                return None;
            }
            let weights: Vec<u16> = chosen.iter().map(|length| length.verses).collect();
            for (length, day) in chosen.iter().zip(spread(&weights, days)) {
                if let Some(reading) = plan.get_mut(day) {
                    reading.push(PlanChapter {
                        book: length.book.clone(),
                        chapter: length.chapter,
                    });
                }
            }
        }
        plan.iter().any(|day| !day.is_empty()).then(|| Plan {
            id: self.id.to_owned(),
            days: plan,
        })
    }
}

/// Every plan the app offers, made for a translation's chapters. A plan the translation has
/// nothing for is left out.
pub fn plans(chapters: &[ChapterLength]) -> Vec<Plan> {
    PLANS
        .iter()
        .filter_map(|definition| definition.make(chapters))
        .collect()
}

/// Gives each chapter, of the given lengths in verses, the day it is read on, out of `days`.
///
/// Day by day, the verses still to read are shared out over the days still to go, and a day
/// takes chapters while the middle of the next one still falls within its share. Every day
/// takes at least one chapter and leaves at least one for each day after it, while there are
/// enough. Because the share is worked out again each day, a chapter longer than a day's
/// share (Psalm 119) is made up for a little on each of the days after it, not by a token day
/// next to it. With fewer chapters than days, they are spaced out evenly.
fn spread(verses: &[u16], days: usize) -> Vec<usize> {
    let count = verses.len();
    if count == 0 || days == 0 {
        return Vec::new();
    }
    if count <= days {
        return (0..count).map(|index| index * days / count).collect();
    }
    // A chapter without verses still takes a little room, so it is placed like any other.
    let weight = |index: usize| verses.get(index).map_or(1, |&v| u64::from(v.max(1)));
    let mut remaining: u64 = (0..count).map(weight).sum();
    let mut placed = Vec::with_capacity(count);
    for day in 0..days {
        let days_left = days - day;
        let share_days = u64::try_from(days_left).unwrap_or(u64::MAX);
        let mut taken: u64 = 0;
        while placed.len() < count {
            let next = weight(placed.len());
            let chapters_left = count - placed.len();
            let last_day = days_left == 1;
            // `taken + next / 2 > remaining / days_left`, in whole numbers.
            let past_share = (2 * taken + next) * share_days > 2 * remaining;
            if taken > 0 && !last_day && (chapters_left < days_left || past_share) {
                break;
            }
            placed.push(day);
            taken += next;
        }
        remaining -= taken;
    }
    placed
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    /// Chapters of a few books, with their real lengths in the King James Version where it
    /// matters (the Psalms) and plausible ones elsewhere.
    fn bible() -> Vec<ChapterLength> {
        let mut chapters = Vec::new();
        let mut book = |code: &str, lengths: &[u16]| {
            for (chapter, &verses) in (1u16..).zip(lengths) {
                chapters.push(ChapterLength {
                    book: code.into(),
                    chapter,
                    verses,
                });
            }
        };
        book("GEN", &[31; 50]);
        book("PSA", &PSALMS);
        book("PRO", &[33; 31]);
        book("MAT", &[25; 28]);
        book("MRK", &[45; 16]);
        book("LUK", &[50; 24]);
        book("JHN", &[40; 21]);
        book("REV", &[20; 22]);
        // The Apocrypha, which the whole-Bible plan leaves out.
        book("TOB", &[20; 14]);
        // Greek Esther starts at chapter 10.
        chapters.extend((10..=16).map(|chapter| ChapterLength {
            book: "ESG".into(),
            chapter,
            verses: 12,
        }));
        chapters
    }

    const PSALMS: [u16; 150] = [
        6, 12, 8, 8, 12, 10, 17, 9, 20, 18, 7, 8, 6, 7, 5, 11, 15, 50, 14, 9, 13, 31, 6, 10, 22,
        12, 14, 9, 11, 12, 24, 11, 22, 22, 28, 12, 40, 22, 13, 17, 13, 11, 5, 26, 17, 11, 9, 14,
        20, 23, 19, 9, 6, 7, 23, 13, 11, 11, 17, 12, 8, 12, 11, 10, 13, 20, 7, 35, 36, 5, 24, 20,
        28, 23, 10, 12, 20, 72, 13, 19, 16, 8, 18, 12, 13, 17, 7, 18, 52, 17, 16, 15, 5, 23, 11,
        13, 12, 9, 9, 5, 8, 28, 22, 35, 45, 48, 43, 13, 31, 7, 10, 10, 9, 8, 18, 19, 2, 29, 176, 7,
        8, 9, 4, 8, 5, 6, 5, 6, 8, 8, 3, 18, 3, 3, 21, 26, 9, 8, 24, 13, 10, 7, 12, 15, 21, 10, 20,
        14, 9, 6,
    ];

    /// [`bible`] with the chapters of First steps it lacks, placed out of canonical order at the
    /// end, which a plan of chosen chapters does not mind.
    fn with_first_steps() -> Vec<ChapterLength> {
        let mut chapters = bible();
        for &(book, chapter) in FIRST_STEPS {
            if !chapters
                .iter()
                .any(|at| at.book == book && at.chapter == chapter)
            {
                chapters.push(ChapterLength {
                    book: book.into(),
                    chapter,
                    verses: 25,
                });
            }
        }
        chapters
    }

    fn names(plan: &Plan) -> Vec<String> {
        plan.days
            .iter()
            .flatten()
            .map(|chapter| format!("{} {}", chapter.book, chapter.chapter))
            .collect()
    }

    #[test]
    fn every_chapter_is_read_once_in_order_and_no_day_is_empty() {
        let chapters = with_first_steps();
        for definition in PLANS {
            let plan = definition.make(&chapters).unwrap();
            assert_eq!(plan.days.len(), usize::from(definition.days), "{}", plan.id);
            let read = names(&plan);
            if read.len() >= plan.days.len() {
                assert!(plan.days.iter().all(|day| !day.is_empty()), "{}", plan.id);
            }

            // Each part of the plan reads its chapters in its order.
            for track in definition.tracks {
                let expected: Vec<String> = track
                    .chosen(&chapters)
                    .iter()
                    .map(|length| format!("{} {}", length.book, length.chapter))
                    .collect();
                let found: Vec<String> = read
                    .iter()
                    .filter(|name| expected.contains(name))
                    .cloned()
                    .collect();
                assert_eq!(found, expected, "{}", plan.id);
            }
        }
    }

    #[test]
    fn the_whole_bible_is_the_sixty_six_books_without_the_apocrypha() {
        let plan = Definition::find("bible-year")
            .unwrap()
            .make(&bible())
            .unwrap();
        let read = names(&plan);
        assert_eq!(read.len(), 50 + 150 + 31 + 28 + 16 + 24 + 21 + 22);
        assert!(
            !read
                .iter()
                .any(|name| name.starts_with("TOB") || name.starts_with("ESG"))
        );
        assert_eq!(read.first().unwrap(), "GEN 1");
        assert_eq!(read.last().unwrap(), "REV 22");
    }

    #[test]
    fn first_steps_is_a_chapter_a_day_from_mark_and_needs_every_chapter() {
        let first = Definition::find("first-steps-30").unwrap();
        let plan = first.make(&with_first_steps()).unwrap();
        assert!(plan.days.iter().all(|day| day.len() == 1));
        let read = names(&plan);
        assert_eq!(read.first().unwrap(), "MRK 1");
        assert_eq!(read[16], "GEN 1");
        assert_eq!(read.last().unwrap(), "REV 21");

        // Without Exodus, Isaiah and the rest, there is no such plan.
        assert_eq!(first.make(&bible()), None);
    }

    #[test]
    fn psalms_and_proverbs_are_read_side_by_side() {
        let plan = Definition::find("psalms-proverbs-31")
            .unwrap()
            .make(&bible())
            .unwrap();
        // A chapter of Proverbs every day, after that day's psalms.
        for (day, reading) in plan.days.iter().enumerate() {
            let proverbs: Vec<u16> = reading
                .iter()
                .filter(|chapter| chapter.book == "PRO")
                .map(|chapter| chapter.chapter)
                .collect();
            assert_eq!(proverbs, [u16::try_from(day + 1).unwrap()]);
            assert_eq!(reading.last().unwrap().book, "PRO");
            assert_eq!(reading.first().unwrap().book, "PSA");
        }
    }

    #[test]
    fn days_are_even_by_verses_and_a_long_psalm_has_a_day_to_itself() {
        let plan = Definition::find("psalms-proverbs-31")
            .unwrap()
            .make(&bible())
            .unwrap();
        let length = |book: &str, chapter: u16| {
            if book == "PSA" {
                PSALMS[usize::from(chapter - 1)]
            } else {
                33
            }
        };
        let psalms: Vec<Vec<u16>> = plan
            .days
            .iter()
            .map(|day| {
                day.iter()
                    .filter(|chapter| chapter.book == "PSA")
                    .map(|chapter| chapter.chapter)
                    .collect()
            })
            .collect();
        assert!(psalms.contains(&vec![119]));

        // About 79 verses of psalms a day. Whole chapters cannot make it exact, but no day
        // other than Psalm 119's runs to twice that, and none is a token psalm.
        let share = PSALMS.iter().map(|&v| u32::from(v)).sum::<u32>() / 31;
        for day in &psalms {
            let verses: u32 = day.iter().map(|&c| u32::from(length("PSA", c))).sum();
            if day != &[119] {
                assert!(verses < share * 2, "{day:?} has {verses} verses");
                assert!(verses > share / 3, "{day:?} has {verses} verses");
            }
        }
    }

    #[test]
    fn chapters_are_shared_out_in_order_without_empty_days() {
        // Even chapters fall evenly.
        assert_eq!(spread(&[10; 6], 3), [0, 0, 1, 1, 2, 2]);
        // One long chapter takes its day; the short ones share the others.
        assert_eq!(spread(&[5, 5, 100, 5, 5], 3), [0, 0, 1, 2, 2]);
        // A long chapter at the start still leaves something for every later day.
        assert_eq!(spread(&[300, 1, 1, 1, 1], 4), [0, 1, 2, 2, 3]);
        // Fewer chapters than days are spaced out.
        assert_eq!(spread(&[10, 10], 4), [0, 2]);
        assert_eq!(spread(&[], 4), Vec::<usize>::new());
    }

    #[test]
    fn a_year_of_the_whole_bible_fills_every_day() {
        // 1,189 chapters of uneven length, as in the 66 books.
        let lengths: Vec<u16> = (0..1189u16).map(|index| 10 + (index * 37) % 60).collect();
        let days = spread(&lengths, 365);
        assert_eq!(days.len(), 1189);
        let mut per_day = vec![0u32; 365];
        for (&day, &verses) in days.iter().zip(&lengths) {
            per_day[day] += u32::from(verses);
        }
        assert!(per_day.iter().all(|&verses| verses > 0));
        assert!(days.windows(2).all(|pair| pair[1] - pair[0] <= 1));
        let share = per_day.iter().sum::<u32>() / 365;
        assert!(per_day.iter().all(|&verses| verses < share * 2));
    }

    #[test]
    fn a_translation_without_the_books_has_no_such_plan() {
        let genesis: Vec<ChapterLength> = bible()
            .into_iter()
            .filter(|length| length.book == "GEN")
            .collect();
        let offered: Vec<String> = plans(&genesis).into_iter().map(|plan| plan.id).collect();
        assert_eq!(offered, ["bible-year"]);
    }
}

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
    // The whole Bible three ways. Straight through is the order most readers give up in: its laws
    // fill a month, its prophets two, and the New Testament waits until autumn.
    Definition {
        id: "bible-year-mixed",
        days: 365,
        tracks: &[
            Selection::Passages {
                order: &[OLD_STORY],
                without: POETRY,
            },
            Selection::Passages {
                order: &[POETRY_IN_TURN],
                without: &[],
            },
            Selection::Passages {
                order: &[GOSPELS_AND_LETTERS],
                without: &[],
            },
        ],
    },
    Definition {
        id: "bible-year-story",
        days: 365,
        tracks: &[Selection::Passages {
            order: &[OLD_STORY, NEW_STORY],
            without: &[],
        }],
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
        id: "new-testament-90-mixed",
        days: 90,
        tracks: &[Selection::Passages {
            order: &[GOSPELS_AND_LETTERS],
            without: &[],
        }],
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

/// The Old Testament in the order of its story, read as [`Selection::Passages`] says. A book, or
/// a part of one, stands beside the time it is set in or speaks to by its own words, whenever it
/// was written, and as near as whole chapters allow: Job among the patriarchs, David's psalms in
/// his life (but the pilgrims' songs, 120 to 134, together on the way home), the prophets with
/// the kings they spoke to, Chronicles beside Samuel and Kings.
const OLD_STORY: &[&str] = &[
    // From the beginning to the judges.
    "GEN 1, JOB 1, GEN 12, EXO 1, LEV 1, NUM 1, PSA 90, DEU 1, JOS 1, JDG 1, RUT 1, 1SA 1",
    // David, hunted by Saul.
    "PSA 1, 1SA 19, PSA 59, 1SA 20, PSA 34, PSA 56, 1SA 22, PSA 52, PSA 57, PSA 142, 1SA 23",
    "PSA 54, 1SA 24, PSA 63, PSA 7, 1SA 27, 1CH 10, 2SA 1",
    // The lists of families, a few at a time, with psalms between.
    "1CH 1, PSA 9, 1CH 4, PSA 19, 1CH 7, PSA 24",
    // David as king.
    "2SA 5, 1CH 11, 1CH 13, 2SA 6, 1CH 15, PSA 96, PSA 105, 2SA 7, 1CH 17, PSA 132, PSA 20",
    "2SA 8, 1CH 18, PSA 60, 2SA 9, 1CH 19, 2SA 11, 1CH 20, PSA 51, PSA 32, PSA 35, 2SA 13",
    "PSA 3, 2SA 16, PSA 41, PSA 61, PSA 86, 2SA 19, PSA 64, 2SA 22, PSA 18, 2SA 23, 1CH 21",
    "PSA 30, PSA 103, PSA 145, 1CH 22, PSA 108, PSA 138, 1KI 1, PSA 72",
    // Solomon.
    "1KI 3, 2CH 1, PRO 1, 1KI 5, 2CH 2, 1KI 8, 2CH 5, PSA 127, SNG 1, 1KI 9, 2CH 8, PRO 10",
    "ECC 1, 1KI 11",
    // Two kingdoms, until the northern one falls.
    "1KI 12, 2CH 10, 1KI 15, 2CH 13, PSA 42, 1KI 16, 2CH 17, 1KI 22, 2CH 18, PSA 82, PSA 87",
    "2KI 1, 2CH 21, 2KI 9, 2CH 22, 2KI 11, 2CH 23, PSA 49, 2KI 12, 2CH 24, 2KI 14, 2CH 25, JON 1",
    "AMO 1, HOS 1, 2KI 15, 2CH 26, ISA 1, MIC 1, 2KI 16, 2CH 28, ISA 7, 2KI 17, ISA 13",
    "PSA 73, PSA 75",
    // Judah alone, from Hezekiah to Josiah.
    "2KI 18, 2CH 29, PRO 25, ISA 28, 2KI 19, ISA 36, PSA 46, PSA 76, 2KI 20, ISA 38, 2CH 32",
    "ISA 40, PSA 91, 2KI 21, 2CH 33, NAM 1, 2KI 22, 2CH 34, ZEP 1, JER 1, HAB 1",
    // The fall of Jerusalem, and the exile.
    "JER 26, JER 7, JER 35, JER 45, JER 25, JER 46, DAN 1, 2KI 24, JER 22, JER 29, JER 27",
    "JER 50, EZK 1, JER 21, JER 34, JER 30, JER 37, 2KI 25, 2CH 36, JER 39, JER 52, LAM 1",
    "PSA 74, PSA 79, PSA 88, OBA 1, JER 40, EZK 25, PSA 137, PSA 102, DAN 7, DAN 5, DAN 9",
    "DAN 6, PSA 80",
    // The way home.
    "EZR 1, PSA 126, PSA 107, DAN 10, EZR 4, HAG 1, ZEC 1, EZR 5, ZEC 9, PSA 111, JOL 1",
    "EST 1, EZR 7, PSA 119, PSA 120, NEH 1, PSA 128, PSA 133, NEH 8, PSA 135, MAL 1, NEH 13",
    "PSA 146",
];

/// The New Testament in the order of its story: the four Gospels as one life, as near as whole
/// chapters allow, then the letters beside the journeys in Acts.
const NEW_STORY: &[&str] = &[
    "LUK 1, MAT 1, LUK 2, MAT 2, JHN 1, MRK 1, LUK 3, MAT 4, LUK 4, JHN 2, MRK 2, LUK 5, JHN 5",
    "MRK 3, LUK 6, MAT 5, MAT 8, LUK 7, MAT 11, MRK 4, LUK 8, MAT 13, MRK 5, MAT 10, MRK 6",
    "LUK 9, MAT 14, JHN 6, MRK 7, MAT 15, MRK 8, MAT 16, MRK 9, MAT 17, JHN 7, LUK 10, JHN 11",
    "LUK 15, LUK 18, MRK 10, MAT 19, LUK 19, MAT 21, MRK 11, JHN 12, MAT 22, MRK 12, LUK 20",
    "MAT 23, MRK 13, LUK 21, MAT 24, MRK 14, LUK 22, MAT 26, JHN 13, MRK 15, LUK 23, MAT 27",
    "JHN 18, MRK 16, LUK 24, MAT 28, JHN 20",
    "ACT 1, JAS 1, ACT 13, GAL 1, ACT 15, 1TH 1, 2TH 1, ACT 19, 1CO 1, 2CO 1, ROM 1, ACT 20",
    "EPH 1, COL 1, PHM 1, PHP 1, 1TI 1, TIT 1, 1PE 1, HEB 1, 2TI 1, 2PE 1, JUD 1, 1JN 1, 2JN 1",
    "3JN 1, REV 1",
];

/// The books of poetry and wisdom.
const POETRY: &[&str] = &["JOB", "PSA", "PRO", "ECC", "SNG"];

/// The poetry in turn: the five books of the Psalms with the others between them.
const POETRY_IN_TURN: &[&str] =
    &["PSA 1, JOB 1, PSA 42, PRO 1, PSA 73, ECC 1, PSA 90, SNG 1, PSA 107"];

/// The New Testament with its Gospels apart: each leads into the letters nearest to it, so the
/// life of Jesus is never far off and never told four times in a row.
const GOSPELS_AND_LETTERS: &[&str] = &[
    "LUK 1, ACT 1, 1TH 1, 2TH 1, 1CO 1, 2CO 1, GAL 1, ROM 1",
    "MRK 1, 1PE 1, 2PE 1, JUD 1, EPH 1, PHP 1, COL 1, PHM 1",
    "MAT 1, JAS 1, HEB 1, 1TI 1, 2TI 1, TIT 1",
    "JHN 1, 1JN 1, 2JN 1, 3JN 1, REV 1",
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

/// Which chapters a part of a plan reads: whole books in the order of the canon or in one of the
/// plan's own, or chosen chapters in the order given.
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
    /// Whole books in an order of their own. Each line of an order is a list like
    /// `GEN 1, JOB 1, GEN 12`, and each entry reads its book from that chapter up to where the
    /// book's next entry begins, so nothing is left out however a translation divides a book.
    Passages {
        /// The lists, one after another.
        order: &'static [&'static [&'static str]],
        /// Books in the lists that another part of the plan reads.
        without: &'static [&'static str],
    },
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
            Self::Passages { order, without } => {
                let entries: Vec<(&str, u16)> = order
                    .iter()
                    .flat_map(|lines| lines.iter())
                    .flat_map(|line| line.split(", "))
                    .filter_map(|entry| {
                        let (book, from) = entry.split_once(' ')?;
                        Some((book, from.parse().ok()?))
                    })
                    .collect();
                let mut placed: Vec<(usize, &ChapterLength)> = chapters
                    .iter()
                    .filter(|length| !without.contains(&length.book.as_str()))
                    .filter_map(|length| {
                        // Its entry is the last of its book to begin at or before it.
                        let (at, _) = entries
                            .iter()
                            .enumerate()
                            .filter(|(_, (book, from))| {
                                *book == length.book && *from <= length.chapter
                            })
                            .max_by_key(|(_, (_, from))| *from)?;
                        Some((at, length))
                    })
                    .collect();
                // Stable, so the chapters of an entry stay in order.
                placed.sort_by_key(|&(at, _)| at);
                placed.into_iter().map(|(_, length)| length).collect()
            }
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
    fn an_order_of_its_own_reads_every_book_of_the_canon_from_its_first_chapter() {
        let sixty_six: Vec<ChapterLength> = canon::all()
            .filter(|entry| {
                matches!(
                    entry.group,
                    BookGroup::OldTestament | BookGroup::NewTestament
                )
            })
            .flat_map(|entry| {
                (1..=150).map(|chapter| ChapterLength {
                    book: entry.code.into(),
                    chapter,
                    verses: 10,
                })
            })
            .collect();
        let sorted = |plan: &str| {
            let mut read = names(&Definition::find(plan).unwrap().make(&sixty_six).unwrap());
            read.sort();
            read
        };
        let whole = sorted("bible-year");
        assert_eq!(whole.len(), 66 * 150);
        assert_eq!(sorted("bible-year-mixed"), whole);
        assert_eq!(sorted("bible-year-story"), whole);
        assert_eq!(sorted("new-testament-90-mixed"), sorted("new-testament-90"));
    }

    #[test]
    fn the_story_moves_between_books_where_the_events_do() {
        let chapters: Vec<ChapterLength> = [("GEN", 50), ("JOB", 42), ("DAN", 12)]
            .into_iter()
            .flat_map(|(book, count)| {
                (1..=count).map(move |chapter| ChapterLength {
                    book: book.into(),
                    chapter,
                    verses: 10,
                })
            })
            .collect();
        let read = names(
            &Definition::find("bible-year-story")
                .unwrap()
                .make(&chapters)
                .unwrap(),
        );
        // Job between the flood and Abraham; Daniel's visions by the kings they are dated by.
        assert_eq!(read[10..12], ["GEN 11", "JOB 1"]);
        assert_eq!(read[52..54], ["JOB 42", "GEN 12"]);
        assert_eq!(
            read[95..],
            [
                "DAN 4", "DAN 7", "DAN 8", "DAN 5", "DAN 9", "DAN 6", "DAN 10", "DAN 11", "DAN 12"
            ]
        );
    }

    #[test]
    fn a_mixed_day_reads_the_story_and_the_new_testament_side_by_side() {
        let plan = Definition::find("bible-year-mixed")
            .unwrap()
            .make(&bible())
            .unwrap();
        let first: Vec<String> = plan.days[0]
            .iter()
            .map(|at| format!("{} {}", at.book, at.chapter))
            .collect();
        assert_eq!(first, ["GEN 1", "PSA 1", "LUK 1"]);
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
        assert_eq!(
            offered,
            ["bible-year-mixed", "bible-year-story", "bible-year"]
        );
    }
}

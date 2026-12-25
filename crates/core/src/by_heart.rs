//! Verses the reader learns by heart.
//!
//! The reader adds a verse, or a short run of verses in one chapter. A few are due each day and
//! come back at widening gaps ([`GAPS`]): each time one is gone over, the reader says how it
//! went. Known, it comes back after the next gap; nearly known, a step sooner; not yet, the next
//! day. Nothing is counted against them.
//!
//! A passage is one row of the notebook, kept by its place, so the same verses added on two
//! devices are one. Taken out, it keeps its row with no date due and the times it was gone over,
//! which keep their days in the reader's row of days. Dates due are local dates
//! (`2026-12-26`), the same day on every device, as a reading plan's first day is.

use rusqlite::{OptionalExtension, Row, params};
use serde::{Deserialize, Serialize};

use crate::notes::{Notebook, Passage, is_date};
use crate::{Error, Result};

/// The days until a passage known every time comes back: after its first going over, after its
/// second, and so on; from then on, the last.
pub const GAPS: [u16; 8] = [1, 2, 4, 7, 14, 30, 60, 120];

/// The most verses one passage learnt by heart may have.
pub const LONGEST: u16 = 10;

/// How going over a passage went, as the reader says.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum HowItWent {
    /// Said through.
    Knew,
    /// Said with a slip or two, or with help.
    Nearly,
    /// Not yet.
    NotYet,
}

/// A passage learnt by heart, or taken out of those learnt.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ByHeart {
    /// The verses, in one chapter.
    pub passage: Passage,
    /// When it was added, or added again, in milliseconds since the Unix epoch.
    pub added: i64,
    /// How far along the gaps it is: the place in [`GAPS`] of the gap it earns when next known.
    pub step: u8,
    /// The local date it is next due, or none once it is taken out.
    pub due: Option<String>,
    /// Every time it was gone over, oldest first.
    pub gone_over: Vec<i64>,
    /// When it last changed.
    pub updated: i64,
}

impl ByHeart {
    /// This copy and another device's copy of the same passage, as one: every time it was gone
    /// over on either, and the rest (the step, the day it is due or that it was taken out, when
    /// it was added) as the later change left it. Two changes at the same moment are told apart
    /// the same way on every device.
    ///
    /// It gives the same whichever copy is which and however often it is done, so two devices
    /// that went over a passage apart come to one record whichever syncs first. Where that
    /// record is neither copy as it stands, it counts as changed a moment after the later one:
    /// a device from before this merge, which takes the later record whole, takes it too.
    #[must_use]
    pub fn with(&self, other: &Self) -> Self {
        let state = |copy: &Self| (copy.updated, copy.due.clone(), copy.step, copy.added);
        let (later, earlier) = if state(other) > state(self) {
            (other, self)
        } else {
            (self, other)
        };
        let mut gone_over: Vec<i64> = self
            .gone_over
            .iter()
            .chain(&other.gone_over)
            .copied()
            .collect();
        gone_over.sort_unstable();
        gone_over.dedup();
        if gone_over == later.gone_over {
            return later.clone();
        }
        // The same change on both, and this one has every time already.
        if state(earlier) == state(later) && gone_over == earlier.gone_over {
            return earlier.clone();
        }
        Self {
            gone_over,
            updated: later.updated + 1,
            ..later.clone()
        }
    }
}

/// Where a passage at `step` stands once gone over: its next step, and the days until it is
/// due again.
#[must_use]
pub fn next(step: u8, how: HowItWent) -> (u8, u16) {
    let last = GAPS.len() - 1;
    let step = usize::from(step).min(last);
    let (step, gap) = match how {
        HowItWent::Knew => ((step + 1).min(last), GAPS[step]),
        HowItWent::Nearly => {
            let back = step.saturating_sub(1);
            (back, GAPS[back])
        }
        HowItWent::NotYet => (0, GAPS[0]),
    };
    (u8::try_from(step).unwrap_or(0), gap)
}

/// The local date `days` after `date`, both written `2026-12-20`.
#[must_use]
pub fn add_days(date: &str, days: i64) -> Option<String> {
    if !is_date(date) {
        return None;
    }
    let part = |range: std::ops::Range<usize>| date.get(range)?.parse::<i64>().ok();
    let day = day_number(part(0..4)?, part(5..7)?, part(8..10)?) + days;
    let (year, month, day) = from_day_number(day);
    Some(format!("{year:04}-{month:02}-{day:02}"))
}

/// Days since 1 January 1970 (Howard Hinnant's `days_from_civil`).
fn day_number(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let of_era = year - era * 400;
    let of_year = (153 * (month + if month > 2 { -3 } else { 9 }) + 2) / 5 + day - 1;
    let days_of_era = of_era * 365 + of_era / 4 - of_era / 100 + of_year;
    era * 146_097 + days_of_era - 719_468
}

/// The date of a day number, as year, month and day (Howard Hinnant's `civil_from_days`).
fn from_day_number(day: i64) -> (i64, i64, i64) {
    let day = day + 719_468;
    let era = day.div_euclid(146_097);
    let of_era = day - era * 146_097;
    let year_of_era = (of_era - of_era / 1460 + of_era / 36_524 - of_era / 146_096) / 365;
    let of_year = of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let shifted = (5 * of_year + 2) / 153;
    let day = of_year - (153 * shifted + 2) / 5 + 1;
    let month = if shifted < 10 {
        shifted + 3
    } else {
        shifted - 9
    };
    let year = year_of_era + era * 400 + i64::from(month <= 2);
    (year, month, day)
}

/// A passage written as a reader would, `JHN 3:16-17`, for errors and record names.
pub(crate) fn place(passage: &Passage) -> String {
    let Passage {
        book,
        chapter,
        verse,
        end_verse,
        ..
    } = passage;
    if verse == end_verse {
        format!("{book} {chapter}:{verse}")
    } else {
        format!("{book} {chapter}:{verse}-{end_verse}")
    }
}

/// A passage that can be learnt by heart: verses in order, in one chapter, not too many.
fn check(passage: &Passage) -> Result<()> {
    let fits = passage.end_chapter == passage.chapter
        && passage.verse >= 1
        && passage.end_verse >= passage.verse
        && passage.end_verse - passage.verse < LONGEST;
    if fits {
        Ok(())
    } else {
        Err(Error::NotAPassage(place(passage)))
    }
}

pub(crate) const SELECT_BY_HEART: &str = "SELECT book, chapter, verse, end_chapter, end_verse,
    added, step, due, gone_over, updated, dirty FROM by_heart";

const WHERE_PASSAGE: &str =
    "book = ?1 AND chapter = ?2 AND verse = ?3 AND end_chapter = ?4 AND end_verse = ?5";

pub(crate) fn by_heart_from_row(row: &Row<'_>) -> rusqlite::Result<ByHeart> {
    let gone_over: String = row.get(8)?;
    Ok(ByHeart {
        passage: Passage {
            book: row.get(0)?,
            chapter: row.get(1)?,
            verse: row.get(2)?,
            end_chapter: row.get(3)?,
            end_verse: row.get(4)?,
        },
        added: row.get(5)?,
        step: row.get(6)?,
        due: row.get(7)?,
        // Written by this module or by sync from a list; anything else is no times at all.
        gone_over: serde_json::from_str(&gone_over).unwrap_or_default(),
        updated: row.get(9)?,
    })
}

impl Notebook {
    /// Adds a passage to the verses learnt by heart, due `today`, a local date. One learnt
    /// already stays as it is; one taken out before starts again, keeping when it was gone over.
    pub fn add_by_heart(&mut self, passage: &Passage, today: &str, now: i64) -> Result<()> {
        check(passage)?;
        if !is_date(today) {
            return Err(Error::NotADate(today.to_owned()));
        }
        let Passage {
            book,
            chapter,
            verse,
            end_chapter,
            end_verse,
        } = passage;
        self.conn().execute(
            "INSERT INTO by_heart (book, chapter, verse, end_chapter, end_verse, added, step, due,
                 gone_over, updated, dirty)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, '[]', ?6, 1)
             ON CONFLICT (book, chapter, verse, end_chapter, end_verse) DO UPDATE SET
                 added = excluded.added, step = 0, due = excluded.due,
                 updated = excluded.updated, dirty = 1
             WHERE due IS NULL",
            params![book, chapter, verse, end_chapter, end_verse, now, today],
        )?;
        Ok(())
    }

    /// Records going over a passage on `today`, a local date, at `now`: it is due again after
    /// the gap that how it went earns ([`next`]).
    pub fn go_over(
        &mut self,
        passage: &Passage,
        how: HowItWent,
        today: &str,
        now: i64,
    ) -> Result<ByHeart> {
        let found = self
            .find_by_heart(passage)?
            .filter(|learnt| learnt.due.is_some())
            .ok_or_else(|| Error::NotByHeart(place(passage)))?;
        let (step, gap) = next(found.step, how);
        let due =
            add_days(today, i64::from(gap)).ok_or_else(|| Error::NotADate(today.to_owned()))?;
        let mut gone_over = found.gone_over;
        gone_over.push(now);
        let Passage {
            book,
            chapter,
            verse,
            end_chapter,
            end_verse,
        } = passage;
        self.conn().execute(
            &format!(
                "UPDATE by_heart SET step = ?6, due = ?7, gone_over = ?8, updated = ?9, dirty = 1
                 WHERE {WHERE_PASSAGE}"
            ),
            params![
                book,
                chapter,
                verse,
                end_chapter,
                end_verse,
                step,
                due,
                serde_json::to_string(&gone_over)?,
                now
            ],
        )?;
        Ok(ByHeart {
            step,
            due: Some(due),
            gone_over,
            updated: now,
            ..found
        })
    }

    /// Takes a passage out of the verses learnt by heart. Its row stays, with no date due and
    /// the times it was gone over.
    pub fn remove_by_heart(&mut self, passage: &Passage, now: i64) -> Result<()> {
        let Passage {
            book,
            chapter,
            verse,
            end_chapter,
            end_verse,
        } = passage;
        self.conn().execute(
            &format!(
                "UPDATE by_heart SET step = 0, due = NULL, updated = ?6, dirty = 1
                 WHERE {WHERE_PASSAGE} AND due IS NOT NULL"
            ),
            params![book, chapter, verse, end_chapter, end_verse, now],
        )?;
        Ok(())
    }

    /// Every passage learnt by heart, the soonest due first, then those taken out (with no date
    /// due), whose times gone over still count.
    pub fn by_heart(&self) -> Result<Vec<ByHeart>> {
        let mut statement = self.conn().prepare_cached(&format!(
            "{SELECT_BY_HEART} ORDER BY due IS NULL, due, added, book, chapter, verse"
        ))?;
        let learnt = statement
            .query_map([], by_heart_from_row)?
            .collect::<rusqlite::Result<_>>()?;
        Ok(learnt)
    }

    fn find_by_heart(&self, passage: &Passage) -> Result<Option<ByHeart>> {
        let Passage {
            book,
            chapter,
            verse,
            end_chapter,
            end_verse,
        } = passage;
        Ok(self
            .conn()
            .prepare_cached(&format!("{SELECT_BY_HEART} WHERE {WHERE_PASSAGE}"))?
            .query_row(
                params![book, chapter, verse, end_chapter, end_verse],
                by_heart_from_row,
            )
            .optional()?)
    }
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    fn john(verse: u16, end_verse: u16) -> Passage {
        Passage {
            book: "JHN".into(),
            chapter: 3,
            verse,
            end_chapter: 3,
            end_verse,
        }
    }

    #[test]
    fn two_copies_become_one_whichever_way_they_meet() {
        let copy = |gone_over: &[i64], step, due: Option<&str>, updated| ByHeart {
            passage: john(16, 16),
            added: 1,
            step,
            due: due.map(str::to_owned),
            gone_over: gone_over.to_vec(),
            updated,
        };
        let start = copy(&[10], 1, Some("2026-12-26"), 10);
        let desk = copy(&[10, 20], 2, Some("2026-12-28"), 20);
        let phone = copy(&[10, 30], 0, Some("2026-12-28"), 30);
        let tablet = copy(&[10], 0, None, 25);

        // A later copy that has every time the earlier has is that copy, untouched.
        assert_eq!(start.with(&desk), desk);
        assert_eq!(desk.with(&start), desk);
        assert_eq!(desk.with(&desk), desk);

        // Two that each have a time of their own: both times, the rest the later's, and
        // changed a moment after it.
        let both = copy(&[10, 20, 30], 0, Some("2026-12-28"), 31);
        assert_eq!(desk.with(&phone), both);
        assert_eq!(phone.with(&desk), both);
        // Met again, by either copy or by itself, it stays.
        assert_eq!(both.with(&desk), both);
        assert_eq!(phone.with(&both), both);
        assert_eq!(both.with(&both), both);

        // Three, in every order, end with the same times and the same rest.
        let orders = [
            desk.with(&phone).with(&tablet),
            desk.with(&tablet).with(&phone),
            tablet.with(&phone).with(&desk),
        ];
        for end in &orders {
            assert_eq!(end.gone_over, [10, 20, 30]);
            assert_eq!((end.step, end.due.as_deref()), (0, Some("2026-12-28")));
        }
        // Only when it changed may differ, and the latest of them is what all come to.
        let latest = orders.iter().max_by_key(|end| end.updated).unwrap();
        for end in &orders {
            assert_eq!(&end.with(latest), latest);
        }

        // Changed at the same moment, the two are told apart the same way from both sides.
        let other = copy(&[10], 3, Some("2026-12-30"), 20);
        assert_eq!(desk.with(&other), other.with(&desk));
        // The same change with a time more is that copy, from both sides.
        let more = copy(&[10, 15, 20], 2, Some("2026-12-28"), 20);
        assert_eq!(desk.with(&more), more);
        assert_eq!(more.with(&desk), more);
    }

    /// The row's `dirty` and `updated`, as sync reads them.
    fn sync_state(notebook: &Notebook, passage: &Passage) -> (bool, i64) {
        notebook
            .conn()
            .query_row(
                &format!("SELECT dirty, updated FROM by_heart WHERE {WHERE_PASSAGE}"),
                params![
                    passage.book,
                    passage.chapter,
                    passage.verse,
                    passage.end_chapter,
                    passage.end_verse
                ],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap()
    }

    #[test]
    fn known_every_time_a_passage_comes_back_at_widening_gaps() {
        let mut step = 0;
        let mut gaps = Vec::new();
        for _ in 0..10 {
            let (next_step, gap) = next(step, HowItWent::Knew);
            gaps.push(gap);
            step = next_step;
        }
        assert_eq!(gaps, [1, 2, 4, 7, 14, 30, 60, 120, 120, 120]);
    }

    #[test]
    fn a_slip_brings_it_back_sooner_and_not_yet_tomorrow() {
        // Known four times, it would next be away a week.
        assert_eq!(next(4, HowItWent::Knew), (5, 14));
        assert_eq!(next(4, HowItWent::Nearly), (3, 7));
        assert_eq!(next(4, HowItWent::NotYet), (0, 1));
        assert_eq!(next(0, HowItWent::Nearly), (0, 1));
        // A step from a newer version, beyond the gaps known here, is the last.
        assert_eq!(next(40, HowItWent::Knew), (7, 120));
    }

    #[test]
    fn days_are_added_across_months_years_and_leap_days() {
        assert_eq!(add_days("2026-12-25", 7).as_deref(), Some("2027-01-01"));
        assert_eq!(add_days("2028-02-28", 1).as_deref(), Some("2028-02-29"));
        assert_eq!(add_days("2027-02-28", 1).as_deref(), Some("2027-03-01"));
        assert_eq!(add_days("2026-03-01", -1).as_deref(), Some("2026-02-28"));
        assert_eq!(add_days("2026-01-31", 120).as_deref(), Some("2026-05-31"));
        assert_eq!(add_days("1970-01-01", 0).as_deref(), Some("1970-01-01"));
        assert_eq!(add_days("26-12-2026", 1), None);
    }

    #[test]
    fn a_passage_is_added_gone_over_taken_out_and_added_again() {
        let mut notebook = Notebook::in_memory().unwrap();
        let passage = john(16, 17);
        notebook.add_by_heart(&passage, "2026-12-25", 10).unwrap();
        let added = notebook.by_heart().unwrap();
        assert_eq!(added.len(), 1);
        assert_eq!(
            (added[0].step, added[0].due.as_deref(), added[0].added),
            (0, Some("2026-12-25"), 10)
        );
        assert_eq!(sync_state(&notebook, &passage), (true, 10));

        let gone = notebook
            .go_over(&passage, HowItWent::Knew, "2026-12-25", 20)
            .unwrap();
        assert_eq!((gone.step, gone.due.as_deref()), (1, Some("2026-12-26")));
        assert_eq!(notebook.by_heart().unwrap()[0], gone);
        assert_eq!(sync_state(&notebook, &passage), (true, 20));

        // Added again while learnt, it keeps how far it has come.
        notebook.add_by_heart(&passage, "2026-12-26", 30).unwrap();
        assert_eq!(notebook.by_heart().unwrap()[0].step, 1);

        notebook.remove_by_heart(&passage, 40).unwrap();
        let removed = &notebook.by_heart().unwrap()[0];
        assert_eq!(
            (removed.due.as_deref(), removed.gone_over.as_slice()),
            (None, [20].as_slice())
        );
        assert_eq!(sync_state(&notebook, &passage), (true, 40));
        assert!(matches!(
            notebook.go_over(&passage, HowItWent::Knew, "2026-12-27", 50),
            Err(Error::NotByHeart(_))
        ));

        // Added again once taken out, it starts again and keeps when it was gone over.
        notebook.add_by_heart(&passage, "2027-01-02", 60).unwrap();
        let again = &notebook.by_heart().unwrap()[0];
        assert_eq!(
            (
                again.step,
                again.due.as_deref(),
                again.added,
                again.gone_over.len()
            ),
            (0, Some("2027-01-02"), 60, 1)
        );
    }

    #[test]
    fn the_soonest_due_come_first_and_the_ones_taken_out_last() {
        let mut notebook = Notebook::in_memory().unwrap();
        notebook.add_by_heart(&john(1, 1), "2026-12-25", 1).unwrap();
        notebook.add_by_heart(&john(2, 2), "2026-12-25", 2).unwrap();
        notebook.add_by_heart(&john(3, 3), "2026-12-25", 3).unwrap();
        notebook
            .go_over(&john(1, 1), HowItWent::Knew, "2026-12-25", 4)
            .unwrap();
        notebook.remove_by_heart(&john(2, 2), 5).unwrap();
        let order: Vec<u16> = notebook
            .by_heart()
            .unwrap()
            .iter()
            .map(|learnt| learnt.passage.verse)
            .collect();
        assert_eq!(order, [3, 1, 2]);
    }

    #[test]
    fn only_a_short_run_of_verses_in_one_chapter_is_learnt() {
        let mut notebook = Notebook::in_memory().unwrap();
        let across = Passage {
            end_chapter: 4,
            ..john(16, 2)
        };
        for passage in [john(17, 16), john(1, 11), john(0, 1), across] {
            assert!(matches!(
                notebook.add_by_heart(&passage, "2026-12-25", 1),
                Err(Error::NotAPassage(_))
            ));
        }
        assert!(matches!(
            notebook.add_by_heart(&john(1, 10), "25 December", 1),
            Err(Error::NotADate(_))
        ));
        notebook
            .add_by_heart(&john(1, 10), "2026-12-25", 1)
            .unwrap();
    }
}

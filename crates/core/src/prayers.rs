//! The reader's prayer list: things to pray for, each a line of their own words, perhaps with
//! a passage, and the date it was added. One that is answered is kept, with the date, in a
//! quiet list of its own. They are as private as the notes, and sync sealed the same way.
//!
//! A removed prayer keeps its id, its words and passage cleared, so another device can learn it
//! is gone. Put back, it is the same row again with its words, so that travels too.

use rusqlite::{Row, params};
use serde::{Deserialize, Serialize};

use crate::notes::{Notebook, Passage, random_id};
use crate::{Error, Result};

/// A thing to pray for.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Prayer {
    /// A random id, the same on every device.
    pub id: String,
    /// What the reader prays for, in their words.
    pub body: String,
    /// The verses it goes with, if any.
    pub passage: Option<Passage>,
    /// When it was added, in milliseconds since the Unix epoch.
    pub created: i64,
    /// When it was marked answered, if it was.
    pub answered: Option<i64>,
    /// When it last changed.
    pub updated: i64,
}

pub(crate) const SELECT_PRAYER: &str = "SELECT id, body, book, chapter, verse, end_chapter,
    end_verse, created, answered, updated, deleted, dirty FROM prayers";

pub(crate) fn prayer_from_row(row: &Row<'_>) -> rusqlite::Result<Prayer> {
    let book: Option<String> = row.get(2)?;
    let passage = match book {
        Some(book) => Some(Passage {
            book,
            chapter: row.get(3)?,
            verse: row.get(4)?,
            end_chapter: row.get(5)?,
            end_verse: row.get(6)?,
        }),
        None => None,
    };
    Ok(Prayer {
        id: row.get(0)?,
        body: row.get(1)?,
        passage,
        created: row.get(7)?,
        answered: row.get(8)?,
        updated: row.get(9)?,
    })
}

impl Notebook {
    /// Adds a thing to pray for, with the verses it goes with, if any, and returns it as kept.
    pub fn add_prayer(
        &mut self,
        body: &str,
        passage: Option<&Passage>,
        now: i64,
    ) -> Result<Prayer> {
        let body = body.trim();
        if body.is_empty() {
            return Err(Error::EmptyPrayer);
        }
        let prayer = Prayer {
            id: random_id()?,
            body: body.to_owned(),
            passage: passage.cloned(),
            created: now,
            answered: None,
            updated: now,
        };
        let passage = prayer.passage.as_ref();
        self.conn().execute(
            "INSERT INTO prayers (id, body, book, chapter, verse, end_chapter, end_verse,
                 created, answered, updated, deleted, dirty)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, NULL, ?8, 0, 1)",
            params![
                prayer.id,
                prayer.body,
                passage.map(|p| p.book.as_str()),
                passage.map(|p| p.chapter),
                passage.map(|p| p.verse),
                passage.map(|p| p.end_chapter),
                passage.map(|p| p.end_verse),
                now
            ],
        )?;
        Ok(prayer)
    }

    /// Marks a prayer answered at `now`, or with `answered` false, not answered after all.
    pub fn set_answered(&mut self, id: &str, answered: bool, now: i64) -> Result<()> {
        let changed = self.conn().execute(
            "UPDATE prayers SET answered = ?2, updated = ?3, dirty = 1
             WHERE id = ?1 AND deleted = 0",
            params![id, answered.then_some(now), now],
        )?;
        if changed == 0 {
            return Err(Error::PrayerNotFound(id.to_owned()));
        }
        Ok(())
    }

    /// Writes a prayer again under the id it has: with other words, or put back as it was after
    /// it was removed. The day it was added stays.
    pub fn change_prayer(
        &mut self,
        id: &str,
        body: &str,
        passage: Option<&Passage>,
        answered: Option<i64>,
        now: i64,
    ) -> Result<()> {
        let body = body.trim();
        if body.is_empty() {
            return Err(Error::EmptyPrayer);
        }
        let changed = self.conn().execute(
            "UPDATE prayers SET body = ?2, book = ?3, chapter = ?4, verse = ?5, end_chapter = ?6,
                 end_verse = ?7, answered = ?8, deleted = 0, updated = ?9, dirty = 1
             WHERE id = ?1",
            params![
                id,
                body,
                passage.map(|p| p.book.as_str()),
                passage.map(|p| p.chapter),
                passage.map(|p| p.verse),
                passage.map(|p| p.end_chapter),
                passage.map(|p| p.end_verse),
                answered,
                now
            ],
        )?;
        if changed == 0 {
            return Err(Error::PrayerNotFound(id.to_owned()));
        }
        Ok(())
    }

    /// Removes a prayer: its id stays, with its words and passage cleared.
    pub fn remove_prayer(&mut self, id: &str, now: i64) -> Result<()> {
        self.conn().execute(
            "UPDATE prayers SET body = '', book = NULL, chapter = NULL, verse = NULL,
                 end_chapter = NULL, end_verse = NULL, answered = NULL, deleted = 1,
                 updated = ?2, dirty = 1
             WHERE id = ?1",
            params![id, now],
        )?;
        Ok(())
    }

    /// Every prayer not removed, answered or not, the latest added first.
    pub fn prayers(&self) -> Result<Vec<Prayer>> {
        let mut statement = self.conn().prepare_cached(&format!(
            "{SELECT_PRAYER} WHERE deleted = 0 ORDER BY created DESC, id"
        ))?;
        let prayers = statement
            .query_map([], prayer_from_row)?
            .collect::<rusqlite::Result<_>>()?;
        Ok(prayers)
    }
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    /// The row as sync reads it: its words, `deleted`, `dirty` and `updated`.
    fn row(notebook: &Notebook, id: &str) -> (String, bool, bool, i64) {
        notebook
            .conn()
            .query_row(
                "SELECT body, deleted, dirty, updated FROM prayers WHERE id = ?1",
                [id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
            )
            .unwrap()
    }

    #[test]
    fn a_prayer_is_added_answered_and_kept() {
        let mut notebook = Notebook::in_memory().unwrap();
        let passage = Passage {
            book: "PHP".into(),
            chapter: 4,
            verse: 6,
            end_chapter: 4,
            end_verse: 7,
        };
        let first = notebook
            .add_prayer("  For Anna’s new work \n", Some(&passage), 10)
            .unwrap();
        let second = notebook.add_prayer("Rain", None, 20).unwrap();
        assert_eq!(first.body, "For Anna’s new work");
        assert_eq!(first.id.len(), 32);
        assert_eq!(notebook.prayers().unwrap(), [second.clone(), first.clone()]);
        assert_eq!(
            row(&notebook, &first.id),
            ("For Anna’s new work".into(), false, true, 10)
        );

        notebook.set_answered(&first.id, true, 30).unwrap();
        let answered = notebook.prayers().unwrap()[1].clone();
        assert_eq!((answered.answered, answered.updated), (Some(30), 30));
        assert_eq!(answered.passage, Some(passage));
        notebook.set_answered(&first.id, false, 40).unwrap();
        assert_eq!(notebook.prayers().unwrap()[1].answered, None);
        assert_eq!(row(&notebook, &first.id).3, 40);
    }

    #[test]
    fn a_removed_prayer_keeps_only_its_id() {
        let mut notebook = Notebook::in_memory().unwrap();
        let prayer = notebook.add_prayer("Kept close", None, 10).unwrap();
        notebook.remove_prayer(&prayer.id, 20).unwrap();
        assert!(notebook.prayers().unwrap().is_empty());
        assert_eq!(row(&notebook, &prayer.id), (String::new(), true, true, 20));
        assert!(matches!(
            notebook.set_answered(&prayer.id, true, 30),
            Err(Error::PrayerNotFound(_))
        ));
    }

    #[test]
    fn a_prayer_is_changed_and_put_back_under_its_id() {
        let mut notebook = Notebook::in_memory().unwrap();
        let passage = Passage {
            book: "PHP".into(),
            chapter: 4,
            verse: 6,
            end_chapter: 4,
            end_verse: 6,
        };
        let prayer = notebook.add_prayer("Rain", Some(&passage), 10).unwrap();
        notebook.set_answered(&prayer.id, true, 15).unwrap();

        notebook
            .change_prayer(
                &prayer.id,
                " Rain for the farm ",
                Some(&passage),
                Some(15),
                20,
            )
            .unwrap();
        let changed = notebook.prayers().unwrap().remove(0);
        assert_eq!(changed.body, "Rain for the farm");
        assert_eq!((changed.created, changed.answered), (10, Some(15)));
        assert_eq!(
            row(&notebook, &prayer.id),
            ("Rain for the farm".into(), false, true, 20)
        );

        // Taken off and put back: the same row, as it was, changed once more.
        notebook.remove_prayer(&prayer.id, 30).unwrap();
        notebook
            .change_prayer(&prayer.id, &changed.body, Some(&passage), Some(15), 40)
            .unwrap();
        assert_eq!(
            notebook.prayers().unwrap(),
            [Prayer {
                updated: 40,
                ..changed
            }]
        );
        assert!(!row(&notebook, &prayer.id).1);

        assert!(matches!(
            notebook.change_prayer(&prayer.id, " ", None, None, 50),
            Err(Error::EmptyPrayer)
        ));
        assert!(matches!(
            notebook.change_prayer("nobody", "Words", None, None, 50),
            Err(Error::PrayerNotFound(_))
        ));
    }

    #[test]
    fn a_prayer_needs_words() {
        let mut notebook = Notebook::in_memory().unwrap();
        assert!(matches!(
            notebook.add_prayer(" \n ", None, 1),
            Err(Error::EmptyPrayer)
        ));
    }
}

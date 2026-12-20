//! The books of the Bible, identified by their three-character USFM codes.
//!
//! Book *names* are not stored here: they belong to each module, so a Swedish module can call
//! `GEN` "Första Moseboken". This table only fixes identity, grouping and canonical order.

use serde::{Deserialize, Serialize};

/// The part of the canon a book belongs to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BookGroup {
    /// The 39 books of the Hebrew Bible.
    OldTestament,
    /// The 27 books of the New Testament.
    NewTestament,
    /// Deuterocanonical books and the Apocrypha.
    Deuterocanon,
}

use BookGroup::{Deuterocanon, NewTestament, OldTestament};

/// Every book code we recognise, in canonical order within each group.
const BOOKS: &[(&str, BookGroup)] = &[
    ("GEN", OldTestament),
    ("EXO", OldTestament),
    ("LEV", OldTestament),
    ("NUM", OldTestament),
    ("DEU", OldTestament),
    ("JOS", OldTestament),
    ("JDG", OldTestament),
    ("RUT", OldTestament),
    ("1SA", OldTestament),
    ("2SA", OldTestament),
    ("1KI", OldTestament),
    ("2KI", OldTestament),
    ("1CH", OldTestament),
    ("2CH", OldTestament),
    ("EZR", OldTestament),
    ("NEH", OldTestament),
    ("EST", OldTestament),
    ("JOB", OldTestament),
    ("PSA", OldTestament),
    ("PRO", OldTestament),
    ("ECC", OldTestament),
    ("SNG", OldTestament),
    ("ISA", OldTestament),
    ("JER", OldTestament),
    ("LAM", OldTestament),
    ("EZK", OldTestament),
    ("DAN", OldTestament),
    ("HOS", OldTestament),
    ("JOL", OldTestament),
    ("AMO", OldTestament),
    ("OBA", OldTestament),
    ("JON", OldTestament),
    ("MIC", OldTestament),
    ("NAM", OldTestament),
    ("HAB", OldTestament),
    ("ZEP", OldTestament),
    ("HAG", OldTestament),
    ("ZEC", OldTestament),
    ("MAL", OldTestament),
    ("MAT", NewTestament),
    ("MRK", NewTestament),
    ("LUK", NewTestament),
    ("JHN", NewTestament),
    ("ACT", NewTestament),
    ("ROM", NewTestament),
    ("1CO", NewTestament),
    ("2CO", NewTestament),
    ("GAL", NewTestament),
    ("EPH", NewTestament),
    ("PHP", NewTestament),
    ("COL", NewTestament),
    ("1TH", NewTestament),
    ("2TH", NewTestament),
    ("1TI", NewTestament),
    ("2TI", NewTestament),
    ("TIT", NewTestament),
    ("PHM", NewTestament),
    ("HEB", NewTestament),
    ("JAS", NewTestament),
    ("1PE", NewTestament),
    ("2PE", NewTestament),
    ("1JN", NewTestament),
    ("2JN", NewTestament),
    ("3JN", NewTestament),
    ("JUD", NewTestament),
    ("REV", NewTestament),
    ("TOB", Deuterocanon),
    ("JDT", Deuterocanon),
    ("ESG", Deuterocanon),
    ("WIS", Deuterocanon),
    ("SIR", Deuterocanon),
    ("BAR", Deuterocanon),
    ("LJE", Deuterocanon),
    ("S3Y", Deuterocanon),
    ("SUS", Deuterocanon),
    ("BEL", Deuterocanon),
    ("1MA", Deuterocanon),
    ("2MA", Deuterocanon),
    ("3MA", Deuterocanon),
    ("4MA", Deuterocanon),
    ("1ES", Deuterocanon),
    ("2ES", Deuterocanon),
    ("MAN", Deuterocanon),
    ("PS2", Deuterocanon),
];

/// Where a book sits in the canon.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CanonEntry {
    /// The USFM book code, such as `JHN`.
    pub code: &'static str,
    /// The group the book belongs to.
    pub group: BookGroup,
    /// Zero-based position in canonical order: Old Testament, New Testament, then the rest.
    pub position: u16,
}

/// Looks up a book by its USFM code. Codes are matched exactly, in upper case.
pub fn lookup(code: &str) -> Option<CanonEntry> {
    BOOKS
        .iter()
        .zip(0u16..)
        .find(|((candidate, _), _)| *candidate == code)
        .map(|((code, group), position)| CanonEntry {
            code,
            group: *group,
            position,
        })
}

/// Every recognised book, in canonical order.
pub fn all() -> impl Iterator<Item = CanonEntry> {
    BOOKS
        .iter()
        .zip(0u16..)
        .map(|((code, group), position)| CanonEntry {
            code,
            group: *group,
            position,
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn has_the_protestant_canon() {
        let old = all().filter(|b| b.group == OldTestament).count();
        let new = all().filter(|b| b.group == NewTestament).count();
        assert_eq!((old, new), (39, 27));
    }

    #[test]
    fn codes_are_unique() {
        let mut codes: Vec<_> = all().map(|b| b.code).collect();
        codes.sort_unstable();
        codes.dedup();
        assert_eq!(codes.len(), BOOKS.len());
    }

    #[test]
    fn lookup_gives_group_and_order() {
        let genesis = lookup("GEN").unwrap();
        let john = lookup("JHN").unwrap();
        let tobit = lookup("TOB").unwrap();
        assert_eq!(genesis.position, 0);
        assert_eq!(john.group, NewTestament);
        assert!(genesis.position < john.position && john.position < tobit.position);
    }

    #[test]
    fn lookup_is_exact() {
        assert!(lookup("jhn").is_none());
        assert!(lookup("XYZ").is_none());
    }
}

//! Puts right the misprints of a digital text whose files are kept as they were published.

use std::ops::Range;
use std::path::Path;

use crate::Error;

/// Corrects USFM books (name and text) by the `corrections.tsv` in the folder they come from, if
/// there is one. See [`apply`].
pub(crate) fn from_dir(dir: &Path, sources: &mut [(String, String)]) -> Result<(), Error> {
    let file = dir.join("corrections.tsv");
    if !file.exists() {
        return Ok(());
    }
    let list =
        std::fs::read_to_string(&file).map_err(|source| Error::Read { path: file, source })?;
    apply(sources, &list)
}

/// Corrects USFM books by `list`: a line for each correction, with the verse, the
/// words as they stand and as they should be, a tab between them: `SIR 5:1<tab>set thy heart<tab>
/// set not thy heart`. Verse 0 is what stands before a chapter's first verse. Empty lines and
/// lines starting with `#` are skipped.
///
/// A verse is matched as one line, a space for each break in it. The words can have markers in
/// them, so a correction can also part two verses, or give back one that is missing.
///
/// The words must stand in the verse exactly once. So a newer copy of the text that has put a
/// misprint right itself, or changed the verse, stops the import instead of being spoilt by it.
fn apply(sources: &mut [(String, String)], list: &str) -> Result<(), Error> {
    for line in list.lines() {
        if line.trim().is_empty() || line.starts_with('#') {
            continue;
        }
        let damaged = || Error::Damaged(format!("the correction \"{line}\" does not fit the text"));
        let mut parts = line.split('\t');
        let (Some(at), Some(printed), Some(right), None) =
            (parts.next(), parts.next(), parts.next(), parts.next())
        else {
            return Err(damaged());
        };
        let (book, verse) = at.split_once(' ').ok_or_else(damaged)?;
        let (chapter, verse) = verse.split_once(':').ok_or_else(damaged)?;
        let source = sources
            .iter_mut()
            .map(|(_, source)| source)
            .find(|source| source.split_whitespace().take(2).eq(["\\id", book]))
            .ok_or_else(damaged)?;
        let place = find(source, chapter, verse).ok_or_else(damaged)?;
        // Not `split_whitespace`: a no-break space is part of the text.
        let words: Vec<&str> = source[place.clone()].split_ascii_whitespace().collect();
        let text = words.join(" ");
        if text.matches(printed).count() != 1 {
            return Err(damaged());
        }
        source.replace_range(place, &(text.replacen(printed, right, 1) + "\n"));
    }
    Ok(())
}

/// Where a verse is in a USFM book, its marker with it.
fn find(source: &str, chapter: &str, verse: &str) -> Option<Range<usize>> {
    let numbered = |within: Range<usize>, marker: &str, number: &str| {
        let text = &source[within.clone()];
        let mut starts = text.match_indices(marker).map(|(at, _)| at);
        let is = |at: &usize| text[at + marker.len()..].split_whitespace().next() == Some(number);
        let start = starts.by_ref().find(is)?;
        let end = starts.next().unwrap_or(text.len());
        Some(within.start + start..within.start + end)
    };
    let chapter = numbered(0..source.len(), "\\c ", chapter)?;
    if verse == "0" {
        let first = source[chapter.clone()].find("\\v ")?;
        return Some(chapter.start..chapter.start + first);
    }
    numbered(chapter, "\\v ", verse)
}

#[cfg(test)]
#[allow(
    clippy::unwrap_used,
    reason = "a test should stop at the first failure"
)]
mod tests {
    use super::*;

    fn books() -> Vec<(String, String)> {
        vec![
            (
                "41.usfm".into(),
                "\\id TOB\n\\c 1\n\\v 1 Set thy heart.".into(),
            ),
            (
                "46.usfm".into(),
                "\\id SIR A05\n\\c 1\n\\p A prologue.\n\\p\n\\v 1 Set thy heart.\n\\v 11 One.\n\
                 \\c 5\n\\v 1 Set thy heart upon thy goods."
                    .into(),
            ),
        ]
    }

    #[test]
    fn a_misprint_is_put_right_in_its_verse_alone() {
        let mut sources = books();
        let list =
            "# Why\n\nSIR 5:1\tSet thy\tSet not thy\nSIR 1:0\tA pro\tThe pro\nSIR 1:1\tthy\tmy\n";
        apply(&mut sources, list).unwrap();
        assert_eq!(sources[0], books()[0]);
        assert_eq!(
            sources[1].1,
            "\\id SIR A05\n\\c 1 \\p The prologue. \\p\n\\v 1 Set my heart.\n\\v 11 One.\n\
             \\c 5\n\\v 1 Set not thy heart upon thy goods.\n"
        );
    }

    #[test]
    fn a_verse_can_be_parted_and_corrected_again() {
        let mut sources = vec![(
            "WIS".into(),
            "\\id WIS\n\\c 1\n\\v 1 One,\n\\p\nand two.\n\\c 2\n\\v 1 Three.\n".into(),
        )];
        let list = "WIS 1:1\tOne, \\p and\tOne, \\v 2 and\nWIS 1:2\ttwo\t2\n";
        apply(&mut sources, list).unwrap();
        assert_eq!(
            sources[0].1,
            "\\id WIS\n\\c 1\n\\v 1 One, \\v 2 and 2.\n\\c 2\n\\v 1 Three.\n"
        );
    }

    #[test]
    fn a_correction_that_does_not_fit_stops_the_import() {
        for line in [
            "SIR 5:1\tSet not thy\tSet thy",
            "SIR 5:1\tthy\tmy",
            "SIR 5:2\tSet\tPut",
            "WIS 5:1\tSet\tPut",
            "SIR 5:1\tSet",
        ] {
            let error = apply(&mut books(), line).unwrap_err().to_string();
            assert!(error.contains(line), "{error}");
        }
    }
}

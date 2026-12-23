//! Puts right the misprints of a digital text whose files are kept as they were published.

use std::ops::Range;

use crate::Error;

/// Corrects USFM books (name and text) by `list`: a line for each correction, with the verse, the
/// words as they stand and as they should be, a tab between them: `SIR 5:1<tab>set thy heart<tab>
/// set not thy heart`. Verse 0 is what stands before a chapter's first verse. Empty lines and
/// lines starting with `#` are skipped.
///
/// The words must stand in the verse exactly once. So a newer copy of the text that has put a
/// misprint right itself, or changed the verse, stops the import instead of being spoilt by it.
pub(crate) fn apply(sources: &mut [(String, String)], list: &str) -> Result<(), Error> {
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
        let mut found = source[place.clone()].match_indices(printed);
        let (Some((start, _)), None) = (found.next(), found.next()) else {
            return Err(damaged());
        };
        let start = place.start + start;
        source.replace_range(start..start + printed.len(), right);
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
            "\\id SIR A05\n\\c 1\n\\p The prologue.\n\\p\n\\v 1 Set my heart.\n\\v 11 One.\n\
             \\c 5\n\\v 1 Set not thy heart upon thy goods."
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

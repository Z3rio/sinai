//! The verse for every day of the year in every Bible of a folder of modules, as one JSON file.
//! It is what the widgets show, the iPhone's (`apps/desktop/src-tauri/ios/Widgets`) and Android's
//! (`apps/desktop/src-tauri/android`, `VerseWidget.kt`): a widget cannot open a module, so the
//! words are looked up here, when the app is built.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use anyhow::{Context, Result, ensure};
use bible_core::content::{Reference, plain_text};
use bible_core::module::{Book, Kind, Module, kind_of};
use bible_core::numbering::Counting;
use serde::Serialize;

use crate::pages::{chapter_book, colour, slug};

/// The days of each month, with the 29th of February: the list has a verse for every one.
const DAYS: [u8; 12] = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/// What the widgets read.
#[derive(Serialize)]
struct Widget {
    /// The Bibles, in the order the widget offers them.
    translations: Vec<Translation>,
    /// A day is named `12-24`.
    days: BTreeMap<String, Day>,
}

#[derive(Serialize)]
struct Translation {
    id: String,
    name: String,
    language: String,
}

#[derive(Serialize)]
struct Day {
    /// The colour of the part of the Bible the verse is from, as `sections.ts` gives it.
    hue: f64,
    chroma: f64,
    /// The verse in each translation that has it, by the translation's id.
    verses: BTreeMap<String, Verse>,
}

#[derive(Serialize)]
struct Verse {
    /// The place as the translation names and numbers it: `Psalm 23:1–2`.
    reference: String,
    text: String,
    /// Where a press on the widget opens the app: the verse's address on the web, after
    /// `/read/` (`kjv/psalms/23#v1`), at the first verse of a passage.
    address: String,
}

/// One translation, with what is needed to find a verse of the list in it.
struct Bible {
    module: Module,
    books: Vec<Book>,
    counting: Counting,
}

/// Writes the widgets' verses from the app's list (`apps/desktop/src/data/daily.json`: a verse to
/// a day, the day named `12-24`) and says what was written.
pub fn write(verses: &Path, modules: &Path, out: &Path) -> Result<()> {
    let list = fs::read_to_string(verses)
        .with_context(|| format!("could not read {}", verses.display()))?;
    let widget = build(&list, modules)?;
    fs::write(out, serde_json::to_string(&widget)?)
        .with_context(|| format!("could not write {}", out.display()))?;
    println!(
        "Widget: {} days in {} translations, in {}.",
        widget.days.len(),
        widget.translations.len(),
        out.display()
    );
    Ok(())
}

fn build(list: &str, modules: &Path) -> Result<Widget> {
    let listed: BTreeMap<String, String> =
        serde_json::from_str(list).context("the list is not a verse to a day")?;
    let every = DAYS
        .iter()
        .zip(1..)
        .flat_map(|(&days, month)| (1..=days).map(move |day| format!("{month:02}-{day:02}")));
    ensure!(
        listed.keys().cloned().eq(every),
        "the list does not have a verse for every day of the year, and only those"
    );

    let mut files: Vec<_> = fs::read_dir(modules)
        .with_context(|| format!("could not read {}", modules.display()))?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| path.extension().is_some_and(|ending| ending == "sqlite"))
        .filter(|path| matches!(kind_of(path), Ok(Kind::Bible)))
        .collect();
    files.sort();
    let opened = files
        .iter()
        .map(|path| {
            Module::open(path).with_context(|| format!("could not open {}", path.display()))
        })
        .collect::<Result<Vec<_>>>()?;
    ensure!(!opened.is_empty(), "{} has no Bible", modules.display());

    // The list counts verses as the King James Version does. Without it, all count alike.
    let kjv = opened.iter().find(|module| module.info().id == "kjv");
    let mut known = Vec::new();
    for module in &opened {
        let counting = match kjv {
            Some(kjv) => Counting::of(module, kjv)?,
            None => Counting::default(),
        };
        known.push((module.books()?, counting));
    }
    let bibles: Vec<Bible> = opened
        .into_iter()
        .zip(known)
        .map(|(module, (books, counting))| Bible {
            module,
            books,
            counting,
        })
        .collect();

    let mut days = BTreeMap::new();
    for (day, written) in listed {
        let passage: Reference = written.parse().map_err(anyhow::Error::msg)?;
        let mut verses = BTreeMap::new();
        for bible in &bibles {
            if let Some(verse) = verse_in(bible, &passage)? {
                verses.insert(bible.module.info().id.clone(), verse);
            }
        }
        ensure!(!verses.is_empty(), "no translation has {written}");
        let (hue, chroma) = colour(&passage.book);
        days.insert(
            day,
            Day {
                hue: hue.parse()?,
                chroma: chroma.parse()?,
                verses,
            },
        );
    }
    Ok(Widget {
        translations: bibles
            .iter()
            .map(|bible| {
                let info = bible.module.info();
                Translation {
                    id: info.id.clone(),
                    name: info.name.clone(),
                    language: info.language.clone(),
                }
            })
            .collect(),
        days,
    })
}

/// A passage of the list in one translation, as Today shows it: nothing where the translation
/// leaves a verse out, or counts so that the passage ends in another chapter.
fn verse_in(bible: &Bible, passage: &Reference) -> Result<Option<Verse>> {
    let own = |chapter, verse| bible.counting.own(&passage.book, (chapter, verse));
    let (Some(from), Some(to), Some(book)) = (
        own(passage.chapter, passage.verse),
        own(passage.end_chapter, passage.end_verse),
        bible.books.iter().find(|book| book.code == passage.book),
    ) else {
        return Ok(None);
    };
    if from.0 != to.0 {
        return Ok(None);
    }
    let mut words = Vec::new();
    for verse in from.1..=to.1 {
        match bible.module.verse(&passage.book, from.0, verse) {
            Ok(nodes) => words.push(plain_text(&nodes)),
            Err(bible_core::Error::VerseNotFound { .. }) => return Ok(None),
            Err(error) => return Err(error.into()),
        }
    }
    let text = words.join(" ").trim().to_owned();
    if text.is_empty() {
        return Ok(None);
    }
    let place = if from.1 == to.1 {
        format!("{}:{}", from.0, from.1)
    } else {
        format!("{}:{}\u{2013}{}", from.0, from.1, to.1)
    };
    Ok(Some(Verse {
        reference: format!("{} {place}", chapter_book(&book.name)),
        text,
        address: format!(
            "{}/{}/{}#v{}",
            bible.module.info().id,
            slug(&book.name),
            from.0,
            from.1
        ),
    }))
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, reason = "a test fails by panicking")]

    use bible_core::content::Node;
    use bible_core::module::{ModuleInfo, ModuleWriter};
    use tempfile::TempDir;

    use super::*;

    fn bible(folder: &Path, id: &str, language: &str, psalm: &[&str]) {
        let info = ModuleInfo {
            id: id.into(),
            name: id.to_uppercase(),
            abbreviation: id.to_uppercase(),
            language: language.into(),
            license: "Public Domain".into(),
            source: None,
        };
        let mut written =
            ModuleWriter::create(&folder.join(format!("{id}.sqlite")), &info).unwrap();
        written.add_book("PSA", "Psalms").unwrap();
        for (at, words) in psalm.iter().enumerate() {
            let verse = u16::try_from(at + 1).unwrap();
            written
                .add_verse("PSA", 23, verse, &[Node::line(1), Node::text(*words)])
                .unwrap();
        }
        written.finish().unwrap();
    }

    /// A year of the same verses.
    fn list(reference: &str) -> String {
        let days: BTreeMap<String, &str> = DAYS
            .iter()
            .zip(1..)
            .flat_map(|(&days, month)| (1..=days).map(move |day| format!("{month:02}-{day:02}")))
            .map(|day| (day, reference))
            .collect();
        serde_json::to_string(&days).unwrap()
    }

    #[test]
    fn every_day_has_its_verse_in_each_translation_as_it_counts_them() {
        let dir = TempDir::new().unwrap();
        bible(
            dir.path(),
            "kjv",
            "en",
            &["The LORD is my shepherd;", "I shall not want."],
        );
        // Counts the psalm's title as its first verse.
        bible(
            dir.path(),
            "titled",
            "sv",
            &[
                "En psalm av David.",
                "HERREN är min herde,",
                "mig skall intet fattas.",
            ],
        );

        let widget = build(&list("PSA 23:1-2"), dir.path()).unwrap();
        let ids: Vec<&str> = widget
            .translations
            .iter()
            .map(|one| one.id.as_str())
            .collect();
        assert_eq!(ids, ["kjv", "titled"]);
        assert_eq!(widget.days.len(), 366);

        let day = &widget.days["02-29"];
        assert_eq!((day.hue, day.chroma), (305.0, 0.12));
        assert_eq!(day.verses["kjv"].reference, "Psalm 23:1\u{2013}2");
        assert_eq!(
            day.verses["kjv"].text,
            "The LORD is my shepherd; I shall not want."
        );
        assert_eq!(day.verses["titled"].reference, "Psalm 23:2\u{2013}3");
        assert_eq!(
            day.verses["titled"].text,
            "HERREN är min herde, mig skall intet fattas."
        );
        // A press opens the first verse, at its address in that translation.
        assert_eq!(day.verses["kjv"].address, "kjv/psalms/23#v1");
        assert_eq!(day.verses["titled"].address, "titled/psalms/23#v2");
    }

    #[test]
    fn a_translation_without_the_verse_is_left_out_and_a_day_without_any_is_an_error() {
        let dir = TempDir::new().unwrap();
        bible(
            dir.path(),
            "kjv",
            "en",
            &["The LORD is my shepherd;", "I shall not want."],
        );
        bible(dir.path(), "short", "en", &["The LORD is my shepherd;"]);

        let widget = build(&list("PSA 23:2"), dir.path()).unwrap();
        assert_eq!(
            widget.days["01-01"].verses.keys().collect::<Vec<_>>(),
            ["kjv"]
        );
        assert_eq!(widget.days["01-01"].verses["kjv"].reference, "Psalm 23:2");

        assert!(build(&list("PSA 23:9"), dir.path()).is_err());
        assert!(build("{\"01-01\": \"PSA 23:1\"}", dir.path()).is_err());
    }
}

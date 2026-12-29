//! The holders and answers, with the modules the app bundles (`pnpm modules` makes them).

#![allow(
    clippy::unwrap_used,
    reason = "a test should stop at the first thing that is not as expected"
)]

use std::path::{Path, PathBuf};

use bible_core::content::{HeadingKind, Node};
use bible_core::module::{Chapter, Module};
use bible_core::numbering::Counting;
use tempfile::TempDir;

use crate::answers::verse_in_translations;
use crate::*;

/// The modules the desktop app bundles.
fn bundled() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../apps/desktop/src-tauri/resources/modules")
}

#[test]
fn a_missing_module_becomes_an_error_for_every_command() {
    let library = Library::open(Path::new("does/not/exist"), None);
    let error = library.active().err();
    assert!(error.is_some_and(|message| message.contains("was found")));
}

#[test]
fn notes_open_in_a_new_folder_and_a_broken_notebook_is_reported() {
    // Named first, so it is removed last: after the notebooks in it are closed, pass or fail.
    let scratch = TempDir::new().unwrap();
    let dir = scratch.path();
    let notes = Notes::open(&dir.join("nested"));
    assert!(notes.notebook().is_ok());
    std::fs::create_dir_all(dir.join("broken")).ok();
    std::fs::write(
        dir.join("broken").join(NOTEBOOK_FILE),
        "not a database at all",
    )
    .ok();
    let broken = Notes::open(&dir.join("broken"));
    assert!(
        broken
            .notebook()
            .err()
            .is_some_and(|message| message.contains("could not be opened"))
    );
}

#[test]
fn the_people_and_places_open_beside_the_translations_and_are_not_one() {
    let folder = bundled();
    let people = PeoplePlaces::open(&folder.join(PEOPLE_PLACES_FILE));
    let study = people.study().unwrap();
    let named = study.chapter("MAT", 1).unwrap();
    assert!(
        named
            .iter()
            .any(|m| m.verse == 16 && m.id == "Joseph@Mat.1.16-Jhn")
    );
    // Every place with a point is on the map, Jerusalem among the most named.
    let places = study.places_on_map().unwrap();
    assert!(places.len() > 900);
    assert!(
        places
            .iter()
            .take(10)
            .any(|place| place.name == "Jerusalem")
    );
    drop(study);

    // Opened as translations, the folder leaves them out.
    let library = Library::open(&folder, None);
    let ids: Vec<String> = library
        .modules()
        .unwrap()
        .iter()
        .map(|open| open.info.id.clone())
        .collect();
    assert!(!ids.iter().any(|id| id == "people-places"));

    let missing = PeoplePlaces::open(Path::new("does/not/exist.sqlite"));
    assert!(missing.study().is_err());
}

#[test]
fn the_names_in_svenska_1917_are_found_by_its_own_words() {
    let folder = bundled();
    let people = PeoplePlaces::open(&folder.join(PEOPLE_PLACES_FILE));
    let library = Library::open(&folder, None);
    let open = library.open_or_active(Some("swe1917")).unwrap();
    let names = open.names(&people, library.counting(&open)).unwrap();
    // Its Daniel 4:5 is the KJV's 4:8.
    let has = |word: &str, verse: u16| {
        let mut words = names.chapter("DAN", 4).iter();
        words.any(|named| named.word == word && named.verse == verse)
    };
    assert!(has("Daniel", 5) && has("Beltesassar", 5));
    let john = names.chapter("JHN", 11);
    let at = |verse: u16, word: &str| {
        john.iter()
            .find(|named| named.verse == verse && named.word == word)
            .map(|named| named.id.as_str())
    };
    assert_eq!(at(1, "Lasarus"), Some("Lazarus@Jhn.11.1-"));
    assert_eq!(at(1, "Betania"), Some("Bethany@Mat.21.17-Jhn"));
    assert_eq!(at(5, "Jesus"), Some("Jesus@Isa.7.14-Rev"));
    let (all, found) = names.found();
    // About 97 %: peoples, which Swedish writes in small letters, included.
    assert!(found * 25 > all * 24, "found {found} of {all}");

    let missing = PeoplePlaces::open(Path::new("does/not/exist.sqlite"));
    let open = Open::read(&folder.join("swe1917.sqlite"), false).unwrap();
    assert!(open.names(&missing, &Counting::default()).is_err());
}

#[test]
fn a_file_that_is_not_a_module_becomes_an_error() {
    let file = Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml");
    let library = Library::open_files(&[(file, false)], Path::new("."));
    let error = library.active().err();
    assert!(error.is_some_and(|message| message.contains("could not be opened")));
}

#[test]
fn the_bundled_translations_have_every_plan() {
    let folder = bundled();
    for file in ["kjv.sqlite", "bsb.sqlite", "swe1917.sqlite"] {
        let library = Library::open_files(&[(folder.join(file), false)], &folder);
        let lengths = library
            .active()
            .unwrap()
            .module()
            .chapter_lengths()
            .unwrap();
        let plans = bible_core::plans::plans(&lengths);
        let summary: Vec<(&str, usize, usize)> = plans
            .iter()
            .map(|plan| {
                let chapters = plan.days.iter().map(Vec::len).sum();
                (plan.id.as_str(), plan.days.len(), chapters)
            })
            .collect();
        assert_eq!(
            summary,
            [
                ("first-steps-30", 30, 30),
                ("bible-year-mixed", 365, 1189),
                ("bible-year-story", 365, 1189),
                ("bible-year", 365, 1189),
                ("new-testament-90-mixed", 90, 260),
                ("new-testament-90", 90, 260),
                ("gospels-30", 30, 89),
                ("psalms-proverbs-31", 31, 181)
            ],
            "{file}"
        );
        for plan in &plans {
            assert!(plan.days.iter().all(|day| !day.is_empty()), "{file}");
        }
    }
}

/// How the days of a plan made for so many minutes really come out, counted as the interface
/// counts a chapter's minutes.
#[test]
fn a_day_of_minutes_keeps_to_the_time_in_the_bundled_translations() {
    let folder = bundled();
    for file in ["kjv.sqlite", "bsb.sqlite", "swe1917.sqlite"] {
        let library = Library::open_files(&[(folder.join(file), false)], &folder);
        let open = library.active().unwrap();
        let lengths = open.module().chapter_lengths().unwrap();
        let words = open.words().unwrap();
        assert_eq!(words.len(), lengths.len(), "{file}");
        let counted: std::collections::HashMap<(&str, u16), u32> = lengths
            .iter()
            .zip(words)
            .map(|(length, &words)| ((length.book.as_str(), length.chapter), words))
            .collect();
        let own = bible_core::plans::plans(&lengths);
        for minutes in [5u16, 10, 15, 20, 30] {
            let plans = bible_core::plans::plans_for(&lengths, words, minutes);
            assert_eq!(plans.len(), own.len(), "{file}");
            for (plan, own) in plans.iter().zip(&own) {
                let said = format!("{file}: {} at {minutes} minutes", plan.id);
                // The same chapters as the plan at its own length, and no day without one.
                let chapters = |plan: &bible_core::plans::Plan| -> usize {
                    plan.days.iter().map(Vec::len).sum()
                };
                assert_eq!(chapters(plan), chapters(own), "{said}");
                assert!(plan.days.iter().all(|day| !day.is_empty()), "{said}");

                // Of the days of several chapters, no more than one in three pass the time
                // (one in eight through the whole Bible; a month of psalms is less even), and
                // none by half. A day of one chapter is as long as its chapter.
                let room = u32::from(minutes) * bible_core::plans::WORDS_A_MINUTE;
                let several: Vec<u32> = plan
                    .days
                    .iter()
                    .filter(|day| day.len() > 1)
                    .map(|day| {
                        day.iter()
                            .map(|at| counted[&(at.book.as_str(), at.chapter)])
                            .sum()
                    })
                    .collect();
                let over = several.iter().filter(|&&words| words > room).count();
                assert!(
                    over * 3 <= several.len(),
                    "{said}: {over} of {} days",
                    several.len()
                );
                assert!(several.iter().all(|&words| words * 2 < room * 3), "{said}");
            }
        }
    }
}

#[test]
fn commentaries_are_not_offered_as_translations() {
    let folder = bundled();
    let library = Library::open(&folder, None);
    let ids: Vec<String> = library
        .modules()
        .unwrap()
        .iter()
        .map(|open| open.info.id.clone())
        .collect();
    assert_eq!(ids, ["bsb", "kjv", "swe1917"]);
    assert_eq!(library.active().unwrap().info.id, "kjv");

    let commentaries = Commentaries::open(&folder);
    let ids: Vec<&str> = commentaries
        .0
        .iter()
        .map(|(info, _)| info.id.as_str())
        .collect();
    assert_eq!(ids, ["jfb", "mhcc"]);
    let on_genesis = commentaries
        .get("mhcc")
        .unwrap()
        .covering("GEN", 1, 1)
        .unwrap();
    assert_eq!(on_genesis.len(), 1);
    assert!(commentaries.get("kjv").is_err());
}

#[test]
fn the_bundled_cross_references_open_and_point_into_the_kjv() {
    let folder = bundled();
    let Links(Some((info, links))) = Links::open(&folder) else {
        panic!("no cross-references among the bundled modules");
    };
    assert_eq!(info.id, "cross-references");
    let links = links.lock().unwrap();
    let kjv = Module::open(&folder.join("kjv.sqlite")).unwrap();
    let in_genesis = links.chapter("GEN", 1).unwrap();
    assert!(
        in_genesis.len() > 300,
        "{} links from Genesis 1",
        in_genesis.len()
    );
    for link in &in_genesis {
        let to = &link.to;
        assert!(
            kjv.chapter(&to.book, to.chapter)
                .unwrap()
                .verses
                .iter()
                .any(|verse| verse.number == to.verse),
            "{to} is not in the KJV"
        );
    }
}

#[test]
fn the_kjv_takes_the_bsbs_headings_and_svenska_1917_does_not() {
    let folder = bundled();
    let library = Library::open(&folder, None);
    let sections = |chapter: &Chapter| -> Vec<(u16, String)> {
        chapter
            .verses
            .iter()
            .flat_map(|verse| {
                verse.nodes.iter().filter_map(move |node| match node {
                    Node::Heading(heading) if heading.heading == HeadingKind::Section => {
                        Some((verse.number, heading.text.clone()))
                    }
                    _ => None,
                })
            })
            .collect()
    };
    let kjv = library.chapter("MAT", 4, Some("kjv")).unwrap();
    let bsb = library.chapter("MAT", 4, Some("bsb")).unwrap();
    assert!(sections(&kjv).contains(&(18, "The First Disciples".into())));
    assert_eq!(sections(&kjv), sections(&bsb));
    // Psalm 119 keeps the KJV's own headings, its Hebrew letters.
    let psalm = library.chapter("PSA", 119, Some("kjv")).unwrap();
    assert_eq!(sections(&psalm)[0].1, "א ALEPH.");
    let swedish = library.chapter("MAT", 4, Some("swe1917")).unwrap();
    assert!(sections(&swedish).is_empty());

    // The web opens with one translation and takes the others in after: the KJV has them alone.
    let alone = Library::open_files(&[(folder.join("kjv.sqlite"), false)], &folder);
    assert_eq!(alone.chapter("MAT", 4, None).unwrap(), kjv);
    assert!(alone.chapter("MAT", 4, Some("bsb")).is_err());
    alone.add(&folder.join("bsb.sqlite"), false).unwrap();
    assert_eq!(alone.chapter("MAT", 4, Some("bsb")).unwrap(), bsb);
}

#[test]
fn a_verse_is_found_in_every_translation_by_its_own_number() {
    let library = Library::open(&bundled(), None);
    let there = |book: &str, chapter, verse, from: &str| -> Vec<(String, u16, u16, String)> {
        verse_in_translations(&library, book, chapter, verse, Some(from))
            .unwrap()
            .into_iter()
            .inspect(|found| assert!(found.sure, "{found:?}"))
            .map(|found| {
                let start = found.text.unwrap_or_default().chars().take(21).collect();
                (found.module, found.chapter, found.verse, start)
            })
            .collect()
    };
    let row = |module: &str, chapter, verse, text: &str| {
        (module.to_owned(), chapter, verse, text.to_owned())
    };
    // Svenska 1917 counts the psalm's title, which is long, as two verses.
    let mercy = [
        row("bsb", 51, 1, "Have mercy on me, O G"),
        row("kjv", 51, 1, "Have mercy upon me, O"),
        row("swe1917", 51, 3, "Gud, var mig nådig ef"),
    ];
    assert_eq!(there("PSA", 51, 1, "kjv"), mercy);
    assert_eq!(there("PSA", 51, 3, "swe1917"), mercy);
    // Jonah is swallowed at the end of a chapter or at the start of the next.
    let fish = there("JON", 2, 1, "swe1917");
    assert_eq!((fish[1].1, fish[1].2), (1, 17));
    // Later texts leave John 5:4 out, and only some translations have Tobit.
    let angel = there("JHN", 5, 4, "kjv");
    assert!(angel[0].3.is_empty() && !angel[1].3.is_empty() && angel[2].3.is_empty());
    let tobit: Vec<String> = there("TOB", 1, 1, "kjv")
        .into_iter()
        .map(|found| found.0)
        .collect();
    assert_eq!(tobit, ["kjv", "swe1917"]);
}

#[test]
fn the_bundled_themes_lead_from_a_verse_and_to_it() {
    let folder = bundled();
    let themes = Themes::open(&folder);
    let Some((info, topics)) = themes.index() else {
        panic!("no topical index among the bundled modules");
    };
    assert_eq!(info.id, "nave");
    assert!(topics.names().unwrap().len() > 5000);
    // John 3:16 is on the love of God, and the theme leads back to it.
    let john = topics.chapter("JHN", 3).unwrap();
    let love = john
        .iter()
        .find(|at| at.verse <= 16 && 16 <= at.end_verse && at.topic == "God")
        .unwrap();
    assert_eq!(love.about, "Love of");
    let god = topics.topic("God").unwrap().unwrap();
    assert!(god.lines.iter().any(|line| {
        line.text() == "Love of"
            && line
                .passages
                .iter()
                .any(|at| at.book == "JHN" && at.chapter == 3 && at.verse <= 16)
    }));
}

#[test]
fn the_bundled_lexicon_explains_the_words_of_the_kjv() {
    let folder = bundled();
    let Words(Some((info, lexicon))) = Words::open(&folder) else {
        panic!("no lexicon among the bundled modules");
    };
    assert_eq!(info.id, "strongs");
    let lexicon = lexicon.lock().unwrap();
    let kjv = Module::open(&folder.join("kjv.sqlite")).unwrap();
    // Every word of John 1:1 that carries a number has an entry; "Word" is logos.
    let numbers: Vec<String> = kjv
        .verse("JHN", 1, 1)
        .unwrap()
        .into_iter()
        .filter_map(|node| match node {
            Node::Text(text) => Some(text.strong),
            _ => None,
        })
        .flatten()
        .collect();
    assert!(numbers.len() > 10, "{numbers:?}");
    let entries = lexicon.entries(numbers.iter().map(String::as_str)).unwrap();
    assert!(
        numbers
            .iter()
            .all(|number| entries.iter().any(|entry| &entry.strong == number))
    );
    let word = entries
        .iter()
        .find(|entry| entry.strong == "G3056")
        .unwrap();
    // As Strong's Greek writes it, with the accent of the extended Greek letters.
    assert_eq!(word.lemma, "\u{3bb}\u{1f79}\u{3b3}\u{3bf}\u{3c2}");
    // And Beth-el is found where Jacob named it.
    let bethel = kjv.uses_of("H1008").unwrap();
    assert!(bethel.iter().any(|at| {
        (at.book.as_str(), at.chapter, at.verse) == ("GEN", 28, 19) && at.words == ["Beth-el"]
    }));
    assert!(bethel.len() > 50, "{} verses", bethel.len());
}

#[test]
fn a_chapter_guide_follows_the_language_and_falls_back_to_english() {
    let folder = bundled();
    let guides = ChapterGuides::open(&folder);
    let languages: Vec<&str> = guides
        .0
        .iter()
        .map(|(info, _)| info.language.as_str())
        .collect();
    assert_eq!(languages, ["en", "sv"]);

    let language = |book: &str, chapter: u16, wanted: &str| {
        guides
            .find(book, chapter, wanted)
            .unwrap()
            .map(|(info, _)| info.language)
    };
    // Every chapter of Mark has a guide, in English and in Swedish.
    for chapter in 1..=16 {
        assert_eq!(language("MRK", chapter, "en").as_deref(), Some("en"));
        assert_eq!(language("MRK", chapter, "sv").as_deref(), Some("sv"));
    }
    assert_eq!(language("MRK", 1, "sv-FI").as_deref(), Some("sv"));
    assert_eq!(language("MRK", 1, "de").as_deref(), Some("en"));
    assert_eq!(language("MRK", 17, "en"), None);
    assert_eq!(language("JHN", 3, "sv").as_deref(), Some("sv"));
    // The Apocrypha has guides in English only, and a Swedish Bible is not given those: it numbers
    // some of the verses its own way.
    assert_eq!(language("TOB", 1, "en").as_deref(), Some("en"));
    assert_eq!(language("ESG", 10, "en").as_deref(), Some("en"));
    assert_eq!(language("TOB", 1, "sv"), None);

    // Guides are not offered as translations or commentaries.
    let library = Library::open(&folder, None);
    assert!(
        library
            .modules()
            .unwrap()
            .iter()
            .all(|open| !open.info.id.starts_with("guide"))
    );
    let commentaries = Commentaries::open(&folder);
    let outline = commentaries.get("mhcc").unwrap().outline("MRK", 5).unwrap();
    assert_eq!(outline.map(|parts| parts.len()), Some(3));
}

#[test]
fn opens_each_translation_once_and_switches_between_them() {
    let folder = bundled();
    let kjv = folder.join("kjv.sqlite");
    let library = Library::open_files(
        &[
            (kjv.clone(), false),
            (folder.join("swe1917.sqlite"), false),
            (kjv, true),
        ],
        &folder,
    );
    let ids: Vec<String> = library
        .modules()
        .unwrap()
        .iter()
        .map(|open| open.info.id.clone())
        .collect();
    assert_eq!(ids, ["kjv", "swe1917"]);

    library.choose("swe1917").unwrap();
    assert_eq!(library.active().unwrap().info.language, "sv");
    assert!(library.choose("nothing").is_err());
    assert_eq!(library.active().unwrap().info.id, "swe1917");

    // Another translation can be read without making it the one being read.
    let books = library
        .open_or_active(Some("kjv"))
        .unwrap()
        .module()
        .books()
        .unwrap();
    assert_eq!(
        books.first().map(|book| book.name.as_str()),
        Some("Genesis")
    );
    assert!(library.open_or_active(Some("nothing")).is_err());
    assert_eq!(library.active().unwrap().info.id, "swe1917");
}

/// The time for a day: none until it is said, then kept, and the plans are made for it.
#[test]
fn the_time_for_a_day_is_kept_and_the_plans_are_made_for_it() {
    let dir = TempDir::new().unwrap();
    let folder = bundled();
    let service = Service::open(Ok(&folder), None, Notes::open(dir.path()));
    let call =
        |command: &str, args: serde_json::Value| service.call(command, &args, 1_000).unwrap();

    let year = |plans: &Value| {
        let plans = plans.as_array().unwrap().iter();
        let plan = plans.clone().find(|plan| plan["id"] == "bible-year");
        plan.unwrap()["days"].as_array().unwrap().len()
    };
    assert_eq!(
        call("day_minutes", serde_json::json!({})).unwrap(),
        Value::Null
    );
    let own = call("reading_plans", serde_json::json!({})).unwrap();
    assert_eq!(year(&own), 365);
    call(
        "set_day_minutes",
        serde_json::json!({ "minutes": 30, "start": null }),
    )
    .unwrap();
    assert_eq!(call("day_minutes", serde_json::json!({})).unwrap(), 30);
    let quicker = call("reading_plans", serde_json::json!({ "minutes": 30 })).unwrap();
    assert!(year(&quicker) < 200, "{} days", year(&quicker));
    assert_eq!(
        call("reading_plans", serde_json::json!({ "minutes": null })).unwrap(),
        own
    );
    // With a plan followed, its first day moves along with the time.
    call(
        "start_plan",
        serde_json::json!({ "plan": "bible-year", "start": "2026-12-20" }),
    )
    .unwrap();
    call(
        "set_day_minutes",
        serde_json::json!({ "minutes": 10, "start": "2026-12-24" }),
    )
    .unwrap();
    let followed = call("followed_plan", serde_json::json!({})).unwrap();
    assert_eq!(followed["start"], "2026-12-24");
    call("set_day_minutes", serde_json::json!({ "minutes": null })).unwrap();
    assert_eq!(
        call("day_minutes", serde_json::json!({})).unwrap(),
        Value::Null
    );
}

#[test]
fn the_service_answers_by_name_with_the_arguments_the_interface_sends() {
    let dir = TempDir::new().unwrap();
    let folder = bundled();
    let service = Service::open(Ok(&folder), None, Notes::open(dir.path()));
    let call =
        |command: &str, args: serde_json::Value| service.call(command, &args, 1_000).unwrap();

    let chapter = call(
        "get_chapter",
        serde_json::json!({ "book": "JHN", "chapter": 3, "module": "kjv" }),
    )
    .unwrap();
    assert_eq!(chapter["book"], "JHN");
    assert!(chapter["verses"].as_array().unwrap().len() > 30);

    // An argument left out is none.
    let books = call("list_books", serde_json::json!({})).unwrap();
    assert!(
        books
            .as_array()
            .unwrap()
            .iter()
            .any(|book| book["code"] == "REV")
    );

    // A write takes the time it is given.
    call(
        "set_read",
        serde_json::json!({ "book": "JHN", "chapter": 3, "read": true }),
    )
    .unwrap();
    let read = call("read_chapters", serde_json::json!({})).unwrap();
    assert_eq!(read[0]["book"], "JHN");
    assert_eq!(read[0]["read"], 1_000);

    // A film watched is a mark of its own, beside the chapter read.
    call(
        "set_watched",
        serde_json::json!({ "book": "GEN", "chapter": 1 }),
    )
    .unwrap();
    let watched = call("watched_chapters", serde_json::json!({})).unwrap();
    assert_eq!(watched[0]["book"], "GEN");
    assert_eq!(watched[0]["watched"], 1_000);
    assert_eq!(call("read_chapters", serde_json::json!({})).unwrap(), read);

    // So is a question read on Learn.
    call(
        "set_learned",
        serde_json::json!({ "question": "hell", "learned": true }),
    )
    .unwrap();
    assert_eq!(
        call("learned_questions", serde_json::json!({})).unwrap(),
        serde_json::json!([{ "question": "hell", "learned": 1_000 }])
    );

    // Verses by heart and prayers take the reader's own date where they need one.
    let psalm = serde_json::json!({
        "book": "PSA", "chapter": 23, "verse": 1, "end_chapter": 23, "end_verse": 1
    });
    call(
        "add_by_heart",
        serde_json::json!({ "passage": psalm, "today": "2026-12-25" }),
    )
    .unwrap();
    let gone = call(
        "go_over",
        serde_json::json!({ "passage": psalm, "how": "knew", "today": "2026-12-25" }),
    )
    .unwrap();
    assert_eq!(gone["due"], "2026-12-26");
    assert_eq!(gone["gone_over"][0], 1_000);
    let prayer = call(
        "add_prayer",
        serde_json::json!({ "body": "For the family", "passage": null }),
    )
    .unwrap();
    call(
        "set_answered",
        serde_json::json!({ "id": prayer["id"], "answered": true }),
    )
    .unwrap();
    let prayers = call("prayers", serde_json::json!({})).unwrap();
    assert_eq!(prayers[0]["answered"], 1_000);
    // Its words are changed, and taken off it is put back, under the id it has.
    let rewritten = serde_json::json!({
        "id": prayer["id"], "body": "For the whole family", "passage": null, "answered": 1_000,
    });
    call("change_prayer", rewritten.clone()).unwrap();
    call("remove_prayer", serde_json::json!({ "id": prayer["id"] })).unwrap();
    assert_eq!(
        call("prayers", serde_json::json!({})).unwrap(),
        serde_json::json!([])
    );
    call("change_prayer", rewritten).unwrap();
    let prayers = call("prayers", serde_json::json!({})).unwrap();
    assert_eq!(prayers[0]["id"], prayer["id"]);
    assert_eq!(prayers[0]["body"], "For the whole family");
    assert_eq!(prayers[0]["answered"], 1_000);

    // A wrong argument is said, by name.
    let wrong = call(
        "get_chapter",
        serde_json::json!({ "book": "JHN", "chapter": "three" }),
    );
    assert!(wrong.is_err_and(|error| error.starts_with("chapter:")));

    // The shell's own commands are not the service's.
    assert!(
        service
            .call("sync_now", &serde_json::json!({}), 0)
            .is_none()
    );
    assert!(!answers("sync_now") && answers("get_chapter"));
}

#[test]
fn every_command_listed_is_answered() {
    let service = Service::open(
        Err("no modules here".to_owned()),
        None,
        Notes(Err("none".into())),
    );
    for command in COMMANDS {
        assert!(
            service.call(command, &serde_json::json!({}), 0).is_some(),
            "{command} is listed but not answered"
        );
    }
}

#[test]
fn every_command_that_writes_is_answered() {
    assert!(WRITES.iter().all(|command| answers(command)));
}

/// What the interface gets for a chapter of Svenska 1917 from the study modules, which are kept in
/// the King James Version's numbers.
#[test]
fn study_material_follows_the_translations_own_verses() {
    let folder = bundled();
    let dir = TempDir::new().unwrap();
    let service = Service::open(Ok(&folder), None, Notes::open(dir.path()));
    let ask = |command: &str, args: Value| service.call(command, &args, 0).unwrap().unwrap();
    let asked = |book: &str, chapter: u16, module: &str| serde_json::json!({ "book": book, "chapter": chapter, "module": module, "id": "jfb" });
    let verses_of = |found: &Value| -> Vec<u64> {
        let verses = found.as_array().unwrap().iter();
        verses.map(|one| one["number"].as_u64().unwrap()).collect()
    };
    let verses = |found: &Value| -> Vec<u64> {
        let mut verses: Vec<u64> = found
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["verse"].as_u64().unwrap())
            .collect();
        verses.dedup();
        verses
    };

    // Its Daniel 4 is the KJV's 4:4-37, three behind.
    let kjv = ask("chapter_names", asked("DAN", 4, "kjv"));
    let own = ask("chapter_names", asked("DAN", 4, "swe1917"));
    let moved: Vec<u64> = verses(&kjv)
        .into_iter()
        .filter(|verse| *verse > 3)
        .map(|verse| verse - 3)
        .collect();
    assert_eq!(verses(&own), moved);

    // The commentary on the KJV's 3:30 comes with chapter 3, the one on its 4:4 opens chapter 4.
    let entries = ask("commentary_chapter", asked("DAN", 4, "swe1917"));
    let first = entries
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["verse"] != 0)
        .unwrap();
    assert_eq!(
        (first["chapter"].as_u64(), first["verse"].as_u64()),
        (Some(4), Some(1))
    );

    // A psalm's title is verses 1 and 2 there, and "Have mercy upon me" verse 3.
    let links = ask("cross_references", asked("PSA", 51, "swe1917"));
    let links = &links["links"];
    assert_eq!(verses(links)[0], 3);
    let there = ask("cross_references", asked("PSA", 51, "kjv"));
    assert_eq!(verses(&there["links"])[0], 1);
    assert_eq!(
        links.as_array().unwrap().len(),
        there["links"].as_array().unwrap().len()
    );

    let themes = |module: &str| verses(&ask("chapter_themes", asked("PSA", 51, module)));
    assert_eq!(
        themes("swe1917"),
        themes("kjv")
            .iter()
            .map(|verse| verse + 2)
            .collect::<Vec<_>>()
    );

    // The King James Version's own words, verse for verse beside the Swedish.
    let words = |book: &str, chapter: u16| {
        ask(
            "get_chapter",
            serde_json::json!({ "book": book, "chapter": chapter, "module": "kjv", "counted_as": "swe1917" }),
        )
    };
    let daniel = words("DAN", 4);
    assert_eq!(verses_of(&daniel["verses"]), (1..=34).collect::<Vec<_>>());
    assert!(daniel["verses"][0].to_string().contains("Nebuchadnezzar"));
    assert_eq!(verses_of(&words("PSA", 51)["verses"])[0], 3);
    // Mercy, in the KJV's Psalm 51:1.
    let study = ask(
        "word_study",
        serde_json::json!({ "number": "H2603", "module": "kjv", "counted_as": "swe1917" }),
    );
    let uses = study["uses"].as_array().unwrap();
    let psalm = uses
        .iter()
        .find(|one| one["book"] == "PSA" && one["chapter"] == 51)
        .unwrap();
    assert_eq!(psalm["verse"], 3);

    // Everything a chapter of another translation is given is in that chapter.
    for (book, chapter, last) in [
        ("JOB", 39, 38),
        ("JON", 2, 11),
        ("HOS", 14, 10),
        ("PSA", 13, 6),
    ] {
        for command in ["chapter_names", "chapter_themes"] {
            let found = ask(command, asked(book, chapter, "swe1917"));
            assert!(
                verses(&found)
                    .iter()
                    .all(|verse| (1..=last).contains(verse)),
                "{command} {book} {chapter}"
            );
        }
    }
}

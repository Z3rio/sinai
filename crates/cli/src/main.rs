//! Command-line tool for building and inspecting module files.

mod pages;
mod widget;

use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::time::Instant;

use anyhow::{Context, Result};
use bible_core::content::{Node, plain_text};
use bible_core::module::{
    Commentary, CrossReferences, Guides, Kind, Module, ModuleInfo, ModuleWriter, kind_of,
};
use bible_core::numbering::Counting;
use bible_core::search::SearchIndex;
use bible_core::study::names::TextNames;
use bible_core::study::{Reference, Study, StudyInfo};
use bible_import::{map, people_places};
use clap::{Parser, Subcommand};

#[derive(Parser)]
#[command(name = "bible", version, about)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
#[allow(clippy::large_enum_variant, reason = "parsed once, at start")]
enum Command {
    /// Build a module from a folder of USFM files, one book per file, from a SWORD module, or
    /// from an e-Sword Bible.
    BuildModule {
        /// Folder holding the USFM files.
        #[arg(
            long,
            required_unless_present_any = ["sword", "esword", "sword_commentary"],
            conflicts_with_all = ["sword", "esword", "sword_commentary"]
        )]
        usfm: Option<PathBuf>,
        /// Leave out the USFM's Strong's numbers, where they are not to be trusted (eBible.org's
        /// Berean Standard Bible has them matched by machine, often to the wrong word). The
        /// app then finds the text's names by their words.
        #[arg(long, requires = "usfm")]
        no_strong: bool,
        /// An unpacked SWORD Bible module: the folder holding `mods.d` and `modules`.
        #[arg(long, conflicts_with_all = ["esword", "sword_commentary"])]
        sword: Option<PathBuf>,
        /// An e-Sword Bible: a `.bblx` or `.bbli` file. The id, name, abbreviation and language
        /// default to what the file says.
        #[arg(long, conflicts_with = "sword_commentary")]
        esword: Option<PathBuf>,
        /// An unpacked SWORD commentary module (zCom or zCom4), to build a commentary.
        #[arg(long)]
        sword_commentary: Option<PathBuf>,
        /// Book names to use with --sword or --esword, one `CODE<tab>Name` a line.
        #[arg(long, conflicts_with_all = ["usfm", "sword_commentary"])]
        book_names: Option<PathBuf>,
        /// A Bible module whose section headings stand over the chapters that have none, at the
        /// same verses (the King James Version takes the Berean Standard Bible's). With its own
        /// headings in it, the module can be read alone.
        #[arg(long, conflicts_with = "sword_commentary")]
        headings_from: Option<PathBuf>,
        /// Where to write the module.
        #[arg(long)]
        out: PathBuf,
        /// Short identifier, such as "kjv".
        #[arg(long)]
        id: Option<String>,
        /// Full name, such as "King James Version".
        #[arg(long)]
        name: Option<String>,
        /// Abbreviation, such as "KJV".
        #[arg(long)]
        abbreviation: Option<String>,
        /// Language of the text as a BCP 47 tag, such as "en".
        #[arg(long)]
        language: Option<String>,
        /// Licence the text is distributed under.
        #[arg(long)]
        license: Option<String>,
        /// Where the text came from.
        #[arg(long)]
        source: Option<String>,
    },
    /// Build a guide module from chapter guides written by hand: a folder of Markdown files, one
    /// a book, named by the book's code (`MRK.md`). The format is described in
    /// `crates/import/src/guide.rs`.
    BuildGuide(GuideSource),
    /// Build the cross-reference module from OpenBible.info's `cross_references.txt`.
    BuildCrossReferences {
        /// The file, as OpenBible.info gives it.
        #[arg(long)]
        from: PathBuf,
        /// Where to write the module.
        #[arg(long)]
        out: PathBuf,
    },
    /// Build the lexicon module from Strong's Hebrew and Greek dictionaries, as Open Scriptures
    /// keeps them in XML.
    BuildLexicon {
        /// `StrongHebrewG.xml`.
        #[arg(long)]
        hebrew: PathBuf,
        /// `strongsgreek.xml`.
        #[arg(long)]
        greek: PathBuf,
        /// Where to write the module.
        #[arg(long)]
        out: PathBuf,
    },
    /// Build the topical module from Nave's Topical Bible, as `CrossWire` keeps it, checking its
    /// passages against the King James Version, whose verses it numbers by.
    BuildTopics(BuildTopics),
    /// Join STEP Bible's TIPNR, Easton, Hitchcock and OpenBible.info into the prepared people and
    /// places (three tab-separated files), which are committed in place of the raw sources.
    PreparePeoplePlaces(Sources),
    /// Build the people and places study module from the prepared files.
    BuildStudy(BuildStudy),
    /// Say how well a Bible module's names and a study module's people and places meet. For a
    /// Bible without Strong's numbers, finds the names as the app does and says how many of the
    /// King James Version's it found.
    CheckStudy(CheckStudy),
    /// Cut Natural Earth's land, lakes, rivers and today's borders to the Bible lands, as the
    /// app's map.
    BuildMap {
        /// The folder holding the unpacked `ne_10m_land`, `ne_10m_lakes`,
        /// `ne_10m_rivers_lake_centerlines`, `ne_50m_admin_0_boundary_lines_land` and
        /// `ne_50m_admin_0_countries`.
        #[arg(long)]
        natural_earth: PathBuf,
        /// Where to write the map's JSON.
        #[arg(long)]
        out: PathBuf,
    },
    /// Write a web page for every chapter and book of the Bibles in a folder of modules, into
    /// the built web version, which loads over them.
    BuildPages {
        /// The folder of modules: every Bible in it gets pages, with the guide in its language.
        #[arg(long)]
        modules: PathBuf,
        /// A folder of the app's introductions to the books (JSON), for the books' own pages.
        #[arg(long)]
        introductions: Option<PathBuf>,
        /// Learn's questions (JSON, from `apps/desktop/scripts/learn.mjs`), for a page each.
        #[arg(long)]
        questions: Option<PathBuf>,
        /// The built web version: its index.html is the page they are made from, and they are
        /// written beside it, with a sitemap.
        #[arg(long)]
        site: PathBuf,
        /// The address the web version is served at.
        #[arg(long, default_value = "https://www.sinaibible.com/read/")]
        address: String,
    },
    /// Write the verse for every day of the year in every Bible of a folder of modules, as the
    /// JSON the iPhone's widgets read.
    BuildWidget(WidgetSources),
    /// Describe a module, a Bible or a commentary: what it is and which books it holds.
    Info {
        /// The module file.
        module: PathBuf,
    },
    /// Print one chapter of a module as plain text, or a commentary's entries on it.
    Show {
        /// The module file.
        module: PathBuf,
        /// Book code, such as JHN.
        book: String,
        /// Chapter number.
        chapter: u16,
    },
    /// Search a module's text, and say how long it took.
    Search {
        /// The module file.
        module: PathBuf,
        /// What to look for: words, `word*` for the start of a word, "a phrase" in quotes.
        query: String,
        /// How many of the verses found to print.
        #[arg(long, default_value_t = 10)]
        limit: usize,
    },
}

/// How to build the topical module.
#[derive(clap::Args)]
struct BuildTopics {
    /// The unpacked module: the folder that holds `mods.d` and `modules`.
    #[arg(long)]
    nave: PathBuf,
    /// The King James Version module.
    #[arg(long)]
    bible: PathBuf,
    /// The cross-reference module, which says which verses readers find most useful.
    #[arg(long)]
    links: PathBuf,
    /// The themes to put first, with their verses (`data/themes/en.tsv`).
    #[arg(long)]
    picked: PathBuf,
    /// Where to write the module.
    #[arg(long)]
    out: PathBuf,
}

/// How to build the people and places study module.
#[derive(clap::Args)]
struct BuildStudy {
    /// The folder of prepared files.
    #[arg(long)]
    from: PathBuf,
    /// The King James Version's module, whose words for each name are kept so the names can be
    /// found in translations without Strong's numbers.
    #[arg(long)]
    spelling: Option<PathBuf>,
    /// Where to write the module.
    #[arg(long)]
    out: PathBuf,
}

/// What the widgets' verses are made from, and where they go.
#[derive(clap::Args)]
struct WidgetSources {
    /// The app's list of a verse for each day, the day named `12-24`.
    #[arg(long)]
    verses: PathBuf,
    /// The folder of modules: every Bible in it is a translation the widgets offer.
    #[arg(long)]
    modules: PathBuf,
    /// Where to write the JSON.
    #[arg(long)]
    out: PathBuf,
}

/// What to check the people and places against.
#[derive(clap::Args)]
struct CheckStudy {
    /// A Bible module.
    bible: PathBuf,
    /// The study module.
    study: PathBuf,
    /// For a Bible without Strong's numbers, also print this many of the names found, picked
    /// at random, each with its verse, to read through.
    #[arg(long, default_value_t = 0)]
    sample: usize,
}

/// Where a guide module's Markdown files are, and what the module says about itself.
#[derive(clap::Args)]
struct GuideSource {
    /// The folder of Markdown files, all in one language.
    #[arg(long)]
    from: PathBuf,
    /// Where to write the module.
    #[arg(long)]
    out: PathBuf,
    /// Short identifier, such as "guide-en".
    #[arg(long)]
    id: String,
    /// Full name, in the guides' language.
    #[arg(long)]
    name: String,
    /// Abbreviation.
    #[arg(long)]
    abbreviation: String,
    /// The language the guides are written in, as a BCP 47 tag, such as "en".
    #[arg(long)]
    language: String,
    /// Licence the guides are distributed under.
    #[arg(long)]
    license: String,
    /// Where the guides come from.
    #[arg(long)]
    source: Option<String>,
    /// A Bible module to check the guides against: every chapter and verse they refer to
    /// must be in it.
    #[arg(long)]
    check: Option<PathBuf>,
}

/// Where the sources of the people and places are.
#[derive(clap::Args)]
struct Sources {
    /// STEP Bible's TIPNR text file.
    #[arg(long)]
    tipnr: PathBuf,
    /// Easton's Bible Dictionary, an unpacked SWORD module.
    #[arg(long)]
    easton: PathBuf,
    /// Hitchcock's Bible Names Dictionary, an unpacked SWORD module.
    #[arg(long)]
    hitchcock: PathBuf,
    /// OpenBible.info's `ancient.jsonl`.
    #[arg(long)]
    openbible: PathBuf,
    /// The folder to write the prepared files to.
    #[arg(long)]
    out: PathBuf,
}

impl Sources {
    fn paths(&self) -> people_places::Sources {
        people_places::Sources {
            tipnr: self.tipnr.clone(),
            easton: self.easton.clone(),
            hitchcock: self.hitchcock.clone(),
            openbible: self.openbible.clone(),
        }
    }
}

/// Where the text of a new module comes from.
enum Source {
    Usfm(PathBuf),
    Sword(PathBuf),
    Esword(PathBuf),
    /// A SWORD commentary, which becomes a commentary module rather than a Bible.
    SwordCommentary(PathBuf),
}

/// Builds a module from USFM files, a SWORD module or an e-Sword Bible, whichever was given.
fn import(
    source: &Source,
    book_names: Option<&std::path::Path>,
    out: &std::path::Path,
    info: &ModuleInfo,
    strong: bool,
) -> Result<bible_import::Summary> {
    let names = match book_names {
        Some(path) => bible_import::read_names(path)
            .with_context(|| format!("could not read {}", path.display()))?,
        None => bible_import::Names::new(),
    };
    let (path, built) = match source {
        Source::Usfm(path) => (path, bible_import::import_usfm_dir(path, out, info, strong)),
        Source::Sword(path) => (path, bible_import::import_sword(path, out, info, &names)),
        Source::Esword(path) => (path, bible_import::import_esword(path, out, info, &names)),
        Source::SwordCommentary(path) => {
            anyhow::bail!("{} is a commentary, not a Bible", path.display())
        }
    };
    built.with_context(|| format!("could not build a module from {}", path.display()))
}

/// Writes the module at `path` again with the section headings of the one at `lender` over the
/// chapters that have none.
fn take_headings(path: &std::path::Path, lender: &std::path::Path) -> Result<()> {
    let bare = path.with_extension("bare");
    std::fs::rename(path, &bare)?;
    let from = open(lender)?;
    let own = open(&bare)?;
    let lent: Vec<_> = from.books()?;
    let mut writer = ModuleWriter::create(path, own.info())?;
    for book in own.books()? {
        writer.add_book(&book.code, &book.name)?;
        for number in book.chapters {
            let mut chapter = own.chapter(&book.code, number)?;
            if lent
                .iter()
                .any(|lent| lent.code == book.code && lent.chapters.contains(&number))
            {
                chapter.borrow_headings(&from.chapter(&book.code, number)?);
            }
            for verse in chapter.verses {
                writer.add_verse(&book.code, number, verse.number, &verse.nodes)?;
            }
        }
    }
    writer.finish()?;
    drop(own);
    std::fs::remove_file(&bare)?;
    Ok(())
}

/// The module's description: the flags given, and for an e-Sword Bible what the file says
/// where a flag is not given.
#[allow(clippy::too_many_arguments, reason = "one argument per flag")]
fn describe(
    source: &Source,
    id: Option<String>,
    name: Option<String>,
    abbreviation: Option<String>,
    language: Option<String>,
    license: Option<String>,
    source_note: Option<String>,
) -> Result<ModuleInfo> {
    let stated = match source {
        Source::Esword(path) => Some(
            bible_import::esword::read_details(path)
                .with_context(|| format!("could not read {}", path.display()))?
                .info(),
        ),
        Source::Usfm(_) | Source::Sword(_) | Source::SwordCommentary(_) => None,
    };
    let pick = |given: Option<String>, from: fn(ModuleInfo) -> String, flag: &str| {
        given
            .or_else(|| stated.clone().map(from))
            .with_context(|| format!("say --{flag}"))
    };
    Ok(ModuleInfo {
        id: pick(id, |info| info.id, "id")?,
        name: pick(name, |info| info.name, "name")?,
        abbreviation: pick(abbreviation, |info| info.abbreviation, "abbreviation")?,
        language: pick(language, |info| info.language, "language")?,
        license: pick(license, |info| info.license, "license")?,
        source: source_note.or_else(|| stated.clone().and_then(|info| info.source)),
    })
}

#[allow(clippy::too_many_lines, reason = "an arm for every command")]
fn main() -> Result<()> {
    match Cli::parse().command {
        Command::BuildModule {
            usfm,
            no_strong,
            sword,
            esword,
            sword_commentary,
            book_names,
            headings_from,
            out,
            id,
            name,
            abbreviation,
            language,
            license,
            source,
        } => {
            let from = match (usfm, sword, esword, sword_commentary) {
                (Some(path), ..) => Source::Usfm(path),
                (None, Some(path), ..) => Source::Sword(path),
                (None, None, Some(path), _) => Source::Esword(path),
                (None, None, None, Some(path)) => Source::SwordCommentary(path),
                (None, None, None, None) => anyhow::bail!(
                    "say where the text is, with --usfm, --sword, --esword or --sword-commentary"
                ),
            };
            let info = describe(&from, id, name, abbreviation, language, license, source)?;
            if let Source::SwordCommentary(root) = &from {
                return build_commentary(root, &out, &info);
            }
            let summary = import(&from, book_names.as_deref(), &out, &info, !no_strong)?;
            if let Some(lender) = headings_from {
                take_headings(&out, &lender)?;
            }
            println!(
                "Wrote {}: {} books, {} verses.",
                out.display(),
                summary.books,
                summary.verses
            );
            if !summary.skipped.is_empty() {
                println!("Left out: {}", summary.skipped.join(", "));
            }
        }
        Command::BuildGuide(guide) => build_guide(guide)?,
        Command::BuildCrossReferences { from, out } => build_cross_references(&from, &out)?,
        Command::BuildLexicon { hebrew, greek, out } => build_lexicon(&hebrew, &greek, &out)?,
        Command::BuildTopics(topics) => build_topics(&topics)?,
        Command::PreparePeoplePlaces(sources) => prepare_people_places(&sources)?,
        Command::BuildStudy(study) => build_study(&study)?,
        Command::CheckStudy(check) => check_study(&check.bible, &check.study, check.sample)?,
        Command::BuildMap { natural_earth, out } => build_map(&natural_earth, &out)?,
        Command::BuildWidget(from) => widget::write(&from.verses, &from.modules, &from.out)?,
        Command::Info { module } => print_info(&module)?,
        Command::BuildPages {
            modules,
            introductions,
            questions,
            site,
            address,
        } => pages::write(
            &modules,
            introductions.as_deref(),
            questions.as_deref(),
            &site,
            &address,
        )?,
        Command::Show {
            module,
            book,
            chapter,
        } => show(&module, &book, chapter)?,
        Command::Search {
            module,
            query,
            limit,
        } => {
            let opened = open(&module)?;
            let started = Instant::now();
            let index = SearchIndex::build(&opened)?;
            let built = started.elapsed();
            let started = Instant::now();
            let results = index.search(&opened, &query, 0, limit)?;
            let searched = started.elapsed();
            println!(
                "{} verses in {} books. Indexed in {} ms, searched in {:.2} ms.",
                results.total,
                results.books.len(),
                built.as_millis(),
                searched.as_secs_f64() * 1000.0
            );
            for found in results.verses {
                let text: String = found
                    .segments
                    .iter()
                    .map(|segment| {
                        if segment.hit {
                            format!("[{}]", segment.text)
                        } else {
                            segment.text.clone()
                        }
                    })
                    .collect();
                println!("{} {}:{}  {text}", found.book, found.chapter, found.verse);
            }
        }
    }
    Ok(())
}

/// Builds a commentary module from a SWORD commentary, and says what was left out.
fn build_commentary(
    root: &std::path::Path,
    out: &std::path::Path,
    info: &ModuleInfo,
) -> Result<()> {
    let summary = bible_import::import_sword_commentary(root, out, info)
        .with_context(|| format!("could not build a commentary from {}", root.display()))?;
    println!(
        "Wrote {}: {} books, {} entries.",
        out.display(),
        summary.books,
        summary.entries
    );
    for (what, count) in &summary.dropped {
        println!("Left out: {what}, {count} times.");
    }
    Ok(())
}

/// Prints what a module, a Bible or a commentary, says about itself and which books it has.
fn print_info(path: &std::path::Path) -> Result<()> {
    let (info, books, kind) = if is_commentary(path) {
        let opened = open_commentary(path)?;
        (opened.info().clone(), opened.books()?, ", a commentary")
    } else {
        let opened = open(path)?;
        (opened.info().clone(), opened.books()?, "")
    };
    println!("{} ({}){kind}", info.name, info.abbreviation);
    println!(
        "id: {}  language: {}  licence: {}",
        info.id, info.language, info.license
    );
    if let Some(source) = &info.source {
        println!("source: {source}");
    }
    for book in books {
        println!(
            "{:<4} {:<24} {:>3} chapters",
            book.code,
            book.name,
            book.chapters.len()
        );
    }
    Ok(())
}

/// Prints a commentary's entries on a chapter, each after the verses it is on.
fn show_commentary(path: &std::path::Path, book: &str, chapter: u16) -> Result<()> {
    let opened = open_commentary(path)?;
    for entry in opened.chapter(&book.to_ascii_uppercase(), chapter)? {
        let place = match (entry.chapter, entry.verse) {
            (0, _) => "Book".to_owned(),
            (_, 0) => "Chapter".to_owned(),
            _ if entry.end_chapter != entry.chapter => format!(
                "{}:{}-{}:{}",
                entry.chapter, entry.verse, entry.end_chapter, entry.end_verse
            ),
            _ if entry.end_verse != entry.verse => format!("{}-{}", entry.verse, entry.end_verse),
            _ => entry.verse.to_string(),
        };
        println!("{place:>7}  {}\n", plain_text(&entry.nodes));
    }
    Ok(())
}

/// Prints one chapter of a Bible as plain text, a commentary's entries on it or its guide.
fn show(path: &std::path::Path, book: &str, chapter: u16) -> Result<()> {
    match kind_of(path) {
        Ok(Kind::Commentary) => return show_commentary(path, book, chapter),
        Ok(Kind::Guide) => return show_guide(path, book, chapter),
        _ => {}
    }
    let opened = open(path)?;
    for verse in opened.chapter(&book.to_ascii_uppercase(), chapter)?.verses {
        println!("{:>3} {}", verse.number, plain_text(&verse.nodes));
    }
    Ok(())
}

/// Prints a guide's words on a chapter.
fn show_guide(path: &std::path::Path, book: &str, chapter: u16) -> Result<()> {
    let guides =
        Guides::open(path).with_context(|| format!("could not open {}", path.display()))?;
    match guides.chapter(&book.to_ascii_uppercase(), chapter)? {
        Some(guide) => println!("{}", plain_text(&guide.nodes)),
        None => println!("No guide to {book} {chapter}."),
    }
    Ok(())
}

fn open_commentary(path: &std::path::Path) -> Result<Commentary> {
    Commentary::open(path).with_context(|| format!("could not open {}", path.display()))
}

/// Whether the file is a commentary module. Anything else is opened as a Bible, which reports
/// what is wrong with it.
fn is_commentary(path: &std::path::Path) -> bool {
    matches!(kind_of(path), Ok(Kind::Commentary))
}

/// Builds a guide module from Markdown files, checked against a Bible when one is given.
fn build_guide(guide: GuideSource) -> Result<()> {
    let GuideSource {
        from,
        out,
        id,
        name,
        abbreviation,
        language,
        license,
        source,
        check,
    } = guide;
    let info = ModuleInfo {
        id,
        name,
        abbreviation,
        language,
        license,
        source,
    };
    let (from, out) = (from.as_path(), out.as_path());
    let books = bible_import::guide::import_guides(from, out, &info)
        .with_context(|| format!("could not build a guide from {}", from.display()))?;
    if let Some(bible) = &check {
        let problems = bible_import::guide::check_against(&books, &open(bible)?)?;
        if !problems.is_empty() {
            std::fs::remove_file(out).ok();
            anyhow::bail!(
                "the guides do not fit {}:\n{}",
                bible.display(),
                problems.join("\n")
            );
        }
    }
    let summary = bible_import::guide::summary(&books);
    println!(
        "Wrote {}: {} books, {} chapters.",
        out.display(),
        summary.books,
        summary.chapters
    );
    Ok(())
}

/// Builds the cross-reference module from OpenBible.info's file.
fn build_cross_references(from: &std::path::Path, out: &std::path::Path) -> Result<()> {
    let text = std::fs::read_to_string(from)
        .with_context(|| format!("could not read {}", from.display()))?;
    let info = ModuleInfo {
        id: "cross-references".into(),
        name: "Cross-references".into(),
        abbreviation: "OpenBible".into(),
        // The links are between places in the text, in no language.
        language: "zxx".into(),
        license: "CC BY 4.0".into(),
        source: Some(
            "OpenBible.info Cross References, most from the Treasury of Scripture Knowledge".into(),
        ),
    };
    let summary = bible_import::cross_references::import(&text, out, &info)
        .with_context(|| format!("could not build a module from {}", from.display()))?;
    println!(
        "Wrote {}: {} cross-references; {} that readers voted down left out.",
        out.display(),
        summary.links,
        summary.unwanted
    );
    Ok(())
}

fn build_lexicon(
    hebrew: &std::path::Path,
    greek: &std::path::Path,
    out: &std::path::Path,
) -> Result<()> {
    let read = |path: &std::path::Path| {
        std::fs::read_to_string(path).with_context(|| format!("could not read {}", path.display()))
    };
    let info = ModuleInfo {
        id: "strongs".into(),
        name: "Strong's Hebrew and Greek dictionaries".into(),
        abbreviation: "Strong's".into(),
        language: "en".into(),
        license: "Public domain".into(),
        source: Some(
            "James Strong's dictionaries of the Hebrew (1894) and Greek (1890) words, in XML from \
             Open Scriptures, David Troidl and Ulrik Petersen"
                .into(),
        ),
    };
    let summary = bible_import::strongs::import(&read(hebrew)?, &read(greek)?, out, &info)
        .context("could not build the lexicon")?;
    println!(
        "Wrote {}: {} Hebrew and Aramaic words, {} Greek; {} numbers Strong left unused.",
        out.display(),
        summary.hebrew,
        summary.greek,
        summary.unused
    );
    Ok(())
}

/// Joins the sources of the people and places and writes the prepared files.
fn prepare_people_places(sources: &Sources) -> Result<()> {
    let out = &sources.out;
    let (prepared, report) =
        people_places::prepare(&sources.paths()).context("could not read the sources")?;
    people_places::write_prepared(&prepared, out)
        .with_context(|| format!("could not write to {}", out.display()))?;
    println!(
        "Wrote {}: {} people, {} places, {} verses named.",
        out.display(),
        report.people,
        report.places,
        report.mentions
    );
    println!(
        "Meanings for {}, descriptions for {}; {} places found, {} shown at a place nearby.",
        report.meanings, report.descriptions, report.points, report.near
    );
    println!(
        "{} references left out (not in the canon).",
        report.skipped_references
    );
    Ok(())
}

/// Builds the people and places module from the prepared files.
fn build_study(study: &BuildStudy) -> Result<()> {
    let (from, out) = (&study.from, &study.out);
    let info = StudyInfo {
        id: "people-places".into(),
        name: "People and places".into(),
        license: "CC BY 4.0 (STEP Bible, OpenBible.info); public domain (Easton, Hitchcock)".into(),
        source: Some(
            "STEP Bible (www.STEPBible.org) TIPNR; OpenBible.info Bible Geocoding Data; \
             Easton's Bible Dictionary; Hitchcock's Bible Names Dictionary"
                .into(),
        ),
    };
    let spelling = study.spelling.as_deref().map(open).transpose()?;
    let built = people_places::build_module(from, out, &info, spelling.as_ref())
        .with_context(|| format!("could not build a module from {}", from.display()))?;
    println!(
        "Wrote {}: {} people and places, {} verses named, {} with the word that names them.",
        out.display(),
        built.entries,
        built.mentions,
        built.spelled
    );
    Ok(())
}

/// Cuts Natural Earth's layers to the Bible lands and writes the map's JSON.
fn build_map(natural_earth: &std::path::Path, out: &std::path::Path) -> Result<()> {
    let read = |layer: &str, extension: &str| {
        let path = natural_earth
            .join(layer)
            .join(format!("{layer}.{extension}"));
        std::fs::read(&path).with_context(|| format!("could not read {}", path.display()))
    };
    let (land, lakes, rivers, borders, countries) = (
        "ne_10m_land",
        "ne_10m_lakes",
        "ne_10m_rivers_lake_centerlines",
        "ne_50m_admin_0_boundary_lines_land",
        "ne_50m_admin_0_countries",
    );
    let files = [
        read(land, "shp")?,
        read(land, "dbf")?,
        read(lakes, "shp")?,
        read(lakes, "dbf")?,
        read(rivers, "shp")?,
        read(rivers, "dbf")?,
        read(borders, "shp")?,
        read(countries, "dbf")?,
    ];
    let layers = map::Layers {
        land: (&files[0], &files[1]),
        lakes: (&files[2], &files[3]),
        rivers: (&files[4], &files[5]),
        borders: &files[6],
        countries: &files[7],
    };
    let cut = map::cut(&layers, map::BIBLE_LANDS).context("could not cut the map")?;
    let json = cut.to_json();
    std::fs::write(out, &json).with_context(|| format!("could not write {}", out.display()))?;
    println!(
        "Wrote {}: {} KB (land {} KB, lakes {} KB, rivers {} KB, borders {} KB, {} countries).",
        out.display(),
        json.len() / 1024,
        cut.land.len() / 1024,
        cut.lakes.len() / 1024,
        cut.rivers.len() / 1024,
        cut.borders.len() / 1024,
        cut.countries.len()
    );
    Ok(())
}

/// Counts how the names in a Bible's text and the study module's verses meet: how many words
/// whose Strong's number names someone somewhere can be tapped where they stand, and how many of
/// the study module's verses find their word in the text.
fn check_study(bible: &std::path::Path, study_file: &std::path::Path, sample: usize) -> Result<()> {
    let text = open(bible)?;
    let study = Study::open(study_file)
        .with_context(|| format!("could not open {}", study_file.display()))?;
    let mut numbered = false;
    text.each_verse(|_, _, _, nodes| {
        numbered = numbered
            || nodes
                .iter()
                .any(|node| matches!(node, Node::Text(run) if !run.strong.is_empty()));
    })?;
    if !numbered {
        // The King James Version beside the study module says how the two count their verses.
        let counting = open(&study_file.with_file_name("kjv.sqlite"))
            .and_then(|kjv| Ok(Counting::of(&text, &kjv)?))?;
        return check_names(&text, &study, &counting, sample);
    }
    let mut numbers = HashSet::new();
    let mut named = HashSet::new();
    study.each_mention(|at, strong| {
        numbers.insert(strong.to_owned());
        named.insert((at.book.clone(), at.chapter, at.verse, strong.to_owned()));
    })?;

    let mut in_text = HashSet::new();
    let (mut words, mut tappable, mut ambiguous) = (0usize, 0usize, 0usize);
    let mut missed: HashMap<String, usize> = HashMap::new();
    let mut failure = None;
    text.each_verse(|book, chapter, verse, nodes| {
        for node in &nodes {
            let Node::Text(run) = node else { continue };
            let name_numbers: Vec<&String> = run
                .strong
                .iter()
                .filter(|strong| numbers.contains(*strong))
                .collect();
            for strong in &run.strong {
                in_text.insert((book.to_owned(), chapter, verse, strong.clone()));
            }
            // Names are capitalised; common words that are part of a name somewhere ("house" in
            // Beth-millo, "the house of Millo") are not counted, nor the LORD in capitals.
            let word = run.text.trim();
            let capitalised = word.chars().next().is_some_and(char::is_uppercase)
                && word.chars().any(char::is_lowercase);
            if name_numbers.is_empty() || !capitalised {
                continue;
            }
            words += 1;
            let at = Reference {
                book: book.to_owned(),
                chapter,
                verse,
            };
            let mut found = Vec::new();
            for strong in name_numbers {
                match study.named(&at, strong) {
                    Ok(ids) => found.extend(ids),
                    Err(error) => failure = Some(error),
                }
            }
            if found.is_empty() {
                *missed.entry(run.text.trim().to_owned()).or_default() += 1;
            } else {
                tappable += 1;
                ambiguous += usize::from(found.len() > 1);
            }
        }
    })?;
    if let Some(error) = failure {
        return Err(error.into());
    }
    let unmatched = named.iter().filter(|key| !in_text.contains(*key)).count();
    let percent = |part: usize, all: usize| {
        #[allow(clippy::cast_precision_loss, reason = "counts of words")]
        let ratio = part as f64 / all.max(1) as f64;
        ratio * 100.0
    };
    println!(
        "Capitalised words whose Strong's number names someone somewhere: {words}. Tappable \
         where they stand: {tappable} ({:.1}%); with more than one candidate: {ambiguous}.",
        percent(tappable, words)
    );
    println!(
        "The study module's verses and numbers: {}. Found in the text: {} ({:.1}%).",
        named.len(),
        named.len() - unmatched,
        percent(named.len() - unmatched, named.len())
    );
    let mut missed: Vec<(String, usize)> = missed.into_iter().collect();
    missed.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    let top: Vec<String> = missed
        .iter()
        .take(25)
        .map(|(word, count)| format!("{word} {count}"))
        .collect();
    println!("Most often not tappable: {}", top.join(", "));
    Ok(())
}

/// Finds the names in a Bible without Strong's numbers, as the app does, and says how many of
/// the King James Version's were found, which were missed most and how long it took.
fn check_names(text: &Module, study: &Study, counting: &Counting, sample: usize) -> Result<()> {
    let started = Instant::now();
    let names = TextNames::find(study, text, counting)?;
    let took = started.elapsed();
    let (tapped, found) = names.found();
    #[allow(clippy::cast_precision_loss, reason = "counts of names")]
    let share = found as f64 / tapped.max(1) as f64 * 100.0;
    let words = names.each().count();
    println!(
        "Names the King James Version taps, each person once a verse: {tapped}. Found here: \
         {found} ({share:.1}%), by {words} words, in {} ms.",
        took.as_millis()
    );
    let mut missed: HashMap<&str, usize> = HashMap::new();
    for (_, id) in names.missed() {
        *missed.entry(id.as_str()).or_default() += 1;
    }
    let mut missed: Vec<(&str, usize)> = missed.into_iter().collect();
    missed.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    let top: Vec<String> = missed
        .iter()
        .take(25)
        .map(|(id, count)| format!("{id} {count}"))
        .collect();
    println!("Most often not found: {}", top.join(", "));

    if sample > 0 {
        let mut all: Vec<_> = names.each().collect();
        all.sort_by(|a, b| (a.0, a.1, a.2.verse, &a.2.word).cmp(&(b.0, b.1, b.2.verse, &b.2.word)));
        // The same picks every run: a fixed sequence of numbers, not a random one.
        let mut seed: u64 = 0x5EED;
        for _ in 0..sample.min(all.len()) {
            seed = seed
                .wrapping_mul(6_364_136_223_846_793_005)
                .wrapping_add(1_442_695_040_888_963_407);
            let at = usize::try_from(seed >> 33).unwrap_or(0) % all.len();
            let (book, chapter, word) = all.swap_remove(at);
            let verse = text
                .chapter(book, chapter)?
                .verses
                .into_iter()
                .find(|verse| verse.number == word.verse)
                .map(|verse| plain_text(&verse.nodes))
                .unwrap_or_default();
            let card = study.card(&word.id)?;
            println!(
                "\n{book} {chapter}:{} [{}] {} ({})\n  {verse}",
                word.verse,
                word.word,
                word.name,
                card.entry.summary.unwrap_or_default()
            );
        }
    }
    Ok(())
}

fn build_topics(
    BuildTopics {
        nave,
        bible,
        links,
        picked,
        out,
    }: &BuildTopics,
) -> Result<()> {
    let picked = std::fs::read_to_string(picked)
        .with_context(|| format!("could not read {}", picked.display()))?;
    let picked = bible_import::themes::read_picked(&picked)?;
    let links = CrossReferences::open(links)
        .with_context(|| format!("could not open {}", links.display()))?;
    let entries = bible_import::zld::read_dictionary(nave)
        .with_context(|| format!("could not read {}", nave.display()))?;
    let info = ModuleInfo {
        id: "nave".into(),
        name: "Nave's Topical Bible".into(),
        abbreviation: "Nave".into(),
        language: "en".into(),
        license: "Public domain".into(),
        source: Some(
            "Orville J. Nave's Topical Bible, from the CrossWire Bible Society (Nave), text from \
             the Christian Classics Ethereal Library. Which verses come first was chosen for \
             Sinai, with the votes for OpenBible.info's cross-references (CC BY 4.0)"
                .into(),
        ),
    };
    let summary = bible_import::nave::import(&entries, &open(bible)?, &links, &picked, out, &info)
        .context("could not build the topics")?;
    println!(
        "Wrote {}: {} topics, {} passages; {} passages left out as the KJV has no such verse, {} \
         links to topics Nave does not have.",
        out.display(),
        summary.topics,
        summary.passages,
        summary.unknown,
        summary.unlinked
    );
    Ok(())
}

fn open(path: &std::path::Path) -> Result<Module> {
    Module::open(path).with_context(|| format!("could not open {}", path.display()))
}

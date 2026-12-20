//! Command-line tool for building and inspecting module files.

use std::path::PathBuf;
use std::time::Instant;

use anyhow::{Context, Result};
use bible_core::content::plain_text;
use bible_core::module::{Commentary, Kind, Module, ModuleInfo, kind_of};
use bible_core::search::SearchIndex;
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
) -> Result<bible_import::Summary> {
    let names = match book_names {
        Some(path) => bible_import::read_names(path)
            .with_context(|| format!("could not read {}", path.display()))?,
        None => bible_import::Names::new(),
    };
    let (path, built) = match source {
        Source::Usfm(path) => (path, bible_import::import_usfm_dir(path, out, info)),
        Source::Sword(path) => (path, bible_import::import_sword(path, out, info, &names)),
        Source::Esword(path) => (path, bible_import::import_esword(path, out, info, &names)),
        Source::SwordCommentary(path) => {
            anyhow::bail!("{} is a commentary, not a Bible", path.display())
        }
    };
    built.with_context(|| format!("could not build a module from {}", path.display()))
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

fn main() -> Result<()> {
    match Cli::parse().command {
        Command::BuildModule {
            usfm,
            sword,
            esword,
            sword_commentary,
            book_names,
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
            let summary = import(&from, book_names.as_deref(), &out, &info)?;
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
        Command::Info { module } => print_info(&module)?,
        Command::Show {
            module,
            book,
            chapter,
        } if is_commentary(&module) => show_commentary(&module, &book, chapter)?,
        Command::Show {
            module,
            book,
            chapter,
        } => {
            let opened = open(&module)?;
            for verse in opened.chapter(&book.to_ascii_uppercase(), chapter)?.verses {
                println!("{:>3} {}", verse.number, plain_text(&verse.nodes));
            }
        }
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

fn open_commentary(path: &std::path::Path) -> Result<Commentary> {
    Commentary::open(path).with_context(|| format!("could not open {}", path.display()))
}

/// Whether the file is a commentary module. Anything else is opened as a Bible, which reports
/// what is wrong with it.
fn is_commentary(path: &std::path::Path) -> bool {
    matches!(kind_of(path), Ok(Kind::Commentary))
}

fn open(path: &std::path::Path) -> Result<Module> {
    Module::open(path).with_context(|| format!("could not open {}", path.display()))
}

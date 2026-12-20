//! Command-line tool for building and inspecting module files.

use std::path::PathBuf;
use std::time::Instant;

use anyhow::{Context, Result};
use bible_core::content::plain_text;
use bible_core::module::{Module, ModuleInfo};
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
    /// Build a module from a folder of USFM files, one book per file, or from a SWORD module.
    BuildModule {
        /// Folder holding the USFM files.
        #[arg(long, required_unless_present = "sword", conflicts_with = "sword")]
        usfm: Option<PathBuf>,
        /// An unpacked SWORD Bible module: the folder holding `mods.d` and `modules`.
        #[arg(long)]
        sword: Option<PathBuf>,
        /// Book names to use with --sword, one `CODE<tab>Name` a line.
        #[arg(long, requires = "sword")]
        book_names: Option<PathBuf>,
        /// Where to write the module.
        #[arg(long)]
        out: PathBuf,
        /// Short identifier, such as "kjv".
        #[arg(long)]
        id: String,
        /// Full name, such as "King James Version".
        #[arg(long)]
        name: String,
        /// Abbreviation, such as "KJV".
        #[arg(long)]
        abbreviation: String,
        /// Language of the text as a BCP 47 tag, such as "en".
        #[arg(long)]
        language: String,
        /// Licence the text is distributed under.
        #[arg(long)]
        license: String,
        /// Where the text came from.
        #[arg(long)]
        source: Option<String>,
    },
    /// Describe a module: what it is and which books it holds.
    Info {
        /// The module file.
        module: PathBuf,
    },
    /// Print one chapter of a module as plain text.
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

/// Builds a module from USFM files or from a SWORD module, whichever was given.
fn import(
    usfm: Option<PathBuf>,
    sword: Option<PathBuf>,
    book_names: Option<&std::path::Path>,
    out: &std::path::Path,
    info: &ModuleInfo,
) -> Result<bible_import::Summary> {
    match (usfm, sword) {
        (Some(usfm), _) => bible_import::import_usfm_dir(&usfm, out, info)
            .with_context(|| format!("could not build a module from {}", usfm.display())),
        (None, Some(sword)) => {
            let names = match book_names {
                Some(path) => bible_import::read_names(path)
                    .with_context(|| format!("could not read {}", path.display()))?,
                None => bible_import::Names::new(),
            };
            bible_import::import_sword(&sword, out, info, &names)
                .with_context(|| format!("could not build a module from {}", sword.display()))
        }
        (None, None) => anyhow::bail!("say where the text is, with --usfm or --sword"),
    }
}

fn main() -> Result<()> {
    match Cli::parse().command {
        Command::BuildModule {
            usfm,
            sword,
            book_names,
            out,
            id,
            name,
            abbreviation,
            language,
            license,
            source,
        } => {
            let info = ModuleInfo {
                id,
                name,
                abbreviation,
                language,
                license,
                source,
            };
            let summary = import(usfm, sword, book_names.as_deref(), &out, &info)?;
            println!(
                "Wrote {}: {} books, {} verses.",
                out.display(),
                summary.books,
                summary.verses
            );
            if !summary.skipped.is_empty() {
                println!("Left out (not Bible books): {}", summary.skipped.join(", "));
            }
        }
        Command::Info { module } => {
            let opened = open(&module)?;
            let info = opened.info();
            println!("{} ({})", info.name, info.abbreviation);
            println!(
                "id: {}  language: {}  licence: {}",
                info.id, info.language, info.license
            );
            if let Some(source) = &info.source {
                println!("source: {source}");
            }
            for book in opened.books()? {
                println!(
                    "{:<4} {:<24} {:>3} chapters",
                    book.code,
                    book.name,
                    book.chapters.len()
                );
            }
        }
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

fn open(path: &std::path::Path) -> Result<Module> {
    Module::open(path).with_context(|| format!("could not open {}", path.display()))
}

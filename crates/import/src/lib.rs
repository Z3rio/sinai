//! Turns Bible texts published in other formats into module files.

pub mod usfm;

use std::path::{Path, PathBuf};

use bible_core::canon;
use bible_core::module::{ModuleInfo, ModuleWriter};

/// Anything that can go wrong while importing.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    /// A source file or folder could not be read.
    #[error("could not read {}: {source}", path.display())]
    Read {
        /// The file or folder that failed.
        path: PathBuf,
        /// What the operating system reported.
        source: std::io::Error,
    },

    /// The folder holds no file we recognise as a book of the Bible.
    #[error("no Bible books found in {}", .0.display())]
    NoBooks(PathBuf),

    /// The module could not be written.
    #[error(transparent)]
    Module(#[from] bible_core::Error),
}

/// What an import produced.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Summary {
    /// How many books were written.
    pub books: usize,
    /// How many verses were written.
    pub verses: usize,
    /// Files that were left out because they are not a book of the Bible.
    pub skipped: Vec<String>,
}

/// Builds a module at `output` from a folder of USFM files, one book per file.
///
/// Files that are not a book of the Bible, such as a preface or a glossary, are left out and
/// listed in the summary.
pub fn import_usfm_dir(dir: &Path, output: &Path, info: &ModuleInfo) -> Result<Summary, Error> {
    let read_error = |path: &Path| {
        let path = path.to_owned();
        move |source| Error::Read { path, source }
    };

    let mut files: Vec<PathBuf> = std::fs::read_dir(dir)
        .map_err(read_error(dir))?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| {
            path.extension()
                .and_then(|extension| extension.to_str())
                .is_some_and(|extension| {
                    extension.eq_ignore_ascii_case("usfm") || extension.eq_ignore_ascii_case("sfm")
                })
        })
        .collect();
    files.sort();

    let mut books = Vec::new();
    let mut skipped = Vec::new();
    for file in &files {
        let source = std::fs::read_to_string(file).map_err(read_error(file))?;
        let book = usfm::parse(&source);
        match canon::lookup(&book.code) {
            Some(entry) if !book.verses.is_empty() => books.push((entry.position, book)),
            _ => skipped.push(
                file.file_name()
                    .map(|name| name.to_string_lossy().into_owned())
                    .unwrap_or_default(),
            ),
        }
    }
    if books.is_empty() {
        return Err(Error::NoBooks(dir.to_owned()));
    }
    books.sort_by_key(|(position, _)| *position);

    if let Some(parent) = output
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
    {
        std::fs::create_dir_all(parent).map_err(read_error(parent))?;
    }
    let mut writer = ModuleWriter::create(output, info)?;
    let mut verses = 0;
    for (_, book) in &books {
        writer.add_book(&book.code, &book.name)?;
        for verse in &book.verses {
            writer.add_verse(&book.code, verse.chapter, verse.verse, &verse.nodes)?;
        }
        verses += book.verses.len();
    }
    writer.finish()?;

    Ok(Summary {
        books: books.len(),
        verses,
        skipped,
    })
}

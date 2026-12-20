//! Turns Bible texts and commentaries published in other formats into module files.

pub mod commentary;
pub mod sword;
pub mod usfm;
mod versification;

use std::path::{Path, PathBuf};

use bible_core::canon;
use bible_core::module::{CommentaryWriter, ModuleInfo, ModuleWriter};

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

    /// The source uses a part of its format this importer does not read yet.
    #[error("cannot import this yet: {0}")]
    Unsupported(String),

    /// A source file is not what its format says it should be.
    #[error("the source is damaged: {0}")]
    Damaged(String),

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

    let mut sources = Vec::new();
    for file in &files {
        let source = std::fs::read_to_string(file).map_err(read_error(file))?;
        let name = file
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default();
        sources.push((name, source));
    }
    write_module(dir, &sources, output, info, &Names::new())
}

/// Names to give books in place of those in the source, by USFM code.
pub type Names = std::collections::BTreeMap<String, String>;

/// Reads book names from a file of lines `CODE<tab>Name`. Empty lines and lines starting with
/// `#` are skipped.
pub fn read_names(path: &Path) -> Result<Names, Error> {
    let text = std::fs::read_to_string(path).map_err(|source| Error::Read {
        path: path.to_owned(),
        source,
    })?;
    Ok(text
        .lines()
        .filter(|line| !line.trim().is_empty() && !line.starts_with('#'))
        .filter_map(|line| line.split_once('\t'))
        .map(|(code, name)| (code.trim().to_owned(), name.trim().to_owned()))
        .collect())
}

/// Builds a module at `output` from a SWORD Bible module unpacked at `root`, the folder that
/// holds `mods.d` and `modules`. See [`sword`] for what is read.
///
/// Book names come from the module, unless `names` gives one.
pub fn import_sword(
    root: &Path,
    output: &Path,
    info: &ModuleInfo,
    names: &Names,
) -> Result<Summary, Error> {
    let sources: Vec<(String, String)> = sword::read_books(root)?
        .into_iter()
        .map(|book| {
            let code = book.get(4..7).unwrap_or_default().to_owned();
            (code, book)
        })
        .collect();
    write_module(root, &sources, output, info, names)
}

/// What a commentary import produced.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CommentarySummary {
    /// How many books have entries.
    pub books: usize,
    /// How many entries were written.
    pub entries: usize,
    /// Markup the module's content form cannot hold, and how often it was met.
    pub dropped: Vec<(String, usize)>,
}

/// Builds a commentary module at `output` from a SWORD commentary unpacked at `root`, the
/// folder that holds `mods.d` and `modules`. See [`commentary`] for what is read.
pub fn import_sword_commentary(
    root: &Path,
    output: &Path,
    info: &ModuleInfo,
) -> Result<CommentarySummary, Error> {
    let read = commentary::read_commentary(root)?;
    if read.books.is_empty() {
        return Err(Error::NoBooks(root.to_owned()));
    }
    create_parent(output)?;
    let mut writer = CommentaryWriter::create(output, info)?;
    let mut entries = 0;
    for (code, name, list) in &read.books {
        writer.add_book(code, name)?;
        for entry in list {
            writer.add_entry(entry)?;
        }
        entries += list.len();
    }
    writer.finish()?;
    Ok(CommentarySummary {
        books: read.books.len(),
        entries,
        dropped: read.dropped.into_iter().collect(),
    })
}

/// Makes the folder a module is to be written in, if it is not there yet.
fn create_parent(output: &Path) -> Result<(), Error> {
    match output
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
    {
        Some(parent) => std::fs::create_dir_all(parent).map_err(|source| Error::Read {
            path: parent.to_owned(),
            source,
        }),
        None => Ok(()),
    }
}

/// Writes the books of USFM `sources`, each with a name to report it by, as a module.
fn write_module(
    from: &Path,
    sources: &[(String, String)],
    output: &Path,
    info: &ModuleInfo,
    names: &Names,
) -> Result<Summary, Error> {
    let read_error = |path: &Path| {
        let path = path.to_owned();
        move |source| Error::Read { path, source }
    };
    let mut books = Vec::new();
    let mut skipped = Vec::new();
    for (name, source) in sources {
        let mut book = usfm::parse(source);
        if let Some(name) = names.get(&book.code) {
            book.name.clone_from(name);
        }
        match canon::lookup(&book.code) {
            Some(entry) if !book.verses.is_empty() => books.push((entry.position, book)),
            _ => skipped.push(name.clone()),
        }
    }
    if books.is_empty() {
        return Err(Error::NoBooks(from.to_owned()));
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

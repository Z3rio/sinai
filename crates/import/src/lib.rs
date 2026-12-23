//! Turns Bible texts and commentaries published in other formats into module files.

pub mod commentary;
mod corrections;
pub mod cross_references;
pub mod esword;
pub mod guide;
pub mod map;
pub mod nave;
pub mod openbible;
pub mod people_places;
pub mod strongs;
pub mod sword;
pub mod themes;
pub mod tipnr;
pub mod usfm;
mod versification;
pub mod zld;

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

    /// The file is locked: encrypted, or compressed in a way that cannot be undone here. e-Sword
    /// locks the Bibles it sells, and SWORD locks some with a cipher key.
    #[error("{0} is locked (encrypted or compressed), so its text cannot be read")]
    Locked(String),

    /// The file is not a Bible in the format it was taken for, such as an e-Sword commentary.
    #[error("{0} is not an e-Sword Bible")]
    NotABible(String),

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
    /// What was left out: files that are not a book of the Bible, or books and verses the
    /// importer could not place or read.
    pub skipped: Vec<String>,
}

/// Builds a module at `output` from a folder of USFM files, one book per file.
///
/// Files that are not a book of the Bible, such as a preface or a glossary, are left out and
/// listed in the summary. With `strong` false the text's Strong's numbers are left out, for a
/// text whose numbers are not to be trusted.
///
/// A `corrections.tsv` in the folder says what to put right in the text first
/// ([`corrections::apply`]).
pub fn import_usfm_dir(
    dir: &Path,
    output: &Path,
    info: &ModuleInfo,
    strong: bool,
) -> Result<Summary, Error> {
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
    let corrections = dir.join("corrections.tsv");
    if corrections.exists() {
        let list = std::fs::read_to_string(&corrections).map_err(read_error(&corrections))?;
        corrections::apply(&mut sources, &list)?;
    }
    write_module(dir, &sources, output, info, &Names::new(), strong)
}

/// A module id made from a name or abbreviation: lower-case letters and digits, with hyphens
/// between words. `+`, as in "KJV+", becomes "plus".
pub fn identifier(text: &str) -> String {
    let mut id = String::new();
    for c in text.chars() {
        if c.is_ascii_alphanumeric() {
            id.push(c.to_ascii_lowercase());
        } else if c == '+' {
            id.push_str("plus");
        } else if !id.is_empty() && !id.ends_with('-') {
            id.push('-');
        }
    }
    let id = id.trim_end_matches('-');
    if id.is_empty() {
        "bible".to_owned()
    } else {
        id.to_owned()
    }
}

/// Builds a module at `output` from an e-Sword Bible (`.bblx` or `.bbli`). See [`esword`] for
/// what is read; [`esword::read_details`] gives the name, abbreviation and language the file
/// states.
///
/// Book names are English, unless `names` gives one.
pub fn import_esword(
    path: &Path,
    output: &Path,
    info: &ModuleInfo,
    names: &Names,
) -> Result<Summary, Error> {
    esword::import(path, output, info, names)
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
    write_module(root, &sources, output, info, names, true)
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
    strong: bool,
) -> Result<Summary, Error> {
    let read_error = |path: &Path| {
        let path = path.to_owned();
        move |source| Error::Read { path, source }
    };
    let mut books = Vec::new();
    let mut skipped = Vec::new();
    for (name, source) in sources {
        let mut book = usfm::parse(source);
        if !strong {
            for verse in &mut book.verses {
                verse.nodes = usfm::without_strong(std::mem::take(&mut verse.nodes));
            }
        }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identifiers_are_plain() {
        assert_eq!(identifier("KJV+"), "kjvplus");
        assert_eq!(identifier("Svenska 1917 (Bibel)"), "svenska-1917-bibel");
        assert_eq!(identifier("Åäö"), "bible");
    }
}

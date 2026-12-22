//! Adding a Bible from a file, on the desktop: an e-Sword Bible (`.bblx`, `.bbli`) or a SWORD
//! module in the zip it is published in. The file is turned into a module in the app's own
//! folder of added Bibles, next to the notes, and opened at once.

use std::path::{Path, PathBuf};

use bible_core::module::ModuleInfo;
use tauri::{Manager, State};

use bible_service::Service;

use super::{ADDED_MODULES, now};

/// The most a SWORD zip may unpack to. A Bible is a few megabytes; this only stops a zip made
/// to fill the disk.
const UNPACKED_LIMIT: u64 = 512 * 1024 * 1024;

/// Imports the Bible in the file at `path` and adds it to the list. Runs away from the main
/// thread: a whole Bible takes a few seconds to import.
#[tauri::command(async)]
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state and arguments to commands by value"
)]
pub fn add_bible(
    app: tauri::AppHandle,
    service: State<'_, Service>,
    path: PathBuf,
) -> Result<ModuleInfo, String> {
    let library = &service.library;
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("The folder for added Bibles could not be found: {error}."))?
        .join(ADDED_MODULES);
    let known: Vec<ModuleInfo> = library
        .modules()?
        .iter()
        .map(|open| open.info.clone())
        .collect();
    let module = import(&path, &folder, &known)?;
    library.add(&module, true).inspect_err(|_| {
        std::fs::remove_file(&module).ok();
    })
}

/// Takes a Bible the reader added off the list and deletes the module made from it. The file it
/// was added from is left alone.
#[tauri::command]
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands managed state to commands by value"
)]
pub fn remove_bible(service: State<'_, Service>, id: &str) -> Result<(), String> {
    let path = service.library.remove(id)?;
    std::fs::remove_file(&path)
        .map_err(|error| format!("The Bible's file could not be deleted: {error}."))
}

/// The kinds of file that can be added.
enum Kind {
    Esword,
    SwordZip,
    SwordFolder,
}

fn file_name(path: &Path) -> String {
    path.file_name().map_or_else(
        || path.display().to_string(),
        |name| name.to_string_lossy().into_owned(),
    )
}

/// An error from the importer as a sentence: a capital letter, unless it starts with a file's
/// name, and a full stop.
fn sentence(error: &bible_import::Error) -> String {
    let text = error.to_string();
    let text = text.trim_end_matches('.');
    if matches!(
        error,
        bible_import::Error::Locked(_) | bible_import::Error::NotABible(_)
    ) {
        return format!("{text}.");
    }
    let mut chars = text.chars();
    chars.next().map_or_else(String::new, |first| {
        format!("{}{}.", first.to_uppercase(), chars.as_str())
    })
}

/// A folder or file that is removed when it goes out of scope, unless kept.
struct Scratch(Option<PathBuf>);

impl Scratch {
    fn keep(mut self) -> PathBuf {
        self.0.take().unwrap_or_default()
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        if let Some(path) = self.0.take() {
            if path.is_dir() {
                std::fs::remove_dir_all(&path).ok();
            } else {
                std::fs::remove_file(&path).ok();
            }
        }
    }
}

/// Builds a module from the file at `source` in `folder`, under an id no module in `known` has,
/// and returns where it was written.
fn import(source: &Path, folder: &Path, known: &[ModuleInfo]) -> Result<PathBuf, String> {
    let name = file_name(source);
    let extension = source
        .extension()
        .map(|extension| extension.to_string_lossy().to_ascii_lowercase());
    let kind = match extension.as_deref() {
        Some("bblx" | "bbli") => Kind::Esword,
        Some("zip") => Kind::SwordZip,
        _ if source.join("mods.d").is_dir() => Kind::SwordFolder,
        _ => {
            return Err(format!(
                "{name} is not a Bible that can be added. Choose an e-Sword Bible (.bblx or \
                 .bbli) or a SWORD module in its .zip."
            ));
        }
    };
    std::fs::create_dir_all(folder)
        .map_err(|error| format!("The folder for added Bibles could not be made: {error}."))?;

    // A SWORD zip is unpacked into a folder of its own, removed again when done.
    let unpacked = Scratch(match kind {
        Kind::SwordZip => {
            let into = folder.join(format!(".unpacking-{}", now()));
            unzip(source, &into)?;
            Some(into)
        }
        _ => None,
    });
    let root = match kind {
        Kind::Esword | Kind::SwordFolder => source.to_owned(),
        Kind::SwordZip => sword_root(unpacked.0.as_deref().unwrap_or(folder)).ok_or_else(|| {
            format!("{name} holds no SWORD module: there is no mods.d folder in it.")
        })?,
    };
    let mut info = match kind {
        Kind::Esword => bible_import::esword::read_details(&root).map(|details| details.info()),
        Kind::SwordZip | Kind::SwordFolder => {
            bible_import::sword::read_details(&root).map(|details| details.info())
        }
    }
    .map_err(|error| sentence(&error))?;
    if known
        .iter()
        .any(|other| other.name == info.name && other.abbreviation == info.abbreviation)
    {
        return Err(format!("{} is already in the app.", info.name));
    }
    info.id = free_id(&info.id, folder, known);

    // Written under a name the app does not list, and given its own name only once complete.
    let partial = Scratch(Some(folder.join(format!(".{}.importing", info.id))));
    let written = partial.0.clone().unwrap_or_default();
    let names = bible_import::Names::new();
    match kind {
        Kind::Esword => bible_import::import_esword(&root, &written, &info, &names),
        Kind::SwordZip | Kind::SwordFolder => {
            bible_import::import_sword(&root, &written, &info, &names)
        }
    }
    .map_err(|error| sentence(&error))?;
    let module = folder.join(format!("{}.sqlite", info.id));
    std::fs::rename(partial.keep(), &module).map_err(|error| {
        std::fs::remove_file(&written).ok();
        format!("The new Bible could not be saved: {error}.")
    })?;
    Ok(module)
}

/// `id`, or `id-2`, `id-3` and so on: the first that no known module and no file has.
fn free_id(id: &str, folder: &Path, known: &[ModuleInfo]) -> String {
    let taken = |candidate: &str| {
        known.iter().any(|other| other.id == candidate)
            || folder.join(format!("{candidate}.sqlite")).exists()
    };
    if !taken(id) {
        return id.to_owned();
    }
    // There are only so many modules; the bound keeps the search finite.
    (2..=u32::MAX)
        .map(|n| format!("{id}-{n}"))
        .find(|candidate| !taken(candidate))
        .unwrap_or_else(|| format!("{id}-{}", now()))
}

/// The folder with `mods.d` in it: the unpacked folder itself, or one folder down.
fn sword_root(unpacked: &Path) -> Option<PathBuf> {
    if unpacked.join("mods.d").is_dir() {
        return Some(unpacked.to_owned());
    }
    std::fs::read_dir(unpacked)
        .ok()?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .find(|path| path.join("mods.d").is_dir())
}

/// Unpacks the zip at `zip` into the folder `into`. Entries that would land outside it are
/// skipped.
fn unzip(zip: &Path, into: &Path) -> Result<(), String> {
    let name = file_name(zip);
    let file = std::fs::File::open(zip)
        .map_err(|error| format!("{name} could not be opened: {error}."))?;
    let mut archive = zip::ZipArchive::new(file)
        .map_err(|_| format!("{name} is not a zip file that can be opened."))?;
    let damaged = |error: &dyn std::fmt::Display| format!("{name} could not be unpacked: {error}.");
    let mut total = 0u64;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(|error| damaged(&error))?;
        let Some(relative) = entry.enclosed_name() else {
            continue;
        };
        let target = into.join(relative);
        if entry.is_dir() {
            std::fs::create_dir_all(&target).map_err(|error| damaged(&error))?;
            continue;
        }
        total = total.saturating_add(entry.size());
        if total > UNPACKED_LIMIT {
            return Err(format!("{name} unpacks to more than a Bible ever needs."));
        }
        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent).map_err(|error| damaged(&error))?;
        }
        let mut out = std::fs::File::create(&target).map_err(|error| damaged(&error))?;
        std::io::copy(
            &mut std::io::Read::take(&mut entry, UNPACKED_LIMIT),
            &mut out,
        )
        .map_err(|error| damaged(&error))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use std::io::Write as _;

    use bible_service::Library;

    use super::*;

    /// A fresh folder for one test, removed at the end.
    fn folder(name: &str) -> Scratch {
        let path = std::env::temp_dir().join(format!("sinai-adding-{name}-{}", now()));
        std::fs::create_dir_all(&path).unwrap();
        Scratch(Some(path))
    }

    /// Writes a small e-Sword Bible.
    fn esword(at: &Path) {
        rusqlite::Connection::open(at)
            .unwrap()
            .execute_batch(
                "CREATE TABLE Details (Description TEXT, Abbreviation TEXT, Strong BOOL);
                 CREATE TABLE Bible (Book INT, Chapter INT, Verse INT, Scripture TEXT);
                 INSERT INTO Details VALUES ('A Test Bible', 'TB', 0);
                 INSERT INTO Bible VALUES (43, 11, 35, 'Jesus wept.');
                 INSERT INTO Bible VALUES (43, 3, 16,
                     'For God so loved the world, that he gave his only begotten Son.');",
            )
            .unwrap();
    }

    #[test]
    fn an_e_sword_bible_is_added_under_a_free_id() {
        let scratch = folder("esword");
        let dir = scratch.0.clone().unwrap();
        let source = dir.join("test.bblx");
        esword(&source);
        let modules = dir.join("modules");
        let known = vec![ModuleInfo {
            id: "tb".into(),
            name: "Another".into(),
            abbreviation: "TB".into(),
            language: "en".into(),
            license: "Public Domain".into(),
            source: None,
        }];
        let written = import(&source, &modules, &known).unwrap();
        assert_eq!(written, modules.join("tb-2.sqlite"));

        let library = Library::open(&dir.join("nothing-bundled"), Some(&modules));
        let listed = library.modules().unwrap();
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].info.name, "A Test Bible");
        assert!(listed[0].added);
        // Nothing half-made is left behind.
        let leftovers: Vec<_> = std::fs::read_dir(&modules).unwrap().collect();
        assert_eq!(leftovers.len(), 1);

        // The same Bible again is refused.
        let again = import(&source, &modules, &[listed[0].info.clone()]).unwrap_err();
        assert_eq!(again, "A Test Bible is already in the app.");
    }

    #[test]
    fn a_locked_or_unknown_file_gives_a_plain_message() {
        let scratch = folder("locked");
        let dir = scratch.0.clone().unwrap();
        let locked = dir.join("niv.bblx");
        std::fs::write(&locked, [7u8; 4096]).unwrap();
        assert_eq!(
            import(&locked, &dir.join("modules"), &[]).unwrap_err(),
            "niv.bblx is locked (encrypted or compressed), so its text cannot be read."
        );
        let other = dir.join("notes.txt");
        std::fs::write(&other, "hello").unwrap();
        assert!(
            import(&other, &dir.join("modules"), &[])
                .unwrap_err()
                .starts_with("notes.txt is not a Bible that can be added.")
        );
        // Nothing is left in the folder after a failure.
        let leftovers: Vec<_> = std::fs::read_dir(dir.join("modules")).unwrap().collect();
        assert!(leftovers.is_empty());
    }

    #[test]
    fn a_zip_is_unpacked_safely() {
        let scratch = folder("zip");
        let dir = scratch.0.clone().unwrap();
        let zipped = dir.join("kjva.zip");
        {
            let mut writer = zip::ZipWriter::new(std::fs::File::create(&zipped).unwrap());
            let options = zip::write::SimpleFileOptions::default();
            writer.start_file("mods.d/kjva.conf", options).unwrap();
            writer.write_all(b"[KJVA]\nModDrv=RawText\n").unwrap();
            writer.start_file("../outside.txt", options).unwrap();
            writer.write_all(b"never").unwrap();
            writer.finish().unwrap();
        }
        let into = dir.join("unpacked");
        unzip(&zipped, &into).unwrap();
        assert!(into.join("mods.d").join("kjva.conf").is_file());
        assert!(!dir.join("outside.txt").exists());
        assert_eq!(sword_root(&into), Some(into.clone()));

        // A module SWORD stores some other way is refused with what it is.
        let error = import(&zipped, &dir.join("modules"), &[]).unwrap_err();
        assert!(error.contains("ModDrv=RawText"), "{error}");
    }

    #[test]
    fn added_bibles_can_be_removed_but_not_while_read() {
        let scratch = folder("remove");
        let dir = scratch.0.clone().unwrap();
        let source = dir.join("test.bblx");
        esword(&source);
        let modules = dir.join("modules");
        let bundled = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/modules");
        let library = Library::open(&bundled, Some(&modules));
        let written = import(&source, &modules, &[]).unwrap();
        let info = library.add(&written, true).unwrap();
        assert_eq!(info.id, "tb");
        assert!(
            library
                .modules()
                .unwrap()
                .iter()
                .any(|open| open.info.id == "tb")
        );

        assert!(library.remove("kjv").is_err(), "a bundled Bible stays");
        library.choose("tb").unwrap();
        assert!(library.remove("tb").is_err(), "the Bible being read stays");
        library.choose("kjv").unwrap();
        assert_eq!(library.remove("tb").unwrap(), written);
        assert!(
            library
                .modules()
                .unwrap()
                .iter()
                .all(|open| open.info.id != "tb")
        );
    }
}

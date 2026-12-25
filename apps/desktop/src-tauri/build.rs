use std::ffi::OsStr;
use std::fmt::Write as _;
use std::path::PathBuf;
use std::{env, fs, path::Path};

use sha2::{Digest, Sha256};

fn main() {
    bundled_modules();
    film_drawings();
    tauri_build::build();
}

/// What is in a folder, in the order of its names.
fn sorted(folder: &Path) -> Vec<PathBuf> {
    let mut found: Vec<PathBuf> = fs::read_dir(folder)
        .unwrap_or_else(|error| panic!("{} could not be read: {error}", folder.display()))
        .filter_map(|entry| Some(entry.ok()?.path()))
        .collect();
    found.sort();
    found
}

/// Every drawing of every film (`../src/film/art`) with its size and SHA-256, for what fetches the
/// ones that did not come with the app (`src/films.rs`). Written here, from the drawings
/// themselves, at every build: a film that is added or drawn anew is listed with no step of
/// anyone's, and a checksum cannot be an old one.
fn film_drawings() {
    let art = Path::new("../src/film/art");
    println!("cargo:rerun-if-changed={}", art.display());
    // A drawing is fetched and saved by its name, so the name is one that is the same everywhere.
    let plain = |path: &Path| {
        let name = path.file_stem().and_then(OsStr::to_str).unwrap_or_default();
        assert!(
            !name.is_empty()
                && name
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'),
            "{} is fetched by its name: small letters, figures and - only",
            path.display()
        );
        name.to_owned()
    };
    let mut listed = Vec::new();
    for folder in sorted(art).into_iter().filter(|path| path.is_dir()) {
        let film = plain(&folder);
        for file in sorted(&folder) {
            if file.extension() != Some(OsStr::new("webp")) {
                continue;
            }
            let bytes = fs::read(&file)
                .unwrap_or_else(|error| panic!("{} could not be read: {error}", file.display()));
            let sum = Sha256::digest(&bytes)
                .iter()
                .fold(String::new(), |mut hex, byte| {
                    let _ = write!(hex, "{byte:02x}");
                    hex
                });
            listed.push(format!(
                r#"{{"art":"{film}/{}","size":{},"sha256":"{sum}"}}"#,
                plain(&file),
                bytes.len()
            ));
        }
    }
    let out = env::var("OUT_DIR").expect("Cargo sets OUT_DIR for build scripts");
    fs::write(
        Path::new(&out).join("film_drawings.json"),
        format!("[{}]", listed.join(",")),
    )
    .expect("the list of the films' drawings could not be written");
}

/// The names of the bundled modules, for Android, where the assets of the app package cannot be
/// listed (`src/android.rs`).
fn bundled_modules() {
    println!("cargo:rerun-if-changed=resources/modules");
    let mut names: Vec<String> = fs::read_dir("resources/modules")
        .map(|entries| {
            entries
                .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
                .collect()
        })
        .unwrap_or_default();
    names.sort();
    let out = env::var("OUT_DIR").expect("Cargo sets OUT_DIR for build scripts");
    fs::write(
        Path::new(&out).join("bundled_modules.rs"),
        format!("const BUNDLED_MODULES: &[&str] = &{names:?};\n"),
    )
    .expect("the list of bundled modules could not be written");
}

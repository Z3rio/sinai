use std::{env, fs, path::Path};

fn main() {
    bundled_modules();
    tauri_build::build();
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

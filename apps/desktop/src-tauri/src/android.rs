//! On Android the bundled modules are assets inside the app package, which SQLite cannot open.
//! They are copied out into the app's own folder, once for each version of the app.

use std::{
    fs,
    path::{Path, PathBuf},
};

use tauri::{App, Manager};
use tauri_plugin_fs::FsExt;

include!(concat!(env!("OUT_DIR"), "/bundled_modules.rs"));

/// The folder the bundled modules are read from, copied out of `assets` if this version has not
/// done so yet.
pub fn unpack(app: &App, assets: &Path) -> tauri::Result<PathBuf> {
    let folder = app.path().app_data_dir()?.join("bundled");
    let stamp = folder.join("version");
    let version = app.package_info().version.to_string();
    if fs::read_to_string(&stamp).ok().as_deref() == Some(version.as_str()) {
        return Ok(folder);
    }
    // Afresh, so a module an update no longer bundles does not linger.
    if folder.exists() {
        fs::remove_dir_all(&folder)?;
    }
    fs::create_dir_all(&folder)?;
    for name in BUNDLED_MODULES {
        let bytes = app.fs().read(assets.join(name))?;
        fs::write(folder.join(name), bytes)?;
    }
    // Written last, so a copy cut short is made again at the next start.
    fs::write(stamp, version)?;
    Ok(folder)
}

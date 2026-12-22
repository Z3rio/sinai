//! Updates on a computer. A release asks GitHub whether a newer one is out and installs it when
//! the reader says so. Phones update through their stores, and a copy built by hand has no key to
//! trust an update with (`plugins.updater.pubkey` is filled in by the release workflow), so
//! neither looks.

use serde::Serialize;
use tauri::AppHandle;

/// A newer version, ready to install.
#[derive(Serialize)]
pub struct AvailableUpdate {
    version: String,
}

/// Whether this copy updates itself: a release for a computer, built with its update key.
#[tauri::command]
#[expect(
    clippy::needless_pass_by_value,
    reason = "Tauri hands a command the app by value"
)]
pub fn updates_here(app: AppHandle) -> bool {
    cfg!(desktop)
        && app
            .config()
            .plugins
            .0
            .get("updater")
            .and_then(|updater| updater.get("pubkey"))
            .and_then(|key| key.as_str())
            .is_some_and(|key| !key.is_empty())
}

/// Asks whether a newer version is out.
#[cfg(desktop)]
#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<AvailableUpdate>, String> {
    Ok(newer(&app).await?.map(|update| AvailableUpdate {
        version: update.version,
    }))
}

/// Downloads the newer version, installs it and starts it.
#[cfg(desktop)]
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = newer(&app)
        .await?
        .ok_or_else(|| "Sinai is up to date.".to_owned())?;
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|error| format!("The update could not be installed: {error}."))?;
    // An AppImage runs with its own libraries ahead of the system's, and a plain restart hands
    // them on: the new one then dies in the system's `env`, which is newer than they are.
    #[cfg(target_os = "linux")]
    if let Some(appimage) = tauri::Manager::env(&app).appimage
        && std::process::Command::new(appimage)
            .env_remove("LD_LIBRARY_PATH")
            .spawn()
            .is_ok()
    {
        app.exit(0);
        return Ok(());
    }
    app.restart();
}

#[cfg(desktop)]
async fn newer(app: &AppHandle) -> Result<Option<tauri_plugin_updater::Update>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let failed = |error: tauri_plugin_updater::Error| {
        format!("Sinai could not look for an update: {error}.")
    };
    app.updater().map_err(failed)?.check().await.map_err(failed)
}

//! What Android needs done its own way.
//!
//! The bundled modules are assets inside the app package, which SQLite cannot open. They are
//! copied out into the app's own folder, once for each version of the app. And its web view has no
//! `navigator.share`, so the share sheet is opened from here.

use std::{
    fs,
    path::{Path, PathBuf},
};

use jni::{JNIEnv, objects::JObject};
use tauri::{App, Manager, WebviewWindow};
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

/// Opens the share sheet with `text`, for the reader to choose where it goes.
#[tauri::command]
pub fn share(window: WebviewWindow, text: String) -> Result<(), String> {
    window
        .with_webview(move |webview| {
            webview.jni_handle().exec(move |env, activity, _| {
                if open_share_sheet(env, activity, &text).is_err() {
                    // Left standing, a Java exception closes the app at the next call.
                    env.exception_clear().ok();
                }
            });
        })
        .map_err(|error| error.to_string())
}

fn open_share_sheet(env: &mut JNIEnv, activity: &JObject, text: &str) -> jni::errors::Result<()> {
    const INTENT: &str = "android/content/Intent";
    let action = env.new_string("android.intent.action.SEND")?;
    let intent = env.new_object(INTENT, "(Ljava/lang/String;)V", &[(&action).into()])?;
    let kind = env.new_string("text/plain")?;
    env.call_method(
        &intent,
        "setType",
        "(Ljava/lang/String;)Landroid/content/Intent;",
        &[(&kind).into()],
    )?;
    let extra = env.new_string("android.intent.extra.TEXT")?;
    let text = env.new_string(text)?;
    env.call_method(
        &intent,
        "putExtra",
        "(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;",
        &[(&extra).into(), (&text).into()],
    )?;
    let sheet = env
        .call_static_method(
            INTENT,
            "createChooser",
            "(Landroid/content/Intent;Ljava/lang/CharSequence;)Landroid/content/Intent;",
            &[(&intent).into(), (&JObject::null()).into()],
        )?
        .l()?;
    env.call_method(
        activity,
        "startActivity",
        "(Landroid/content/Intent;)V",
        &[(&sheet).into()],
    )?;
    Ok(())
}

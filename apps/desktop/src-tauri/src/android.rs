//! What Android needs done its own way.
//!
//! The bundled modules are assets inside the app package, which SQLite cannot open. They are
//! copied out into the app's own folder, once for each version of the app. And its web view has no
//! `navigator.share`, so the share sheet is opened from here.

use std::{
    fs,
    path::{Path, PathBuf},
};

use jni::{
    JNIEnv,
    objects::{JObject, JValue},
};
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

/// What is handed to the share sheet.
enum Shared {
    Text(String),
    /// A picture, by its address in the app's file provider.
    Picture(String),
}

/// Opens the share sheet with `text`, for the reader to choose where it goes.
#[tauri::command]
pub fn share(window: WebviewWindow, text: String) -> Result<(), String> {
    hand_over(&window, Shared::Text(text))
}

/// Opens the share sheet with `picture`. It is put where the file provider of Tauri's Android
/// project (`res/xml/file_paths.xml`) lets the app chosen read it, over the last one shared.
#[tauri::command(async)]
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands the window to commands by value"
)]
pub fn share_picture(window: WebviewWindow, name: String, picture: Vec<u8>) -> Result<(), String> {
    // A name alone: the page must not choose the folder.
    let name = Path::new(&name)
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or("The picture has no name.")?;
    let folder = window
        .path()
        .app_cache_dir()
        .map_err(|error| error.to_string())?
        .join("pictures");
    if folder.exists() {
        fs::remove_dir_all(&folder).map_err(|error| error.to_string())?;
    }
    fs::create_dir_all(&folder)
        .and_then(|()| fs::write(folder.join(name), picture))
        .map_err(|error| error.to_string())?;
    let provider = &window.config().identifier;
    hand_over(
        &window,
        Shared::Picture(format!(
            "content://{provider}.fileprovider/my_cache_images/pictures/{name}"
        )),
    )
}

fn hand_over(window: &WebviewWindow, shared: Shared) -> Result<(), String> {
    window
        .with_webview(move |webview| {
            webview.jni_handle().exec(move |env, activity, _| {
                if open_share_sheet(env, activity, &shared).is_err() {
                    // Left standing, a Java exception closes the app at the next call.
                    env.exception_clear().ok();
                }
            });
        })
        .map_err(|error| error.to_string())
}

fn open_share_sheet(
    env: &mut JNIEnv,
    activity: &JObject,
    shared: &Shared,
) -> jni::errors::Result<()> {
    const INTENT: &str = "android/content/Intent";
    let action = env.new_string("android.intent.action.SEND")?;
    let intent = env.new_object(INTENT, "(Ljava/lang/String;)V", &[(&action).into()])?;
    let kind = env.new_string(match shared {
        Shared::Text(_) => "text/plain",
        Shared::Picture(_) => "image/png",
    })?;
    env.call_method(
        &intent,
        "setType",
        "(Ljava/lang/String;)Landroid/content/Intent;",
        &[(&kind).into()],
    )?;
    match shared {
        Shared::Text(text) => {
            let extra = env.new_string("android.intent.extra.TEXT")?;
            let text = env.new_string(text)?;
            env.call_method(
                &intent,
                "putExtra",
                "(Ljava/lang/String;Ljava/lang/String;)Landroid/content/Intent;",
                &[(&extra).into(), (&text).into()],
            )?;
        }
        Shared::Picture(address) => attach(env, &intent, address)?,
    }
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

/// Puts the picture at `address` in `intent`, with leave for whoever receives it to read it: as
/// what is sent, and as the clip the share sheet shows.
fn attach(env: &mut JNIEnv, intent: &JObject, address: &str) -> jni::errors::Result<()> {
    const READ: i32 = 1; // Intent.FLAG_GRANT_READ_URI_PERMISSION
    let address = env.new_string(address)?;
    let uri = env
        .call_static_method(
            "android/net/Uri",
            "parse",
            "(Ljava/lang/String;)Landroid/net/Uri;",
            &[(&address).into()],
        )?
        .l()?;
    let extra = env.new_string("android.intent.extra.STREAM")?;
    env.call_method(
        intent,
        "putExtra",
        "(Ljava/lang/String;Landroid/os/Parcelable;)Landroid/content/Intent;",
        &[(&extra).into(), (&uri).into()],
    )?;
    let clip = env
        .call_static_method(
            "android/content/ClipData",
            "newRawUri",
            "(Ljava/lang/CharSequence;Landroid/net/Uri;)Landroid/content/ClipData;",
            &[(&JObject::null()).into(), (&uri).into()],
        )?
        .l()?;
    env.call_method(
        intent,
        "setClipData",
        "(Landroid/content/ClipData;)V",
        &[(&clip).into()],
    )?;
    env.call_method(
        intent,
        "addFlags",
        "(I)Landroid/content/Intent;",
        &[JValue::Int(READ)],
    )?;
    Ok(())
}

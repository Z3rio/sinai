//! Keeping a verse's picture, drawn in the web view: on a computer, in a file the reader names.

use tauri_plugin_dialog::DialogExt;

use tauri::WebviewWindow;

/// Asks where to save `picture`, offering `name`, and writes it there. False when the reader
/// chose nowhere. Runs away from the main thread, which the system's own window needs.
#[tauri::command(async)]
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands the window to commands by value"
)]
pub fn save_picture(window: WebviewWindow, name: String, picture: Vec<u8>) -> Result<bool, String> {
    let Some(path) = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(name)
        .add_filter("Picture", &["png"])
        .blocking_save_file()
    else {
        return Ok(false);
    };
    path.into_path()
        .map_err(|error| error.to_string())
        .and_then(|path| std::fs::write(path, picture).map_err(|error| error.to_string()))
        .map(|()| true)
}

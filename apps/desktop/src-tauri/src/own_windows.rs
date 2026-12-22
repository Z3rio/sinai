//! Windows of their own: a text pane taken out of the workspace into a second window, say a
//! second translation on another screen. Such a window is the whole app, opened on that text;
//! the page reads what it was opened on from its address and keeps nothing of its own
//! (`apps/desktop/src/remember.ts`).

use std::sync::atomic::{AtomicU32, Ordering};

use tauri::{AppHandle, WebviewUrl, WebviewWindowBuilder};

/// What the labels of windows of their own start with. The capabilities name them by it.
const LABEL: &str = "pane-";

static OPENED: AtomicU32 = AtomicU32::new(0);

/// A translation's id or a book's code: letters, digits, `-` and `_`, safe in an address as
/// they are.
fn plain(text: &str) -> bool {
    !text.is_empty()
        && text
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// The page's address for a window of its own on `book` `chapter` in `translation`.
fn address(label: &str, translation: &str, book: &str, chapter: u16) -> Result<String, String> {
    if !plain(translation) || !plain(book) {
        return Err(format!("There is no text {translation} {book} to open."));
    }
    Ok(format!(
        "index.html?window={label}&translation={translation}&book={book}&chapter={chapter}"
    ))
}

/// Opens a window of its own on `book` `chapter` in `translation`, framed as the main window
/// is: the app's own title bar on Windows and Linux, the system's over the heads on macOS.
///
/// Async, so it runs off the main thread: on Windows, making a window from a command that runs
/// on it deadlocks the new web view, which then stays blank.
#[tauri::command(async)]
#[allow(clippy::needless_pass_by_value)] // Tauri hands a command its arguments by value.
pub fn open_window(
    app: AppHandle,
    translation: String,
    book: String,
    chapter: u16,
) -> Result<(), String> {
    let label = format!("{LABEL}{}", OPENED.fetch_add(1, Ordering::Relaxed) + 1);
    let page = address(&label, &translation, &book, chapter)?;
    let builder = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(page.into()))
        .title("Sinai")
        .inner_size(1000.0, 760.0)
        .min_inner_size(760.0, 520.0);
    // Keep in step with the main window in tauri.conf.json and tauri.macos.conf.json.
    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(18.0, 33.0));
    #[cfg(not(target_os = "macos"))]
    let builder = builder.decorations(false).shadow(true);
    builder
        .build()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::unwrap_used,
        reason = "a test should stop at the first thing that is not as expected"
    )]

    use super::*;

    #[test]
    fn a_window_is_opened_on_a_plain_place_only() {
        assert_eq!(
            address("pane-1", "kjv", "JHN", 3).unwrap(),
            "index.html?window=pane-1&translation=kjv&book=JHN&chapter=3"
        );
        assert!(address("pane-1", "kjv&window=main", "JHN", 3).is_err());
        assert!(address("pane-1", "kjv", "", 3).is_err());
    }
}

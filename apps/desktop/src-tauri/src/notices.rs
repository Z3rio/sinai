//! The day's reminder on an iPhone. The page says when each notice is due and with what words
//! (`src/reminder.ts`), and the phone shows it with Sinai closed. Android's is `Reminder.kt`,
//! which reads the day's verse when its hour comes; an iPhone wants each day's words up front.

mod phone;

use tauri::{AppHandle, Emitter};

pub use phone::Notice;

/// Opens Today when a notice is pressed, the way a widget's press opens its verse: the page is
/// told the address it listens for (`onOpenedAt` in `src/api.ts`). A press that starts Sinai needs
/// no telling, since Sinai opens on Today.
pub fn watch(app: &AppHandle) {
    let app = app.clone();
    phone::watch(move || {
        let _ = app.emit("deep-link://new-url", ["sinai://today"]);
    });
}

/// Whether the phone lets Sinai show notices.
#[tauri::command(async)]
pub fn reminder_allowed() -> bool {
    phone::allowed()
}

/// Asks the phone's leave, which it puts to the reader the first time only. Whether it is given.
#[tauri::command(async)]
pub fn ask_reminder() -> bool {
    phone::ask()
}

/// The notices of the coming days, in place of those set before.
#[tauri::command(async)]
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri hands a command its arguments by value"
)]
pub fn set_reminder(notices: Vec<Notice>) {
    phone::set(&notices);
}

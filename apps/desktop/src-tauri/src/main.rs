// Without this a console window opens next to the app in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    bible_desktop_lib::run();
}

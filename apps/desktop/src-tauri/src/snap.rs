//! Windows 11 offers its snap layouts when the pointer rests on a window's maximise button. Ours
//! is drawn by the page, inside the web view's own window, so Windows cannot tell it is one. A
//! small window of our own, invisible, lies over it and answers that it is the maximise button
//! (`HTMAXBUTTON`); it maximises and restores the window itself, and tells the page where the
//! pointer is, so the page can light the button as it would on hover.
//!
//! Tauri lays a window of the same kind along the edges for resizing (`TAURI_DRAG_RESIZE_BORDERS`).
//! Ours goes just under it, so the thin strip at the top still resizes.
//!
//! Here too is a window's icon in the taskbar, which Tauri leaves out.
//!
//! The only unsafe code in Sinai: every call into Windows is unsafe.
#![allow(unsafe_code)]

use std::sync::OnceLock;
use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Emitter, Manager, Runtime, WebviewWindow, Window};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    TME_LEAVE, TME_NONCLIENT, TRACKMOUSEEVENT, TrackMouseEvent,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, FindWindowExW, GetParent, HTMAXBUTTON, HWND_TOP, ICON_BIG,
    IDC_ARROW, IDI_APPLICATION, IsZoomed, LoadCursorW, LoadIconW, PostMessageW, RegisterClassExW,
    SC_MAXIMIZE, SC_RESTORE, SW_HIDE, SWP_NOACTIVATE, SWP_SHOWWINDOW, SendMessageW, SetWindowPos,
    ShowWindow, WINDOW_EX_STYLE, WM_NCHITTEST, WM_NCLBUTTONDBLCLK, WM_NCLBUTTONDOWN,
    WM_NCLBUTTONUP, WM_NCMOUSELEAVE, WM_NCMOUSEMOVE, WM_SETICON, WM_SYSCOMMAND, WNDCLASSEXW,
    WS_CHILD, WS_CLIPSIBLINGS,
};
use windows::core::{PCWSTR, w};

const CLASS: PCWSTR = w!("SINAI_MAXIMISE_BUTTON");
const RESIZE_BORDERS: PCWSTR = w!("TAURI_DRAG_RESIZE_BORDERS");
/// The event the page hears: "hover", "press" or "none".
const EVENT: &str = "maximise-button";

static APP: OnceLock<AppHandle> = OnceLock::new();
static TRACKING: AtomicBool = AtomicBool::new(false);
static PRESSED: AtomicBool = AtomicBool::new(false);

/// Gives a window its large icon, which the taskbar shows. Tauri sets only the small one, and
/// Windows then guesses: straight after an install the taskbar had a blank icon.
pub fn show_in_taskbar<R: Runtime>(window: &Window<R>) {
    let Ok(handle) = window.hwnd() else { return };
    unsafe {
        let Ok(program) = GetModuleHandleW(None) else {
            return;
        };
        // Tauri's build files the app's own icon in the program under this number.
        if let Ok(icon) = LoadIconW(Some(program.into()), IDI_APPLICATION) {
            SendMessageW(
                handle,
                WM_SETICON,
                Some(WPARAM(ICON_BIG as usize)),
                Some(LPARAM(icon.0 as isize)),
            );
        }
    }
}

/// Lays the maximise button's stand-in over it: `rect` is the button's x, y, width and height in
/// physical pixels from the window's top left corner, or `None` to take it away.
#[tauri::command]
#[allow(clippy::needless_pass_by_value)] // Tauri hands a command its window by value.
pub fn place_maximise_button(window: WebviewWindow, rect: Option<[i32; 4]>) {
    let _ = APP.set(window.app_handle().clone());
    let Ok(parent) = window.hwnd() else { return };
    // A window handle is not Send; the number is. Windows belong to the thread that made them,
    // which must be the one running the window's messages.
    let parent = parent.0 as isize;
    let _ = window.run_on_main_thread(move || unsafe { place(HWND(parent as _), rect) });
}

unsafe fn place(parent: HWND, rect: Option<[i32; 4]>) {
    unsafe {
        let Some(button) = stand_in(parent) else {
            return;
        };
        let Some([x, y, width, height]) = rect else {
            let _ = ShowWindow(button, SW_HIDE);
            return;
        };
        let above =
            FindWindowExW(Some(parent), None, RESIZE_BORDERS, PCWSTR::null()).unwrap_or(HWND_TOP);
        let _ = SetWindowPos(
            button,
            Some(above),
            x,
            y,
            width,
            height,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        );
    }
}

/// The stand-in over `parent`'s maximise button, made the first time it is asked for.
unsafe fn stand_in(parent: HWND) -> Option<HWND> {
    unsafe {
        if let Ok(found) = FindWindowExW(Some(parent), None, CLASS, PCWSTR::null()) {
            return Some(found);
        }
        let instance = GetModuleHandleW(None).ok()?;
        let class = WNDCLASSEXW {
            cbSize: size_u32::<WNDCLASSEXW>(),
            lpfnWndProc: Some(stand_in_messages),
            hInstance: instance.into(),
            hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(),
            lpszClassName: CLASS,
            ..Default::default()
        };
        // Fails only when the class is registered already, which is as good.
        RegisterClassExW(&raw const class);
        // No background and no painting: the page's own button shows through.
        CreateWindowExW(
            WINDOW_EX_STYLE::default(),
            CLASS,
            PCWSTR::null(),
            WS_CHILD | WS_CLIPSIBLINGS,
            0,
            0,
            0,
            0,
            Some(parent),
            None,
            Some(instance.into()),
            None,
        )
        .ok()
    }
}

unsafe extern "system" fn stand_in_messages(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    unsafe {
        match message {
            WM_NCHITTEST => return LRESULT(HTMAXBUTTON.try_into().unwrap_or_default()),
            WM_NCMOUSEMOVE => {
                if !TRACKING.swap(true, Ordering::Relaxed) {
                    let mut leave = TRACKMOUSEEVENT {
                        cbSize: size_u32::<TRACKMOUSEEVENT>(),
                        dwFlags: TME_LEAVE | TME_NONCLIENT,
                        hwndTrack: window,
                        dwHoverTime: 0,
                    };
                    let _ = TrackMouseEvent(&raw mut leave);
                    tell(
                        window,
                        if PRESSED.load(Ordering::Relaxed) {
                            "press"
                        } else {
                            "hover"
                        },
                    );
                }
            }
            WM_NCMOUSELEAVE => {
                TRACKING.store(false, Ordering::Relaxed);
                PRESSED.store(false, Ordering::Relaxed);
                tell(window, "none");
            }
            // Left to Windows, a press here would maximise this little window inside the big one.
            WM_NCLBUTTONDOWN | WM_NCLBUTTONDBLCLK => {
                PRESSED.store(true, Ordering::Relaxed);
                tell(window, "press");
                return LRESULT(0);
            }
            WM_NCLBUTTONUP => {
                if PRESSED.swap(false, Ordering::Relaxed)
                    && let Ok(parent) = GetParent(window)
                {
                    let command = if IsZoomed(parent).as_bool() {
                        SC_RESTORE
                    } else {
                        SC_MAXIMIZE
                    };
                    let _ = PostMessageW(
                        Some(parent),
                        WM_SYSCOMMAND,
                        WPARAM(command.try_into().unwrap_or_default()),
                        LPARAM(0),
                    );
                }
                tell(window, "hover");
                return LRESULT(0);
            }
            _ => {}
        }
        DefWindowProcW(window, message, wparam, lparam)
    }
}

/// A structure's size, as Windows asks for it.
fn size_u32<T>() -> u32 {
    u32::try_from(size_of::<T>()).unwrap_or(u32::MAX)
}

/// Tells the window `stand_in` lies in where the pointer is, and no other window.
fn tell(stand_in: HWND, pointer: &str) {
    let Some(app) = APP.get() else { return };
    let Ok(parent) = (unsafe { GetParent(stand_in) }) else {
        return;
    };
    let owner = app
        .webview_windows()
        .into_values()
        .find(|window| window.hwnd().is_ok_and(|handle| handle.0 == parent.0));
    if let Some(window) = owner {
        let _ = app.emit_to(window.label(), EVENT, pointer);
    }
}

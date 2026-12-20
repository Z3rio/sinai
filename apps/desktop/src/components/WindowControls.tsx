import { getCurrentWindow } from "@tauri-apps/api/window";
import { type MouseEvent, useEffect, useState } from "react";

/**
 * Whether the app draws the window's title bar itself. On Windows and Linux the window has no
 * frame of its own (see `tauri.conf.json`), so the app puts minimise, maximise and close in the
 * corner. On macOS the system's traffic lights stay, and on phones there is no title bar; in a
 * plain browser, during development, there is no window to control.
 */
export function drawsOwnTitleBar(): boolean {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return false;
  const agent = navigator.userAgent;
  return /Windows|Linux|X11/.test(agent) && !/Android/.test(agent);
}

/** Pressing a control must not take focus from what the reader was doing. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * Minimise, maximise or restore, and close, in the Windows 11 manner: 46px buttons the height of
 * the top bar in the window's top right corner. They go quieter while the window is in the
 * background.
 */
export function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    let live = true;
    const readMaximized = () => {
      void appWindow.isMaximized().then((now) => {
        if (live) setMaximized(now);
      });
    };
    readMaximized();
    void appWindow.isFocused().then((now) => {
      if (live) setFocused(now);
    });
    // Maximising, restoring and snapping all resize the window, whoever did it.
    const stops = [
      appWindow.onResized(readMaximized),
      appWindow.onFocusChanged(({ payload }) => setFocused(payload)),
    ];
    return () => {
      live = false;
      for (const stop of stops) void stop.then((unlisten) => unlisten());
    };
  }, []);

  const resizeLabel = maximized ? "Restore" : "Maximise";

  // Out of the tab order, as the system's own caption buttons are: Alt+F4 and Win+arrows remain.
  return (
    <div className="window-controls" data-focused={focused}>
      <button
        type="button"
        tabIndex={-1}
        className="caption-button"
        aria-label="Minimise"
        title="Minimise"
        onMouseDown={keepFocus}
        onClick={() => void getCurrentWindow().minimize()}
      >
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M0 5.5h10" />
        </svg>
      </button>
      <button
        type="button"
        tabIndex={-1}
        className="caption-button"
        aria-label={resizeLabel}
        title={resizeLabel}
        onMouseDown={keepFocus}
        onClick={() => void getCurrentWindow().toggleMaximize()}
      >
        {maximized ? (
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <rect x="0.5" y="2.5" width="7" height="7" rx="1.25" />
            <path d="M2.5 2.5V1.75c0-.69.56-1.25 1.25-1.25h4.5c.69 0 1.25.56 1.25 1.25v4.5c0 .69-.56 1.25-1.25 1.25H7.5" />
          </svg>
        ) : (
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" />
          </svg>
        )}
      </button>
      <button
        type="button"
        tabIndex={-1}
        className="caption-button caption-close"
        aria-label="Close"
        title="Close"
        onMouseDown={keepFocus}
        onClick={() => void getCurrentWindow().close()}
      >
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />
        </svg>
      </button>
    </div>
  );
}

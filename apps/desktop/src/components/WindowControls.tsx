import { getCurrentWindow } from "@tauri-apps/api/window";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { type MaximiseButtonPointer, onMaximiseButtonPointer, placeMaximiseButton } from "../api";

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

/**
 * Whether the system's window buttons lie over the app's own heads: on macOS, where the window's
 * title bar is an overlay (`tauri.macos.conf.json`) and the traffic lights sit in the sidebar's
 * head. Not on an iPad, whose web view also calls itself a Mac.
 */
export function overlaysTitleBar(): boolean {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return false;
  return /Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) < 2;
}

/**
 * On Windows a native stand-in lies over the maximise button, so that Windows 11 offers its snap
 * layouts when the pointer rests there (src-tauri/src/snap.rs).
 */
const offersSnapLayouts = () => /Windows/.test(navigator.userAgent);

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
  const resize = useRef<HTMLButtonElement>(null);
  const [pointer, setPointer] = useState<MaximiseButtonPointer>("none");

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

  // The stand-in follows the button: it moves when the window is resized and when the look
  // changes (Inset sets the controls in from the corner). It reaches up to the window's edge, as
  // the button does.
  useEffect(() => {
    const button = resize.current;
    if (!offersSnapLayouts() || button === null) return;
    let frame = 0;
    const place = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = button.getBoundingClientRect();
        const scale = window.devicePixelRatio;
        const left = Math.round(box.left * scale);
        const right = Math.round(box.right * scale);
        void placeMaximiseButton([left, 0, right - left, Math.round(box.bottom * scale)]);
      });
    };
    place();
    window.addEventListener("resize", place);
    const looks = new MutationObserver(place);
    looks.observe(document.documentElement, { attributes: true });
    const stop = onMaximiseButtonPointer(setPointer);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      looks.disconnect();
      void stop.then((unlisten) => unlisten());
      void placeMaximiseButton(null);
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
        ref={resize}
        type="button"
        tabIndex={-1}
        className="caption-button"
        data-pointer={pointer === "none" ? undefined : pointer}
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

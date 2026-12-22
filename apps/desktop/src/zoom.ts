import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { create } from "zustand";
import { commandKey } from "./components/Shortcut";
import { drawsOwnTitleBar, overlaysTitleBar } from "./components/WindowControls";
import { recall, remember } from "./remember";
import { anchorAt, coveredOf, lineOf, spansOf } from "./workspace/scrolling";

/*
 * Zooming in and out. In the app on a computer the whole window is zoomed, as a browser zooms a
 * page: Ctrl with +, − and 0, or with the wheel. Elsewhere, on a phone or a tablet and on the
 * web, only the text to read grows (`--text-size` in the style sheets), so its lines still fit
 * the screen: a pinch on the page, or the buttons in the settings. A browser on a computer has
 * keys of its own for the rest.
 */

/** The sizes there are, smallest first. 1 is the size the app is drawn at. */
export const LEVELS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const;
const SMALLEST = LEVELS[0];
const LARGEST = 2;

/** Whether zooming takes the whole window, or the text alone. */
export const zoomsWindow = () => drawsOwnTitleBar() || overlaysTitleBar();

/** The size closest to `wanted`. */
export function nearest(wanted: number): number {
  return LEVELS.reduce<number>(
    (best, level) => (Math.abs(level - wanted) < Math.abs(best - wanted) ? level : best),
    1,
  );
}

/** The size one step larger or smaller than `level`, or `level` itself at the end. */
export function stepped(level: number, way: 1 | -1): number {
  if (way === 1) return LEVELS.find((other) => other > level) ?? LARGEST;
  return [...LEVELS].reverse().find((other) => other < level) ?? SMALLEST;
}

/** What a key press asks for: a step in or out, 0 for the size the app is drawn at, or nothing. */
export function zoomKey(event: KeyboardEvent): 1 | -1 | 0 | null {
  if (!commandKey(event) || event.altKey) return null;
  // On many keyboards + is Shift with =, so = alone is taken for it, as browsers do.
  if (event.key === "+" || event.key === "=") return 1;
  if (event.key === "-" || event.key === "_") return -1;
  return event.key === "0" ? 0 : null;
}

export function applyZoom(level: number): void {
  const { style } = document.documentElement;
  if (zoomsWindow()) {
    // For what must keep its size on the screen: the room for the Mac's own window buttons.
    style.setProperty("--window-zoom", String(level));
    void getCurrentWebviewWindow().setZoom(level);
  } else {
    style.setProperty("--text-size", String(level));
  }
}

/**
 * Notes the point of the text at the top of each page. Call what it returns once the lines have
 * been set anew, and that point is at the top again.
 */
function holdPlaces(): () => void {
  const held = [...document.querySelectorAll<HTMLElement>(".scroller")].map((box) => {
    const spans = spansOf(box);
    const line = box.scrollTop + coveredOf(box);
    // Above the first verse or below the last there is no verse to hold on to.
    const inText = line >= (spans[0]?.top ?? Infinity) && line <= (spans.at(-1)?.bottom ?? 0);
    return { box, anchor: inText ? anchorAt(spans, line) : null };
  });
  return () => {
    for (const { box, anchor } of held) {
      const line = anchor === null ? null : lineOf(spansOf(box), anchor);
      if (line !== null) box.scrollTop = Math.max(0, Math.round(line - coveredOf(box)));
    }
  };
}

interface ZoomState {
  level: number;
  set: (level: number) => void;
  step: (way: 1 | -1) => void;
}

export const useZoom = create<ZoomState>()((set, get) => ({
  level: nearest(recall<number>("zoom") ?? 1),
  set(level) {
    if (level === get().level) return;
    const putBack = holdPlaces();
    set({ level });
    applyZoom(level);
    remember("zoom", level);
    if (zoomsWindow()) {
      // The window sets its lines anew a moment later, and says so as a change of size.
      window.addEventListener("resize", putBack, { once: true });
      window.setTimeout(() => window.removeEventListener("resize", putBack), 500);
    } else {
      putBack();
    }
  },
  step: (way) => get().set(stepped(get().level, way)),
}));

/** How far the wheel turns for one step, in px: less than one notch of a mouse. */
const NOTCH = 60;

/** Zooms by the keys and the wheel, or by a pinch. Returns how to stop. */
export function listenForZoom(): () => void {
  const { set, step } = useZoom.getState();

  let turned = 0;
  const onKey = (event: KeyboardEvent) => {
    const asked = zoomKey(event);
    if (asked === null) return;
    event.preventDefault();
    if (asked === 0) set(1);
    else step(asked);
  };
  const onWheel = (event: WheelEvent) => {
    // The map takes the wheel for itself.
    if (!event.ctrlKey || event.defaultPrevented) return;
    event.preventDefault();
    turned += event.deltaY * (event.deltaMode === 1 ? 33 : 1);
    if (Math.abs(turned) < NOTCH) return;
    step(turned < 0 ? 1 : -1);
    turned = 0;
  };

  let pinch: { apart: number; level: number } | null = null;
  const apartOf = ([one, other]: TouchList | Touch[]) =>
    one === undefined || other === undefined
      ? 0
      : Math.hypot(one.clientX - other.clientX, one.clientY - other.clientY);
  const onTouch = (event: TouchEvent) => {
    const onPage = event.target instanceof Element && event.target.closest(".page") !== null;
    const apart = event.touches.length === 2 && onPage ? apartOf([...event.touches]) : 0;
    pinch = apart > 0 ? { apart, level: useZoom.getState().level } : null;
  };
  const onPinch = (event: TouchEvent) => {
    if (pinch === null || event.touches.length !== 2) return;
    event.preventDefault();
    set(nearest((pinch.level * apartOf([...event.touches])) / pinch.apart));
  };

  if (zoomsWindow()) {
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false });
  } else {
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchend", onTouch, { passive: true });
    window.addEventListener("touchcancel", onTouch, { passive: true });
    window.addEventListener("touchmove", onPinch, { passive: false });
  }
  return () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchend", onTouch);
    window.removeEventListener("touchcancel", onTouch);
    window.removeEventListener("touchmove", onPinch);
  };
}

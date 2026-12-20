import { type RefObject, useEffect } from "react";
import { flushSync } from "react-dom";

/*
 * How the app moves when the reader moves through it: the text glides to a verse and along
 * under the keys, and one page gives way to the next. All of it stands still under reduced
 * motion.
 */

/** The reader has asked their system for less motion. */
export function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false)
  );
}

/** Smooth, unless the reader wants less motion. */
export function scrollBehaviour(): ScrollBehavior {
  return reducedMotion() ? "auto" : "smooth";
}

/**
 * Changes what the window shows, letting the old page fade into the new one where the web view
 * can (WebView2 can; older WKWebView cannot, and changes at once). The new page brings its own
 * entrance (see `.chapter-enter` in app.css), so the fade is only a short crossfade.
 *
 * Runs `update` at once, and returns nothing, when there is no fade; otherwise returns when
 * `update` has run.
 */
export function changePage(update: () => void): Promise<void> | undefined {
  const start =
    typeof document === "undefined"
      ? undefined
      : (
          document as Document & {
            startViewTransition?: (update: () => void) => {
              updateCallbackDone: Promise<void>;
              ready: Promise<void>;
            };
          }
        ).startViewTransition;
  if (start === undefined || reducedMotion()) {
    update();
    return undefined;
  }
  try {
    // React must have drawn the new page before the web view takes its picture of it.
    const transition = start.call(document, () => flushSync(update));
    // A fade cut short by the next one is not an error.
    transition.ready.catch(() => {});
    return transition.updateCallbackDone.catch(() => {});
  } catch {
    update();
    return undefined;
  }
}

/** A step of the arrow keys, about a line and a quarter of the text. */
export const LINE_STEP = 40;
/** How much of the last screen stays in sight after a page down, so the eye keeps its place. */
export const PAGE_OVERLAP = 48;

/** What the keys need to know about the text they scroll. */
export interface ScrollMetrics {
  /** How far down it is scrolled now (or is gliding to). */
  top: number;
  /** How tall the visible part is. */
  height: number;
  /** How far down it can scroll. */
  max: number;
  /** How much of the top is covered by the bar floating over the text. */
  covered: number;
}

/** Where a key sends the text, or null if it is not a key that scrolls. */
export function keyScroll(key: string, shift: boolean, box: ScrollMetrics): number | null {
  const page = Math.max(box.height / 2, box.height - box.covered - PAGE_OVERLAP);
  let top: number;
  switch (key) {
    case "ArrowDown":
      top = box.top + LINE_STEP;
      break;
    case "ArrowUp":
      top = box.top - LINE_STEP;
      break;
    case "PageDown":
      top = box.top + page;
      break;
    case "PageUp":
      top = box.top - page;
      break;
    case " ":
      top = shift ? box.top - page : box.top + page;
      break;
    case "Home":
      top = 0;
      break;
    case "End":
      top = box.max;
      break;
    default:
      return null;
  }
  return Math.round(Math.min(box.max, Math.max(0, top)));
}

/** Where each scroller is gliding to, so a key pressed again goes on from there. */
const gliding = new WeakMap<HTMLElement, { top: number; until: number }>();
/** Longer than any glide the web views make for a press of a key. */
const GLIDE_TIME = 600;

/** Scrolls `box` to `top`, smoothly unless the reader wants less motion. */
export function glide(box: HTMLElement, top: number): void {
  const behavior = scrollBehaviour();
  if (behavior === "smooth") gliding.set(box, { top, until: performance.now() + GLIDE_TIME });
  else gliding.delete(box);
  if (box.scrollTo) box.scrollTo({ top, behavior });
  else box.scrollTop = top;
}

/** Where `box` is, or is still gliding to. */
function aimOf(box: HTMLElement): number {
  const aim = gliding.get(box);
  if (aim !== undefined && performance.now() < aim.until && Math.abs(box.scrollTop - aim.top) > 1) {
    return aim.top;
  }
  return box.scrollTop;
}

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
/** Things that answer the arrow keys themselves. */
const OWN_KEYS =
  '[role="menu"], [role="listbox"], [role="radiogroup"], [role="tablist"], [role="grid"], [role="toolbar"], [role="slider"]';
/** Things that Space presses. */
const PRESSABLE = 'button, a[href], summary, [role="button"], [role="checkbox"], [role="switch"]';

/** Whether a key pressed with the focus on `target` is for the text in `box`. */
export function keyIsForText(target: EventTarget | null, box: HTMLElement, key: string): boolean {
  // A dialog or a menu over the page has the keys.
  if (document.querySelector('[role="dialog"], [role="menu"]') !== null) return false;
  if (!(target instanceof Element) || target === document.body) return true;
  if (target === document.documentElement) return true;
  // Keys pressed in the book list or the notes are theirs; the page's bar is part of the page.
  const pane = box.closest(".pane") ?? box;
  if (!pane.contains(target)) return false;
  if (target.closest(EDITABLE) !== null || target.closest(OWN_KEYS) !== null) return false;
  return key !== " " || target.closest(PRESSABLE) === null;
}

/**
 * Scrolls the text in `scroller` with Space, Page Up and Page Down, the arrow keys, Home and
 * End, wherever the focus is on the page (the web view would scroll it only once it had been
 * clicked), and glides as it does so. A key pressed again during a glide goes on from where the
 * glide was going, so holding a key down runs on evenly.
 */
export function useKeyboardScroll(
  scroller: RefObject<HTMLElement | null>,
  /** Whether this text has the keys: with panes side by side, only the one being read does. */
  active?: RefObject<boolean>,
): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const box = scroller.current;
      if (box === null || event.defaultPrevented) return;
      if (active !== undefined && !active.current) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.shiftKey && event.key !== " ") return;
      if (!keyIsForText(event.target, box, event.key)) return;
      const bar = box.parentElement?.querySelector<HTMLElement>(
        ":scope > .topbar, :scope > .pane-strip",
      );
      const top = keyScroll(event.key, event.shiftKey, {
        top: aimOf(box),
        height: box.clientHeight,
        max: Math.max(0, box.scrollHeight - box.clientHeight),
        covered: bar?.offsetHeight ?? 0,
      });
      if (top === null) return;
      event.preventDefault();
      if (top !== aimOf(box)) glide(box, top);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scroller, active]);
}

/** The vertical shift in a computed `transform`, such as an entrance still easing in. */
function shiftOf(transform: string): number {
  const values = /^matrix(3d)?\((.+)\)$/.exec(transform);
  if (values === null) return 0;
  const numbers = (values[2] ?? "").split(",").map(Number);
  const shift = values[1] === undefined ? numbers[5] : numbers[13];
  return shift !== undefined && Number.isFinite(shift) ? shift : 0;
}

/**
 * How far down the content of `box` the element starts, where it will rest: a chapter that is
 * still moving in is measured as though it had arrived.
 */
export function topWithin(element: Element, box: HTMLElement): number {
  let shift = 0;
  for (let at = element.parentElement; at !== null && at !== box; at = at.parentElement) {
    shift += shiftOf(getComputedStyle(at).transform);
  }
  return (
    element.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - shift
  );
}

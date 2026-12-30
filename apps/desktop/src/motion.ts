import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

/*
 * How the app moves when the reader moves through it: the text glides to a verse and along
 * under the keys, one page gives way to the next, and what is pressed, put away, chosen or
 * marked answers with a movement of its own (the rules are DESIGN.md's Motion; the lengths and
 * easings are tokens in styles/app.css, and the keyframes are in styles/motion.css). All of it
 * stands still under reduced motion.
 */

/** The reader has asked their system for less motion. */
export function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false)
  );
}

/**
 * Whether things move at all: not under reduced motion, nor in a web view too old to tell when an
 * animation has ended (there, as in the tests, everything simply changes at once).
 */
export function moves(): boolean {
  return (
    !reducedMotion() &&
    typeof document !== "undefined" &&
    typeof document.getAnimations === "function"
  );
}

/** A token of the stylesheet's (app.css): an easing, or a length of time. */
export const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** One of its lengths of time, in milliseconds: none under reduced motion. */
export const time = (name: string) => Number.parseFloat(token(name)) || 0;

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

/** Where something lies, from its top to its foot, in px. */
export interface Extent {
  top: number;
  bottom: number;
}

/** Where `piece`, as it lies in the window now, will be in `box` once a glide under way is over. */
export function restingPlace(box: HTMLElement, piece: Extent): Extent {
  const shift = box.scrollTop - aimOf(box) - box.getBoundingClientRect().top;
  return { top: piece.top + shift, bottom: piece.bottom + shift };
}

/** What is brought into sight keeps this far from the top bar, and from the foot, in px. */
const ROOM_ABOVE = 24;
const ROOM_BELOW = 88;

/**
 * Glides `box` as little as it takes for `piece`, as it lies in the window now, to be in sight
 * below the `covered` px at its top. A piece too long for the room keeps its start in sight.
 */
export function bringIntoSight(box: HTMLElement, piece: Extent, covered: number): void {
  const { top, bottom } = restingPlace(box, piece);
  const first = covered + ROOM_ABOVE;
  const last = box.clientHeight - ROOM_BELOW;
  const by = top < first ? top - first : Math.max(0, Math.min(bottom - last, top - first));
  const max = Math.max(0, box.scrollHeight - box.clientHeight);
  const to = Math.round(Math.min(max, Math.max(0, aimOf(box) + by)));
  if (Math.abs(to - aimOf(box)) > 1) glide(box, to);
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

// ---------------------------------------------------------------------------------------------
// Leaving

/**
 * What goes the way it came when the app takes it off the page, instead of vanishing: the
 * stylesheet gives each a keyframe to leave by under `[data-leaving]` (motion.css).
 */
const LEAVES =
  ".pop, .rise, .scrim, .sheet, .sheet-scrim, .unfold, .pane-slot, .listening, [data-closing]";

/** How far down everything that scrolls is: a thing taken off the page forgets. */
const tops = new WeakMap<Element, number>();

/**
 * Puts `node`, which the app has just taken out of `parent`, back as a picture of itself for as
 * long as its leaving takes. It is out of reach meanwhile (inert, unnamed, hidden from a screen
 * reader): what the reader presses next goes to the page as it now is. Something with no
 * leaving of its own is not put back.
 */
export function leave(node: HTMLElement, parent: Node, next: Node | null): void {
  node.dataset.leaving = "";
  node.inert = true;
  node.setAttribute("aria-hidden", "true");
  for (const named of [node, ...node.querySelectorAll("[id], [role]")]) {
    named.removeAttribute("id");
    named.removeAttribute("role");
  }
  parent.insertBefore(node, next?.parentNode === parent ? next : null);
  for (const scrolled of [node, ...node.querySelectorAll("*")]) {
    const top = tops.get(scrolled);
    if (top !== undefined && top > 0) scrolled.scrollTop = top;
  }
  const going: Animation[] = [];
  for (const animation of node.getAnimations({ subtree: true })) {
    if ((animation as CSSAnimation).animationName?.endsWith("-out")) going.push(animation);
    else {
      // Put back, everything inside starts arriving again: it has arrived already.
      try {
        animation.finish();
      } catch {
        // One that runs for ever cannot be finished, and need not be.
      }
    }
  }
  const gone = () => node.remove();
  if (going.length === 0) gone();
  else Promise.all(going.map((animation) => animation.finished)).then(gone, gone);
}

/**
 * Has `element`, which is about to be taken out of a list, close up as it leaves rather than
 * vanish: it keeps the height it had, to close from. Called just before what removes it.
 */
export function closeUp(element: HTMLElement | null): void {
  if (element === null || !moves()) return;
  element.style.height = `${element.offsetHeight}px`;
  element.dataset.closing = "";
}

function left(records: readonly MutationRecord[]): void {
  if (reducedMotion()) return;
  for (const { removedNodes, target, nextSibling } of records) {
    if (!target.isConnected) continue;
    for (const node of removedNodes) {
      // Moved rather than removed, or a picture that has finished leaving.
      if (!(node instanceof HTMLElement) || node.isConnected || "leaving" in node.dataset) continue;
      // A window over the app's own is a scrim and what it holds, removed together.
      if (node.matches(LEAVES) || node.querySelector(":scope > .scrim") !== null) {
        leave(node, target, nextSibling);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Pressing

/** What gives under the finger or the mouse. */
const GIVES =
  'button, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="menuitemradio"], summary, .switch';
/** What never does: the text itself, and what is dragged rather than pressed. */
const FIRM = ".scripture, .map-surface, [data-leaving]";

/**
 * How far something `width` by `height` gives when pressed, as a scale: 0.97 for a button of
 * ordinary size, a little more for an icon, and less for a wide row, which would otherwise
 * visibly shrink. Never more than four pixels in all.
 */
export function give(width: number, height: number): number {
  return Math.max(0.94, 1 - 4 / Math.max(width, height, 1));
}

function pressed(event: PointerEvent): void {
  if (event.button !== 0 || reducedMotion() || !(event.target instanceof Element)) return;
  const target = event.target.closest<HTMLElement>(GIVES);
  if (target === null || target.matches(":disabled") || target.closest(FIRM) !== null) return;
  const box = target.getBoundingClientRect();
  const scale = String(give(box.width, box.height));
  const down = target.animate(
    { scale },
    { duration: time("--quick"), easing: token("--ease-out"), fill: "forwards" },
  );
  const release = () => {
    window.removeEventListener("pointerup", release, true);
    window.removeEventListener("pointercancel", release, true);
    // From wherever it had got to, back with a little spring.
    const from = getComputedStyle(target).scale;
    down.cancel();
    target.animate(
      { scale: [from === "none" ? "1" : from, "1"] },
      { duration: time("--slide"), easing: token("--spring") },
    );
  };
  window.addEventListener("pointerup", release, true);
  window.addEventListener("pointercancel", release, true);
}

/**
 * Starts what moves by itself all over the app: what is taken off the page leaves instead of
 * vanishing, and what is pressed gives. Called once, when the app starts.
 */
export function startMotion(): void {
  if (typeof document.getAnimations !== "function") return;
  new MutationObserver(left).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("pointerdown", pressed, true);
  window.addEventListener(
    "scroll",
    (event) => {
      if (event.target instanceof Element) tops.set(event.target, event.target.scrollTop);
    },
    { capture: true, passive: true },
  );
}

// ---------------------------------------------------------------------------------------------
// Moving between, counting, and marks on the text

/**
 * Lets one mark glide between the choices in `box` (a `.glides`, see motion.css): measures the
 * one chosen, which `chosen` selects, and tells the box where it is. With none chosen there is
 * no mark.
 */
export function useGlide(box: RefObject<HTMLElement | null>, chosen: string): void {
  // The choice before this one, and whether the mark is drawn where its choice is.
  const last = useRef<HTMLElement | null>(null);
  const drawn = useRef(false);
  // After every drawing: the choice, or the room a choice takes, may have changed.
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    const put = (at: HTMLElement) => {
      element.style.setProperty("--mark-x", `${at.offsetLeft}px`);
      element.style.setProperty("--mark-y", `${at.offsetTop}px`);
      element.style.setProperty("--mark-w", `${at.offsetWidth}px`);
      element.style.setProperty("--mark-h", `${at.offsetHeight}px`);
    };
    const place = () => {
      const mark = element.querySelector<HTMLElement>(chosen);
      const from = last.current;
      last.current = mark;
      // Out of sight (a tab behind another) there is nothing to measure: only the choice is kept.
      if (mark === null || mark.offsetParent === null) {
        if (mark === null) delete element.dataset.marked;
        drawn.current = false;
        return;
      }
      if (!drawn.current) {
        // New, or in sight again: it stands in its place at once, or where the choice was while
        // it was away, to glide from there.
        element.dataset.still = "";
        put(from?.offsetParent ? from : mark);
        element.dataset.marked = "";
        void element.offsetWidth;
        delete element.dataset.still;
        drawn.current = true;
      }
      put(mark);
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(place);
    watcher.observe(element);
    for (const child of element.children) watcher.observe(child);
    return () => watcher.disconnect();
  });
}

/** `value` as it is shown: a number that changes counts to its new value over a slide. */
export function useCounted(value: number): number {
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    const from = last.current;
    last.current = value;
    if (from === value || !moves()) {
      setShown(value);
      return;
    }
    const length = time("--slide");
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, (now - began) / length);
      setShown(Math.round(from + (value - from) * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

/** What is marked for a while, and when the mark comes off. */
const marked = new WeakMap<Element, number>();

/** Marks `elements` with `attribute` for `length` ms: the stylesheet animates what is marked. */
export function mark(
  elements: readonly HTMLElement[],
  attribute: string,
  value: string,
  length: number,
): void {
  for (const element of elements) {
    window.clearTimeout(marked.get(element));
    element.setAttribute(attribute, value);
    marked.set(
      element,
      window.setTimeout(() => element.removeAttribute(attribute), length),
    );
  }
}

/**
 * When each of several pieces is drawn so that one stroke of `length` ms runs through them all at
 * an even speed: a piece waits for those before it, and takes its share of the whole by `sizes`.
 */
export function strokeTimes(
  sizes: readonly number[],
  length: number,
): { delay: number; time: number }[] {
  const whole = sizes.reduce((sum, size) => sum + size, 0) || 1;
  let before = 0;
  return sizes.map((size) => {
    const delay = (before / whole) * length;
    before += size;
    return { delay, time: (size / whole) * length };
  });
}

/**
 * Draws one stroke through `pieces`, in order, by the words each holds: they are marked with
 * `attribute` while it lasts, and told when to start (`--stroke-delay`) and how long to take
 * (`--stroke-time`). The stylesheet does the drawing (reading.css).
 */
export function stroke(
  pieces: readonly HTMLElement[],
  attribute: string,
  value: string,
  length: number,
): void {
  const times = strokeTimes(
    pieces.map((piece) => piece.textContent?.length ?? 0),
    length,
  );
  pieces.forEach((piece, at) => {
    piece.style.setProperty("--stroke-delay", `${times[at]?.delay ?? 0}ms`);
    piece.style.setProperty("--stroke-time", `${times[at]?.time ?? 0}ms`);
  });
  mark(pieces, attribute, value, length + 60);
}

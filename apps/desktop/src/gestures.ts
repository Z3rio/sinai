import { type RefObject, useEffect } from "react";
import { time, token } from "./motion";
import { neighbours } from "./navigation";
import { useReader } from "./store";

/*
 * Swipes on a phone: across the text the reader turns the chapter, and a sheet is pulled down
 * to put it away. Only a finger does this, and only in the compact layout. Up and down stay the
 * browser's own scrolling: a press that starts that way is left alone from its first few pixels.
 *
 * The decisions are plain functions below, tested on their own. `useSwipes` wires them to the
 * page.
 */

/** How far a finger travels before its direction is decided, in pixels. */
export const SLOP = 10;
/** A press that sits still this long (ms) is a long-press to select text, never a swipe. */
export const HOLD = 350;
/** A release at least this fast (px per ms) turns the page, whatever the distance. */
export const FLICK = 0.4;
/** How sideways a movement must be, as a share of how far it went up or down. */
const SIDEWAYS = 1.2;
/** How far the text slides with the finger at most, with and without a chapter to go to. */
const TEXT_REACH = 96;
const TEXT_REACH_AT_END = 28;

export type Direction = "undecided" | "sideways" | "vertical" | "hold";

/**
 * What a press is doing, `dx` and `dy` pixels from where it came down after `elapsed` ms. A
 * press that stayed inside the slop for `HOLD` ms is a long-press, even once it moves on: that
 * is the finger dragging out a text selection.
 */
export function direction(dx: number, dy: number, elapsed: number): Direction {
  if (elapsed >= HOLD) return "hold";
  if (Math.hypot(dx, dy) < SLOP) return "undecided";
  return Math.abs(dx) > Math.abs(dy) * SIDEWAYS ? "sideways" : "vertical";
}

/**
 * How far the text slides with a finger `dx` pixels across it. It follows at first, then gives
 * less and less, like a rubber band; with no chapter that way it barely moves.
 */
export function textOffset(dx: number, canGo: boolean): number {
  const reach = canGo ? TEXT_REACH : TEXT_REACH_AT_END;
  return Math.sign(dx) * reach * (1 - Math.exp(-Math.abs(dx) / (reach * 1.6)));
}

/**
 * Which way a released swipe across the text turns the page, if it does: far enough, or a
 * quick flick the same way. Leftwards is the next chapter, as a page is turned.
 */
export function chapterTurn(dx: number, speed: number, width: number): "next" | "previous" | null {
  const far = Math.abs(dx) >= Math.min(width * 0.28, 120);
  const flick =
    Math.abs(speed) >= FLICK && Math.sign(speed) === Math.sign(dx) && Math.abs(dx) >= 32;
  if (!far && !flick) return null;
  return dx < 0 ? "next" : "previous";
}

/**
 * Whether a sheet let go `dy` pixels down from where it rests, moving at `speed` (px per ms,
 * downwards), is put away: pulled a third of its height, or flicked down. Otherwise it settles
 * back.
 */
export function sheetCloses(dy: number, speed: number, height: number): boolean {
  return dy >= height / 3 || (speed >= FLICK && dy >= 24);
}

export interface Sample {
  /** When, in ms. */
  t: number;
  /** Where along the way it moves: across for the text, down for a sheet. */
  x: number;
}

/** The finger's speed along its way (px per ms) over its last 100 ms. */
export function speedOf(samples: readonly Sample[]): number {
  const last = samples.at(-1);
  if (last === undefined) return 0;
  const first = samples.find((sample) => last.t - sample.t <= 100) ?? last;
  const time = last.t - first.t;
  return time > 0 ? (last.x - first.x) / time : 0;
}

// ---------------------------------------------------------------------------------------------

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Text being selected: a swipe would fight the selection handles. */
const selecting = () => {
  const selection = window.getSelection?.();
  return selection != null && !selection.isCollapsed && selection.toString() !== "";
};

/** Where a swipe must never start: fields, the notes editor, dialogs, the map (dragged itself). */
const UNSWIPEABLE =
  'input, textarea, select, [contenteditable="true"], [role="dialog"], .map-surface';

interface Press {
  id: number;
  x: number;
  y: number;
  t: number;
  samples: Sample[];
  /** Whether the press has become a swipe across the text. */
  swiping: boolean;
  /** What moves with the finger: the page. */
  moving: HTMLElement | null;
  /** The window's width. */
  width: number;
  /** Whether there is a chapter that way, for a swipe across the text. */
  canGo: { next: boolean; previous: boolean };
}

/** Watches `root` for swipes and acts on them. Returns what stops it. */
export function watchSwipes(root: HTMLElement): () => void {
  let press: Press | null = null;
  // A swipe that has just ended must not also count as a tap on what it ended over.
  let quietUntil = 0;

  const listen = () => {
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };
  const unlisten = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  };

  function begin(current: Press) {
    current.swiping = true;
    const moving = root.querySelector<HTMLElement>(".pane .page");
    current.moving = moving;
    if (moving === null) return;
    moving.style.transition = "none";
    moving.style.willChange = "transform";
  }

  function follow(current: Press, dx: number) {
    const { moving } = current;
    if (!current.swiping || moving === null) return;
    const canGo = dx < 0 ? current.canGo.next : current.canGo.previous;
    moving.style.transform = `translateX(${textOffset(dx, canGo)}px)`;
  }

  function finish(current: Press, dx: number, cancelled: boolean) {
    const { moving } = current;
    if (!current.swiping || moving === null) return;
    const speed = speedOf(current.samples);
    const turn = cancelled ? null : chapterTurn(dx, speed, current.width);
    const reader = useReader.getState();
    const { library, reading } = reader;
    const way =
      turn === null || library.status !== "ready"
        ? null
        : neighbours(library.books, reading.location)[turn];
    if (way != null) {
      // The new chapter brings its own arrival; the old text just steps back into place.
      moving.style.transition = "none";
      moving.style.transform = "";
      moving.style.willChange = "";
      // Settle the jump back before any transition of its own can apply to it.
      void getComputedStyle(moving).transform;
      moving.style.transition = "";
      void reader.goTo(way);
    } else {
      moving.style.transition = reducedMotion() ? "none" : "transform 260ms var(--ease-out)";
      moving.style.transform = "";
      moving.style.willChange = "";
      window.setTimeout(() => {
        if (press?.moving !== moving) moving.style.transition = "";
      }, 300);
    }
  }

  function end(event: PointerEvent | null, cancelled: boolean) {
    const current = press;
    press = null;
    unlisten();
    if (current === null || !current.swiping) return;
    const dx = event === null ? 0 : event.clientX - current.x;
    finish(current, dx, cancelled);
    quietUntil = performance.now() + 450;
  }

  function onDown(event: PointerEvent) {
    // A second finger is a pinch, not a swipe.
    if (press !== null) end(null, true);
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest(UNSWIPEABLE) !== null) return;
    if (selecting()) return;
    const reader = useReader.getState();
    if (reader.paletteOpen || reader.page.kind !== "text" || target.closest(".scroller") === null) {
      return;
    }
    const { previous, next } =
      reader.library.status === "ready"
        ? neighbours(reader.library.books, reader.reading.location)
        : { previous: null, next: null };
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
      samples: [{ t: performance.now(), x: event.clientX }],
      swiping: false,
      moving: null,
      width: window.innerWidth,
      canGo: { next: next !== null, previous: previous !== null },
    };
    listen();
  }

  function onMove(event: PointerEvent) {
    const current = press;
    if (current === null || event.pointerId !== current.id) return;
    const now = performance.now();
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    current.samples.push({ t: now, x: event.clientX });
    if (current.samples.length > 12) current.samples.shift();

    if (!current.swiping) {
      const way = direction(dx, dy, now - current.t);
      if (way === "undecided") return;
      if (way !== "sideways" || selecting()) {
        // Scrolling or selecting: the browser's own.
        press = null;
        unlisten();
        return;
      }
      begin(current);
    }
    follow(current, dx);
  }

  function onUp(event: PointerEvent) {
    if (press !== null && event.pointerId === press.id) end(event, false);
  }

  function onCancel(event: PointerEvent) {
    if (press !== null && event.pointerId === press.id) end(event, true);
  }

  function onClick(event: MouseEvent) {
    if (performance.now() >= quietUntil) return;
    quietUntil = 0;
    event.preventDefault();
    event.stopPropagation();
  }

  root.addEventListener("pointerdown", onDown);
  root.addEventListener("click", onClick, true);
  return () => {
    if (press !== null) end(null, true);
    root.removeEventListener("pointerdown", onDown);
    root.removeEventListener("click", onClick, true);
  };
}

/**
 * Lets a finger pull a sheet (`.sheet`, with its `.sheet-scrim` before it) down: it follows the
 * finger, and let go it either settles back or is put away, as a tap on the scrim puts it away;
 * the rest of its way down is its leaving (motion.css). A sheet scrolled down scrolls back up
 * first. Touch events, not pointer events: a pull the browser takes for scrolling cancels those.
 * Returns what stops it.
 */
export function watchSheets(root: HTMLElement): () => void {
  let pull: {
    id: number;
    sheet: HTMLElement;
    scrim: HTMLElement | null;
    x: number;
    y: number;
    samples: Sample[];
    following: boolean;
  } | null = null;

  const fingerOf = (event: TouchEvent, id: number) =>
    Array.from(event.changedTouches).find((touch) => touch.identifier === id);

  function onStart(event: TouchEvent) {
    const touch = event.touches[0];
    const sheet =
      event.target instanceof Element ? event.target.closest<HTMLElement>(".sheet") : null;
    pull = null;
    if (event.touches.length !== 1 || touch === undefined || sheet === null) return;
    if ("leaving" in sheet.dataset || selecting()) return;
    // Scrolled down, in the sheet or in a list inside it, a pull scrolls back up instead.
    for (let at = event.target as Element | null; at !== null; at = at.parentElement) {
      if (at.scrollTop > 0) return;
      if (at === sheet) break;
    }
    const before = sheet.previousElementSibling;
    pull = {
      id: touch.identifier,
      sheet,
      scrim: before instanceof HTMLElement && before.matches(".sheet-scrim") ? before : null,
      x: touch.clientX,
      y: touch.clientY,
      samples: [{ t: performance.now(), x: touch.clientY }],
      following: false,
    };
  }

  function onMove(event: TouchEvent) {
    const touch = pull === null ? undefined : fingerOf(event, pull.id);
    if (pull === null || touch === undefined) return;
    const dx = touch.clientX - pull.x;
    const dy = touch.clientY - pull.y;
    if (!pull.following) {
      if (Math.hypot(dx, dy) < SLOP) return;
      // Upwards or across: the sheet's own scrolling, or a control inside it.
      if (dy <= 0 || Math.abs(dx) > dy) {
        pull = null;
        return;
      }
      pull.following = true;
      pull.sheet.style.transition = "none";
    }
    // Ours now: the browser must not scroll or stretch the sheet as well.
    if (event.cancelable) event.preventDefault();
    const down = Math.max(0, dy);
    pull.sheet.style.transform = `translateY(${down}px)`;
    if (pull.scrim !== null) {
      pull.scrim.style.opacity = String(1 - Math.min(1, down / pull.sheet.offsetHeight) * 0.7);
    }
    pull.samples.push({ t: performance.now(), x: touch.clientY });
    if (pull.samples.length > 12) pull.samples.shift();
  }

  function onEnd(event: TouchEvent) {
    const current = pull;
    if (current === null || fingerOf(event, current.id) === undefined) return;
    pull = null;
    if (!current.following) return;
    const { sheet, scrim, samples } = current;
    const down = Math.max(0, (samples.at(-1)?.x ?? current.y) - current.y);
    if (event.type === "touchend" && sheetCloses(down, speedOf(samples), sheet.offsetHeight)) {
      scrim?.click();
      return;
    }
    // Back where it stood (no spring, which would lift it off the foot of the screen). Not a
    // transition: the sheet's own entrance still holds its place, and a web view starts no
    // transition on what an animation holds.
    const settle = { duration: time("--brisk"), easing: token("--ease-out") };
    sheet.style.transition = "";
    sheet.style.transform = "";
    sheet.animate?.({ transform: [`translateY(${down}px)`, "none"] }, settle);
    if (scrim !== null) {
      const dimmed = scrim.style.opacity;
      scrim.style.opacity = "";
      scrim.animate?.({ opacity: [dimmed, "1"] }, settle);
    }
  }

  root.addEventListener("touchstart", onStart, { passive: true });
  root.addEventListener("touchmove", onMove, { passive: false });
  root.addEventListener("touchend", onEnd);
  root.addEventListener("touchcancel", onEnd);
  return () => {
    root.removeEventListener("touchstart", onStart);
    root.removeEventListener("touchmove", onMove);
    root.removeEventListener("touchend", onEnd);
    root.removeEventListener("touchcancel", onEnd);
  };
}

/** Swipes on `root` while `enabled`: in the compact layout. */
export function useSwipes(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!enabled || element === null) return;
    const stopSwipes = watchSwipes(element);
    const stopSheets = watchSheets(element);
    return () => {
      stopSwipes();
      stopSheets();
    };
  }, [root, enabled]);
}

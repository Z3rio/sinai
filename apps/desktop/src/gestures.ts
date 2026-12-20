import { type RefObject, useEffect } from "react";
import { neighbours } from "./navigation";
import { useNotes } from "./notes";
import { useReader } from "./store";

/*
 * Swipes on a phone. From the left edge the book list comes out, from the right edge the study
 * drawer (notes, commentary, people and places, map); an open drawer goes back the way it came,
 * except over the map, which a finger drags; across the text the reader turns the chapter. Only
 * a finger does this, and only in the compact layout. Up and down stay the browser's own
 * scrolling: a press that starts that way is left alone from its first few pixels.
 *
 * The decisions are plain functions below, tested on their own. `useSwipes` wires them to the
 * page.
 */

/** How far a finger travels before its direction is decided, in pixels. */
export const SLOP = 10;
/** How close to the screen's edge a swipe must start to pull a drawer out. */
export const EDGE = 28;
/** A press that sits still this long (ms) is a long-press to select text, never a swipe. */
export const HOLD = 350;
/** A release at least this fast (px per ms) goes the way it was going, whatever the distance. */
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

export type Swipe = "open-books" | "close-books" | "open-notes" | "close-notes" | "chapter";
export type DrawerSwipe = Exclude<Swipe, "chapter">;

/** Where a press came down, and what was showing. */
export interface Start {
  /** The finger's distance from the left of the window. */
  x: number;
  /** The width of the window. */
  width: number;
  books: boolean;
  notes: boolean;
  /** The press came down on the text of a chapter. */
  text: boolean;
}

/** Which swipe a sideways press is, once it has gone `dx` pixels; null for none. */
export function swipeFor(start: Start, dx: number): Swipe | null {
  if (start.books) return dx < 0 ? "close-books" : null;
  if (start.notes) return dx > 0 ? "close-notes" : null;
  if (dx > 0 && start.x <= EDGE) return "open-books";
  if (dx < 0 && start.x >= start.width - EDGE) return "open-notes";
  return start.text ? "chapter" : null;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * How far open a drawer `width` pixels wide is, from 0 (closed) to 1 (open), with the finger
 * `dx` pixels from where it came down.
 */
export function openness(swipe: DrawerSwipe, dx: number, width: number): number {
  if (width <= 0) return swipe.startsWith("open") ? 0 : 1;
  const along =
    swipe === "open-books"
      ? dx
      : swipe === "close-books"
        ? width + dx
        : swipe === "open-notes"
          ? -dx
          : width - dx;
  return clamp(along / width, 0, 1);
}

/**
 * Whether a released drawer ends open, from how far open it is and how fast the finger was
 * moving (px per ms, positive towards open). A flick goes the way it was going; a slow release
 * goes to the nearer end.
 */
export function endsOpen(openness: number, speed: number): boolean {
  if (Math.abs(speed) >= FLICK) return speed > 0;
  return openness >= 0.5;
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

export interface Sample {
  /** When, in ms. */
  t: number;
  x: number;
}

/** The finger's speed across the screen (px per ms) over its last 100 ms. */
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
  start: Start;
  samples: Sample[];
  swipe: Swipe | null;
  /** What moves with the finger. */
  moving: HTMLElement | null;
  /** The drawer's width, or the window's for the text. */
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

  const scrim = () => root.querySelector<HTMLElement>(".drawer-scrim");

  function begin(current: Press, swipe: Swipe) {
    current.swipe = swipe;
    const moving =
      swipe === "chapter"
        ? root.querySelector<HTMLElement>(".pane .page")
        : root.querySelector<HTMLElement>(swipe.endsWith("books") ? ".sidebar" : ".notes-panel");
    current.moving = moving;
    if (moving === null) return;
    if (swipe !== "chapter") current.width = moving.offsetWidth || window.innerWidth;
    moving.style.transition = "none";
    moving.style.visibility = "visible";
    moving.style.willChange = "transform";
    const cover = scrim();
    if (cover !== null && swipe.startsWith("close")) {
      cover.style.animation = "none";
      cover.style.transition = "none";
    }
  }

  function follow(current: Press, dx: number) {
    const { swipe, moving } = current;
    if (swipe === null || moving === null) return;
    if (swipe === "chapter") {
      const canGo = dx < 0 ? current.canGo.next : current.canGo.previous;
      moving.style.transform = `translateX(${textOffset(dx, canGo)}px)`;
      return;
    }
    const open = openness(swipe, dx, current.width);
    const hidden = (1 - open) * current.width;
    moving.style.transform = `translateX(${swipe.endsWith("books") ? -hidden : hidden}px)`;
    const cover = scrim();
    if (cover !== null && swipe.startsWith("close")) cover.style.opacity = String(open);
  }

  /** Lets go of what moved; CSS takes it from where it is to where the state puts it. */
  function release(moving: HTMLElement) {
    moving.style.transform = "";
    moving.style.transition = "";
    moving.style.visibility = "";
    moving.style.willChange = "";
  }

  function finish(current: Press, dx: number, cancelled: boolean) {
    const { swipe, moving } = current;
    if (swipe === null || moving === null) return;
    const speed = speedOf(current.samples);

    if (swipe === "chapter") {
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
      return;
    }

    const towardsOpen = swipe.endsWith("books") ? speed : -speed;
    const open = cancelled
      ? swipe.startsWith("close")
      : endsOpen(openness(swipe, dx, current.width), towardsOpen);
    const cover = scrim();
    if (cover !== null) {
      cover.style.transition = "opacity var(--slide) var(--ease-out)";
      cover.style.opacity = open ? "1" : "0";
    }
    release(moving);
    if (swipe.endsWith("books")) {
      if (useReader.getState().sidebarOpen !== open) useReader.setState({ sidebarOpen: open });
    } else if (useNotes.getState().panelOpen !== open) {
      useNotes.getState().setPanelOpen(open);
    }
  }

  function end(event: PointerEvent | null, cancelled: boolean) {
    const current = press;
    press = null;
    unlisten();
    if (current === null || current.swipe === null) return;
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
    if (reader.paletteOpen) return;
    const { previous, next } =
      reader.library.status === "ready"
        ? neighbours(reader.library.books, reader.reading.location)
        : { previous: null, next: null };
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
      start: {
        x: event.clientX,
        width: window.innerWidth,
        books: reader.sidebarOpen,
        notes: useNotes.getState().panelOpen,
        text: reader.page.kind === "text" && target.closest(".scroller") !== null,
      },
      samples: [{ t: performance.now(), x: event.clientX }],
      swipe: null,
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

    if (current.swipe === null) {
      const way = direction(dx, dy, now - current.t);
      if (way === "undecided") return;
      const swipe = way === "sideways" && !selecting() ? swipeFor(current.start, dx) : null;
      if (swipe === null) {
        // Scrolling, selecting, or a sideways move with nothing to pull: the browser's own.
        press = null;
        unlisten();
        return;
      }
      begin(current, swipe);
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

/** Swipes on `root` while `enabled`: in the compact layout, where the drawers are drawers. */
export function useSwipes(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = root.current;
    if (!enabled || element === null) return;
    return watchSwipes(element);
  }, [root, enabled]);
}

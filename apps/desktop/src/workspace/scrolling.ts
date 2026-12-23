import { useReader, viewOf } from "../store";
import { isText, useWorkspace } from "./store";
import { tabsOf } from "./tree";

/*
 * Linked panes that show the same chapter scroll together, verse by verse: whichever one is
 * scrolled, the others bring the same point of the same verse to the top. Two translations
 * run to different lengths, so it is the verse that is matched, not the distance.
 */

/** Where a verse lies in the scrolled text, in px from its top. */
export interface Span {
  verse: number;
  top: number;
  bottom: number;
}

/** A point in the text: a verse, and how far into it (0 at its top, 1 at its foot). */
export interface Anchor {
  verse: number;
  fraction: number;
}

/** The point of the text at `line` px from its top. */
export function anchorAt(spans: readonly Span[], line: number): Anchor | null {
  if (spans.length === 0) return null;
  const span = spans.find((candidate) => candidate.bottom > line) ?? spans.at(-1);
  if (span === undefined) return null;
  const height = Math.max(1, span.bottom - span.top);
  return { verse: span.verse, fraction: Math.min(1, Math.max(0, (line - span.top) / height)) };
}

/** How far from the top of the text `anchor` lies, or null if the verse is not there. */
export function lineOf(spans: readonly Span[], anchor: Anchor): number | null {
  const span = spans.find((candidate) => candidate.verse === anchor.verse);
  if (span === undefined) {
    // A verse this translation does not have: the nearest one before it.
    const before = [...spans].reverse().find((candidate) => candidate.verse < anchor.verse);
    return before === undefined ? null : before.bottom;
  }
  return span.top + anchor.fraction * (span.bottom - span.top);
}

/** Every verse in the text of `box`, where it lies from the top of what scrolls. */
export function spansOf(box: HTMLElement): Span[] {
  const frame = box.getBoundingClientRect();
  const byVerse = new Map<number, Span>();
  for (const element of box.querySelectorAll<HTMLElement>("[data-v]")) {
    const verse = Number(element.getAttribute("data-v"));
    const rect = element.getBoundingClientRect();
    if (!Number.isFinite(verse) || rect.height === 0) continue;
    const top = rect.top - frame.top + box.scrollTop;
    const bottom = rect.bottom - frame.top + box.scrollTop;
    const known = byVerse.get(verse);
    byVerse.set(
      verse,
      known === undefined
        ? { verse, top, bottom }
        : { verse, top: Math.min(known.top, top), bottom: Math.max(known.bottom, bottom) },
    );
  }
  return [...byVerse.values()].sort((a, b) => a.top - b.top);
}

const boxes = new Map<string, HTMLElement>();
/** When each box was last scrolled by this module, not by the reader. */
const driven = new WeakMap<HTMLElement, number>();
/** Scrolls that arrive this soon after the box was moved here are its own echo. */
const ECHO = 120;

/** How much of the top of the text the bar floating over it covers, in px. */
export const coveredOf = (box: HTMLElement) =>
  box.parentElement?.querySelector<HTMLElement>(":scope > .pane-strip, :scope > .topbar")
    ?.offsetHeight ?? 0;

/** The top bar's height, which hides what lies under it. */
export const BAR_ROOM = 52;

/** The first verse on screen below the top bar, if the page shows any. */
export function firstVerseInView(scroller: HTMLElement | null): number | null {
  if (scroller === null) return null;
  const top = scroller.getBoundingClientRect().top + BAR_ROOM;
  for (const element of scroller.querySelectorAll<HTMLElement>("[data-v]")) {
    const box = element.getBoundingClientRect();
    if (box.height > 0 && box.bottom > top + 12) {
      const verse = Number(element.dataset.v);
      if (verse > 0) return verse;
    }
  }
  return null;
}

/** The point of the text `at` px below the top of `box`; null above the first verse or below the last. */
export function pointAt(box: HTMLElement, at: number): Anchor | null {
  const spans = spansOf(box);
  const line = box.scrollTop + at;
  const inText = line >= (spans[0]?.top ?? Infinity) && line <= (spans.at(-1)?.bottom ?? 0);
  return inText ? anchorAt(spans, line) : null;
}

/** Scrolls have stopped once none has come for this long, in ms. */
const STILL = 100;
/** Where the text drawn last was held, for one that takes its place within this long, in ms. */
let left: { what: string; held: Held | null; when: number } | null = null;
const SOON = 2000;

/** A point of the text, and how far below the top of its box it is, in px. */
interface Held {
  point: Anchor;
  at: number;
}

/**
 * Keeps the reader's place when `page`, the text in `box`, is set anew at another width, as when
 * a pane opens beside it or a phone is turned: the verse last pressed stays where it is on the
 * screen or, once the text has been scrolled, the one at the top. So it does when the same text
 * (`what`) is drawn anew in another box, as when the window becomes too narrow for panes.
 * Returns how to stop.
 */
export function keepPlace(box: HTMLElement, page: HTMLElement, what: string): () => void {
  if (typeof ResizeObserver === "undefined") return () => {};
  let width = page.clientWidth;
  let held: Held | null = null;
  let put: number | null = null;
  let timer = 0;
  const hold = (at: number) => {
    const point = pointAt(box, at);
    held = point === null ? null : { point, at };
  };
  const onScroll = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      // Where the text was put below is not somewhere the reader went.
      if (box.scrollTop !== put) hold(coveredOf(box));
    }, STILL);
  };
  const onPress = (event: PointerEvent) => {
    window.clearTimeout(timer);
    hold(event.clientY - box.getBoundingClientRect().top);
  };
  const putBack = () => {
    const line = held === null ? null : lineOf(spansOf(box), held.point);
    if (held === null || line === null) return;
    box.scrollTop = Math.max(0, Math.round(line - held.at));
    put = box.scrollTop;
  };
  if (left?.what === what && performance.now() - left.when < SOON) {
    held = left.held;
    putBack();
  }
  const watcher = new ResizeObserver(() => {
    if (page.clientWidth === width) return;
    width = page.clientWidth;
    putBack();
  });
  watcher.observe(page);
  box.addEventListener("scroll", onScroll, { passive: true });
  box.addEventListener("pointerdown", onPress);
  return () => {
    left = { what, held, when: performance.now() };
    window.clearTimeout(timer);
    watcher.disconnect();
    box.removeEventListener("scroll", onScroll);
    box.removeEventListener("pointerdown", onPress);
  };
}

/** The other linked panes that show the same chapter as `pane`. */
function partners(pane: string): string[] {
  const { root, tabs } = useWorkspace.getState();
  const own = tabs[pane];
  if (!isText(own) || !own.linked) return [];
  const reader = useReader.getState();
  const here = viewOf(reader, pane);
  if (here === undefined || here.page.kind !== "text") return [];
  const place = here.reading.location;
  return tabsOf(root).filter((id) => {
    const tab = tabs[id];
    if (id === pane || !isText(tab) || !tab.linked) return false;
    const view = viewOf(reader, id);
    return (
      view !== undefined &&
      view.page.kind === "text" &&
      view.reading.status === "ready" &&
      view.reading.location.book === place.book &&
      view.reading.location.chapter === place.chapter
    );
  });
}

/** Brings the linked panes to the point of the text `pane` is at. */
export function carry(pane: string): void {
  const box = boxes.get(pane);
  if (box === undefined) return;
  const anchor = anchorAt(spansOf(box), box.scrollTop + coveredOf(box));
  if (anchor === null) return;
  for (const other of partners(pane)) {
    const target = boxes.get(other);
    if (target === undefined) continue;
    const line = lineOf(spansOf(target), anchor);
    if (line === null) continue;
    const top = Math.max(0, Math.round(line - coveredOf(target)));
    if (Math.abs(target.scrollTop - top) < 1) continue;
    driven.set(target, performance.now());
    target.scrollTop = top;
  }
}

/** Takes part in scrolling together. Returns how to stop. */
export function linkScroller(pane: string, box: HTMLElement): () => void {
  boxes.set(pane, box);
  let frame = 0;
  const onScroll = () => {
    const at = driven.get(box);
    if (at !== undefined && performance.now() - at < ECHO) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => carry(pane));
  };
  box.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    box.removeEventListener("scroll", onScroll);
    if (boxes.get(pane) === box) boxes.delete(pane);
  };
}

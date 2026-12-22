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

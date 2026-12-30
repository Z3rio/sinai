import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { bringIntoSight, type Extent, restingPlace } from "./motion";
import { coveredOf } from "./workspace/scrolling";

/*
 * The text of a chapter by keyboard. It is one stop for Tab: a single thing in it can be tabbed
 * to at a time, the verse number the reader was last at. The arrow keys go on from there: Up and
 * Down from verse to verse, Left and Right through everything in the text that can be pressed, so
 * the footnotes and the marks of notes too. Shift with an arrow picks a run of verses.
 *
 * Every button in the text is drawn out of the tab order (`tabIndex={-1}`), and the one stop is
 * set here, on the page itself: a move draws nothing anew, however long the chapter.
 */

const WAYS: Readonly<Record<string, 1 | -1>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

/** Panes whose text went away with the focus in it, and when: the text that follows takes it. */
const left = new WeakMap<Element, number>();
const SOON = 2000;

const stopsIn = (text: HTMLElement) => [...text.querySelectorAll<HTMLElement>("button")];

/** The verse a stop is the number of, or null for a footnote or the mark of a note. */
function numberOf(stop: HTMLElement): number | null {
  const holder = stop.closest<HTMLElement>("[data-verse]");
  return holder === null ? null : Number(holder.dataset.verse);
}

const isNumber = (stop: HTMLElement) => numberOf(stop) !== null;

/** The one stop of `text`, if it has been given one. */
const stopOf = (text: HTMLElement) => text.querySelector<HTMLElement>('button[tabindex="0"]');

function setStop(text: HTMLElement, stop: HTMLElement | undefined): void {
  if (stop === undefined) return;
  for (const other of text.querySelectorAll<HTMLElement>('button[tabindex="0"]')) {
    if (other !== stop) other.tabIndex = -1;
  }
  stop.tabIndex = 0;
}

/** Brings the focus back to where the reader was in `text`, without moving the page. */
export function backToText(text: HTMLElement | null): void {
  if (text !== null) stopOf(text)?.focus({ preventScroll: true });
}

/** Where a stop is: for a number, its whole verse, which may be in several pieces. */
function extentOf(text: HTMLElement, stop: HTMLElement): Extent {
  const verse = numberOf(stop);
  const pieces = verse === null ? [stop] : [...text.querySelectorAll(`[data-v="${verse}"]`), stop];
  const boxes = pieces.map((piece) => piece.getBoundingClientRect());
  return {
    top: Math.min(...boxes.map((box) => box.top)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

/** Whether `stop` can be seen below the top bar, once a glide under way is over. */
function inSight(box: HTMLElement | null, stop: HTMLElement): boolean {
  // Nothing is laid out, as in a test: nothing is out of sight either.
  if (box === null || box.clientHeight === 0) return true;
  const { top, bottom } = restingPlace(box, stop.getBoundingClientRect());
  return top >= coveredOf(box) && bottom <= box.clientHeight;
}

export function useVerseKeys(
  scripture: RefObject<HTMLElement | null>,
  /** The text as it is laid out: a new one is given its stop. */
  page: unknown,
  /** The verse jumped to, if any, which is where the reader now is. */
  focus: { from: number } | null,
  /** Picks the verses from the one the reader is at to the next. */
  onRun: ((at: number, next: number) => void) | undefined,
): void {
  const run = useRef(onRun);
  run.current = onRun;
  /**
   * Whether the focus came by keyboard. After a press of the pointer the arrow keys scroll the
   * page, as they do everywhere else on it.
   */
  const byKeys = useRef(false);
  /** The verse the reader was last at. */
  const at = useRef(0);
  /** The jump the reader has been taken along with. */
  const was = useRef<{ from: number } | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a text laid out anew has a new stop
  useLayoutEffect(() => {
    const text = scripture.current;
    if (text === null) return;
    const jumped = focus !== null && focus !== was.current;
    was.current = focus;
    if (jumped) at.current = focus.from;
    const numbers = stopsIn(text).filter(isNumber);
    // A verse this text does not have: the nearest one before it.
    const stop =
      numbers.filter((number) => (numberOf(number) ?? 0) <= at.current).at(-1) ?? numbers[0];
    const held = document.activeElement;
    setStop(text, stop);
    if (jumped && text.contains(held) && held?.matches(":focus-visible")) backToText(text);
  }, [scripture, page, focus]);

  useLayoutEffect(() => {
    const text = scripture.current;
    const pane = text?.closest(".pane") ?? null;
    if (text === null || pane === null) return;
    return () => {
      const held = document.activeElement;
      const here = text.contains(held) || held?.closest(".selection-bar") != null;
      if (here && held?.matches(":focus-visible")) left.set(pane, performance.now());
    };
  }, [scripture]);

  useEffect(() => {
    const text = scripture.current;
    if (text === null) return;
    const box = text.closest<HTMLElement>(".scroller");
    const verseAt = (stops: readonly HTMLElement[], index: number) =>
      stops
        .slice(0, index + 1)
        .filter(isNumber)
        .at(-1);
    const firstInSight = (stops: readonly HTMLElement[]) =>
      stops.find((stop) => isNumber(stop) && inSight(box, stop));
    const go = (stop: HTMLElement) => {
      if (box !== null) bringIntoSight(box, extentOf(text, stop), coveredOf(box));
      stop.focus({ preventScroll: true });
    };

    const onFocus = ({ target }: FocusEvent) => {
      const stop = target instanceof Element ? target.closest<HTMLElement>("button") : null;
      if (stop === null) return;
      byKeys.current = stop.matches(":focus-visible");
      setStop(text, stop);
      const stops = stopsIn(text);
      const number = verseAt(stops, stops.indexOf(stop));
      if (number !== undefined) at.current = numberOf(number) ?? 0;
    };

    const onKey = (event: KeyboardEvent) => {
      const way = WAYS[event.key];
      if (way === undefined || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const stop =
        event.target instanceof Element ? event.target.closest<HTMLElement>("button") : null;
      if (stop === null) return;
      const stops = stopsIn(text);
      const index = stops.indexOf(stop);

      if (event.shiftKey) {
        const numbers = stops.filter(isNumber);
        const here = verseAt(stops, index) ?? numbers[0];
        if (here === undefined) return;
        const next = numbers[numbers.indexOf(here) + way] ?? here;
        event.preventDefault();
        run.current?.(numberOf(here) ?? 0, numberOf(next) ?? 0);
        go(next);
        return;
      }
      if (!byKeys.current) return;
      let next: HTMLElement | undefined;
      if (!inSight(box, stop)) {
        // Scrolled away from: the arrows go on from what is on the screen now, or bring it back.
        next = firstInSight(stops) ?? stop;
      }
      if (next === undefined && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        next = stops[index + way];
      } else if (next === undefined) {
        next =
          way === 1
            ? stops.slice(index + 1).find(isNumber)
            : stops.slice(0, index).filter(isNumber).at(-1);
      }
      // Past the first and the last verse the page scrolls on, to its title or its foot.
      if (next === undefined) return;
      event.preventDefault();
      go(next);
    };

    // Tab comes into the text at a verse on the screen, not back at one scrolled away from.
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || text.contains(document.activeElement)) return;
      const stop = stopOf(text);
      if (stop !== null && inSight(box, stop)) return;
      const stops = stopsIn(text);
      setStop(text, firstInSight(stops) ?? stop ?? stops.find(isNumber));
    };

    text.addEventListener("focusin", onFocus);
    text.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onTab, true);
    return () => {
      text.removeEventListener("focusin", onFocus);
      text.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onTab, true);
    };
  }, [scripture]);

  // When the chapter changes with the focus in its text, the next one has it, once it is in place:
  // at the verse gone to, or at the first. Not at one far below what is said about the chapter.
  useEffect(() => {
    const text = scripture.current;
    const pane = text?.closest(".pane") ?? null;
    if (text === null || pane === null) return;
    const soon = performance.now() - (left.get(pane) ?? Number.NEGATIVE_INFINITY) < SOON;
    left.delete(pane);
    const lost = document.activeElement === null || document.activeElement === document.body;
    const stop = stopOf(text);
    if (soon && lost && stop !== null && inSight(text.closest<HTMLElement>(".scroller"), stop)) {
      backToText(text);
    }
  }, [scripture]);
}

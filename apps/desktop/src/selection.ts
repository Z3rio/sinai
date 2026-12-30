import { type RefObject, useCallback, useEffect, useState } from "react";
import type { Verse } from "./types";

/** Verses the reader has picked out, by their numbers or by selecting their text. */
export interface Selection {
  from: number;
  to: number;
  /** Where the selection started, so Shift-clicking another number runs on from it. */
  anchor: number;
  /** Made by selecting text, which the browser draws itself; otherwise by verse numbers. */
  byText: boolean;
  /** Picked with Enter or Space, so the bar over the verses takes the focus. */
  byKeys?: boolean;
}

/** The verse a piece of the page belongs to, if it is a verse of the text in `page`. */
export function verseAt(node: Node | null, page: HTMLElement): number | null {
  const element = node instanceof Element ? node : (node?.parentElement ?? null);
  const holder = element?.closest("[data-v]");
  if (holder == null || !page.contains(holder)) return null;
  const verse = Number(holder.getAttribute("data-v"));
  return verse > 0 ? verse : null;
}

/** Every verse selection being kept, so one can be let go of from elsewhere. */
const letGo = new Set<() => void>();

/**
 * Lets go of the verses selected, by number or by text, from outside the reader: the right-click
 * menu does this once it has acted on them, as the selection bar does.
 */
export function clearVerseSelection(): void {
  window.getSelection()?.removeAllRanges();
  for (const clear of letGo) clear();
}

/**
 * Keeps track of the verses selected in the chapter shown in `page`, whether by clicking verse
 * numbers or by selecting text, and says where on screen they are.
 */
export function useVerseSelection(page: RefObject<HTMLElement | null>, place: string) {
  const [selection, setSelection] = useState<Selection | null>(null);
  // While the mouse is held down the selection is still being made, so nothing is offered yet.
  const [pressing, setPressing] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new chapter starts unselected
  useEffect(() => setSelection(null), [place]);

  useEffect(() => {
    const clear = () => setSelection(null);
    letGo.add(clear);
    return () => {
      letGo.delete(clear);
    };
  }, []);

  useEffect(() => {
    const onChange = () => {
      const box = page.current;
      const chosen = window.getSelection();
      if (box === null || chosen === null) return;
      if (chosen.isCollapsed || chosen.rangeCount === 0) {
        setSelection((now) => (now?.byText ? null : now));
        return;
      }
      const first = verseAt(chosen.anchorNode, box);
      const last = verseAt(chosen.focusNode, box);
      if (first === null || last === null) return;
      setSelection({
        from: Math.min(first, last),
        to: Math.max(first, last),
        anchor: first,
        byText: true,
      });
    };
    const onUp = () => setPressing(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelection(null);
    };
    document.addEventListener("selectionchange", onChange);
    window.addEventListener("pointerup", onUp);
    // A long press that starts a selection on a touch screen ends in a cancel, not an up.
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("selectionchange", onChange);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, [page]);

  /**
   * A verse number was clicked: select it, take it away again, or run on to it with Shift. Pressed
   * by keyboard, a verse already picked stays so: the bar over it is what is asked for then.
   */
  const pickVerse = useCallback((verse: number, extend: boolean, byKeys = false) => {
    window.getSelection()?.removeAllRanges();
    setSelection((now) => {
      if (byKeys && now?.byText === false && verse >= now.from && verse <= now.to) {
        return { ...now, byKeys };
      }
      if (extend && now !== null) {
        return {
          from: Math.min(now.anchor, verse),
          to: Math.max(now.anchor, verse),
          anchor: now.anchor,
          byText: false,
          byKeys,
        };
      }
      if (now !== null && !now.byText && now.from === verse && now.to === verse) return null;
      return { from: verse, to: verse, anchor: verse, byText: false, byKeys };
    });
  }, []);

  /**
   * Shift with an arrow key: from verse `at` to the `next`. A run that ends at `at` goes on or
   * draws back; otherwise one starts there.
   */
  const pickRun = useCallback((at: number, next: number) => {
    window.getSelection()?.removeAllRanges();
    setSelection((now) => {
      const goesOn = now?.byText === false && (at === now.from || at === now.to);
      const anchor = goesOn ? now.anchor : at;
      return {
        from: Math.min(anchor, next),
        to: Math.max(anchor, next),
        anchor,
        byText: false,
      };
    });
  }, []);

  const clear = useCallback(() => {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  }, []);

  /** A press on the page that is not on a verse number lets go of the numbers' selection. */
  const press = useCallback((target: EventTarget) => {
    setPressing(true);
    if (
      target instanceof Element &&
      target.closest(".verse-label, .verse-number, .listening-number")
    )
      return;
    setSelection((now) => (now?.byText === false ? null : now));
  }, []);

  /** Where the selected verses are on screen now. */
  const measure = useCallback((): DOMRect | null => {
    const box = page.current;
    if (selection === null || box === null) return null;
    if (selection.byText) {
      const chosen = window.getSelection();
      return chosen !== null && chosen.rangeCount > 0
        ? chosen.getRangeAt(0).getBoundingClientRect()
        : null;
    }
    let top = Number.POSITIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    let left = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    // Only the selected verses are looked up: this runs on every scroll, and a long chapter has
    // thousands of verse elements. A verse may be in more than one piece (paragraphs, poetry).
    for (let verse = selection.from; verse <= selection.to; verse += 1) {
      for (const element of box.querySelectorAll(`[data-v="${verse}"]`)) {
        const rect = element.getBoundingClientRect();
        top = Math.min(top, rect.top);
        bottom = Math.max(bottom, rect.bottom);
        left = Math.min(left, rect.left);
        right = Math.max(right, rect.right);
      }
    }
    return Number.isFinite(top) ? new DOMRect(left, top, right - left, bottom - top) : null;
  }, [page, selection]);

  return {
    selection: pressing ? null : selection,
    marked: selection,
    pickVerse,
    pickRun,
    clear,
    press,
    measure,
  };
}

/** `16`, or `16–18` for a range. */
export const verseLabel = (from: number, to: number) =>
  from === to ? `${from}` : `${from}\u2013${to}`;

/** The verses from one to another, both included. */
export const versesIn = (verses: readonly Verse[], from: number, to: number) =>
  verses.filter((verse) => verse.number >= from && verse.number <= to);

/** Verses as text to paste elsewhere: the reference, then each verse with its number. */
export function versesAsText(
  verses: readonly Verse[],
  from: number,
  to: number,
  reference: string,
): string {
  const lines = versesIn(verses, from, to).map((verse) => {
    const text = verse.nodes
      .map((node) => ("text" in node && !("heading" in node) ? node.text : " "))
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    return from === to ? text : `${verse.number} ${text}`;
  });
  return `${reference}\n${lines.join("\n")}`;
}

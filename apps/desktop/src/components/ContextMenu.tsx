import {
  BookHeart,
  BookOpen,
  Copy,
  Eraser,
  Headphones,
  Image,
  type LucideIcon,
  MapPin,
  NotebookPen,
  TextQuote,
  TextSearch,
  User,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { isLearning, LONGEST } from "../byHeart";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { type NameOnPage, namesOnPage } from "../people";
import { localDate } from "../progress";
import { clearVerseSelection, verseAt, verseLabel, versesAsText, versesIn } from "../selection";
import { readAloudFrom, useSpeech } from "../speech";
import { useReader } from "../store";
import type { Colour } from "../types";
import { type MenuAction, menuEntries } from "../workspace/registry";
import { COLOURS } from "./SelectionBar";
import { APPLE } from "./Shortcut";
import { usePicture } from "./VersePicture";

/*
 * The app's own right-click menu, in place of the web view's (Back, Refresh, Save as, Print,
 * Inspect), none of which belong in a reader. On a verse it offers what the selection bar does;
 * elsewhere, a way to another passage.
 */

interface Action {
  kind: "action";
  key: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
  run: () => void;
}

interface Colours {
  kind: "colours";
  /** The colour every verse already has, if they share one. */
  current: Colour | null;
  run: (colour: Colour) => void;
}

type Entry = Action | Colours | { kind: "line" };

interface Menu {
  /** Each opening is new, even at the same place. */
  id: number;
  label: string;
  entries: Entry[];
  left: number;
  top: number;
  /** Where the menu goes when there is no room below: the top of what it was opened for. */
  above: number;
  byKeyboard: boolean;
}

interface Range {
  from: number;
  to: number;
}

interface MenuState {
  /** The menu that is open; null while none is. */
  menu: Menu | null;
  show: (menu: Menu | null) => void;
}

const useMenu = create<MenuState>()((set) => ({
  menu: null,
  show: (menu) => set({ menu }),
}));

const EDGE = 8;
const MOD = APPLE ? "\u2318" : "Ctrl+";

/** Fields keep the web view's own menu, see `ContextMenu`. */
const isEditable = (element: Element) =>
  element.closest('input, textarea, [contenteditable]:not([contenteditable="false"])') !== null;

const within = (range: Range, verse: number) => verse >= range.from && verse <= range.to;

/** The verses whose text is selected in `page`, if the selection lies in its verses. */
function selectedVerses(page: HTMLElement): Range | null {
  const chosen = window.getSelection();
  if (chosen === null || chosen.isCollapsed || chosen.rangeCount === 0) return null;
  const first = verseAt(chosen.anchorNode, page);
  const last = verseAt(chosen.focusNode, page);
  if (first === null || last === null) return null;
  return { from: Math.min(first, last), to: Math.max(first, last) };
}

/** The verses picked by their numbers, which the page marks with `data-selected`. */
function pickedVerses(page: HTMLElement): Range | null {
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const element of page.querySelectorAll("[data-v][data-selected]")) {
    const verse = Number(element.getAttribute("data-v"));
    from = Math.min(from, verse);
    to = Math.max(to, verse);
  }
  return Number.isFinite(from) ? { from, to } : null;
}

/** The text selected anywhere but in a field, as it would be copied. */
function selectedText(): string | null {
  const chosen = window.getSelection();
  if (chosen === null || chosen.isCollapsed) return null;
  const text = chosen.toString();
  return text.trim() === "" ? null : text;
}

/**
 * What to search for, given selected text: its words, as a phrase when there are several.
 * Verse numbers caught in the selection are left out. A long passage is not a search.
 */
export function searchFor(text: string): string | null {
  const words = text
    .split(/\s+/)
    .filter((word) => /\p{L}/u.test(word))
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));
  if (words.length === 0 || words.length > 12) return null;
  return words.length === 1 ? (words[0] ?? null) : `"${words.join(" ")}"`;
}

/** At most `length` characters of `text`, cut at the end with an ellipsis. */
const shorten = (text: string, length: number) =>
  text.length <= length ? text : `${text.slice(0, length - 1).trimEnd()}\u2026`;

function copyEntry(text: string): Action {
  return {
    kind: "action",
    key: "copy",
    label: "Copy",
    icon: Copy,
    hint: `${MOD}C`,
    run: () => void navigator.clipboard?.writeText(text),
  };
}

/** Copy, highlight, write a note on, and search from the verses `range` of the open chapter. */
function verseMenu(
  range: Range,
  text: string | null,
  page: HTMLElement,
): Pick<Menu, "label" | "entries"> | null {
  const { library, reading, openSearch } = useReader.getState();
  if (library.status !== "ready" || reading.status !== "ready") return null;
  const { location } = reading;
  const { from, to } = range;
  const reference = `${chapterBook(library.books, location.book)} ${location.chapter}:${verseLabel(from, to)}`;
  const notes = useNotes.getState();
  const place = `${location.book} ${location.chapter}`;
  const highlights =
    notes.places[place]?.highlights ??
    (notes.chapter?.place === place ? notes.chapter.highlights : {});
  const colours = new Set<Colour | undefined>();
  for (let verse = from; verse <= to; verse++) colours.add(highlights[verse]);
  const [only] = colours;
  const query = text === null ? null : searchFor(text);

  const entries: Entry[] = [];
  if (text !== null) entries.push(copyEntry(text));
  entries.push(
    {
      kind: "action",
      key: "copy-verses",
      label: `Copy ${reference}`,
      icon: TextQuote,
      run: () => {
        const copied = versesAsText(reading.chapter.verses, from, to, reference);
        void navigator.clipboard?.writeText(copied);
        clearVerseSelection();
      },
    },
    {
      kind: "action",
      key: "picture",
      label: "Make a picture",
      icon: Image,
      run: () => {
        usePicture.getState().show({
          ...location,
          reference,
          translation: library.info.name,
          verses: versesIn(reading.chapter.verses, from, to),
        });
        clearVerseSelection();
      },
    },
    { kind: "line" },
    {
      kind: "colours",
      current: colours.size === 1 ? (only ?? null) : null,
      run: (colour) => {
        void notes.highlight(location, from, to, colour);
        clearVerseSelection();
      },
    },
  );
  if ([...colours].some((colour) => colour !== undefined)) {
    entries.push({
      kind: "action",
      key: "unhighlight",
      label: "Remove highlight",
      icon: Eraser,
      run: () => {
        void notes.highlight(location, from, to, null);
        clearVerseSelection();
      },
    });
  }
  const passage = {
    book: location.book,
    chapter: location.chapter,
    verse: from,
    end_chapter: location.chapter,
    end_verse: to,
  };
  entries.push(
    { kind: "line" },
    {
      kind: "action",
      key: "note",
      label: "Write a note",
      icon: NotebookPen,
      run: () => {
        void notes.startNote(passage);
        clearVerseSelection();
      },
    },
  );
  // As the selection bar does: not for a stretch too long to learn.
  if (to - from < LONGEST) {
    const learning = isLearning(notes.progress.byHeart, passage);
    entries.push({
      kind: "action",
      key: "by-heart",
      label: learning ? "Stop learning by heart" : "Learn by heart",
      icon: BookHeart,
      run: () => {
        void (learning
          ? notes.removeByHeart(passage)
          : notes.addByHeart(passage, localDate(Date.now())));
        clearVerseSelection();
      },
    });
  }
  if (useSpeech.getState().available) {
    entries.push({
      kind: "action",
      key: "read-aloud",
      label: "Read aloud from here",
      icon: Headphones,
      run: () => {
        clearVerseSelection();
        readAloudFrom(from);
      },
    });
  }
  const names = namesOnPage(page, from, to);
  const called = namesLabel(names);
  if (called !== undefined) {
    entries.push(
      { kind: "line" },
      {
        kind: "action",
        key: "names",
        label: called,
        icon: iconOf(names),
        run: () => {
          const anchor = versesBox(page, range);
          if (anchor !== null) showNames(names, anchor, true);
        },
      },
    );
  }
  if (query !== null) {
    entries.push(
      { kind: "line" },
      {
        kind: "action",
        key: "search",
        label: `Search for \u201c${shorten(query.replaceAll('"', ""), 28)}\u201d`,
        icon: TextSearch,
        run: () => {
          openSearch(query);
          clearVerseSelection();
        },
      },
    );
  }
  return { label: reference, entries };
}

/** What the way to the names in some verses is called: who it is where there is one, or none. */
export const namesLabel = (names: readonly NameOnPage[]): string | undefined =>
  names.length > 1 ? "People and places" : names[0] && `About ${names[0].name}`;

const iconOf = (names: readonly NameOnPage[]) =>
  names.length > 1 ? Users : names[0]?.kind === "place" ? MapPin : User;

/**
 * Opens the card of the one person or place named, or a menu of them where there are several, by
 * `anchor`. The card is the one a press of the name in the text opens.
 */
export function showNames(names: readonly NameOnPage[], anchor: DOMRect, byKeyboard: boolean) {
  const open = ({ element }: NameOnPage) => {
    clearVerseSelection();
    element.click();
  };
  const [only] = names;
  if (only !== undefined && names.length === 1) return open(only);
  useMenu.getState().show({
    id: ++opened,
    label: "People and places",
    entries: names.map((name) => ({
      kind: "action",
      key: name.id,
      label: name.name,
      icon: iconOf([name]),
      run: () => open(name),
    })),
    left: anchor.left,
    top: anchor.bottom + 4,
    above: anchor.top - 4,
    byKeyboard,
  });
}

/** Anywhere else: copy what is selected, and go to a passage. */
function generalMenu(
  target: Element | null,
  text: string | null,
): Pick<Menu, "label" | "entries"> | null {
  const { library, paletteOpen, setPaletteOpen } = useReader.getState();
  const entries: Entry[] = [];
  const inDialog = paletteOpen || target?.closest('[role="dialog"]') != null;
  // A pane's tab has a menu of its own, from the features that registered one.
  const own = target === null || inDialog ? [] : menuEntries(target).map(action);
  if (target?.closest(".pane-tab") != null) {
    return own.length === 0 ? null : { label: "Pane", entries: own };
  }
  if (text !== null) entries.push(copyEntry(text));
  if (library.status === "ready" && !inDialog) {
    if (entries.length > 0) entries.push({ kind: "line" });
    entries.push({
      kind: "action",
      key: "go",
      label: "Go to a passage\u2026",
      icon: BookOpen,
      hint: `${MOD}K`,
      run: () => setPaletteOpen(true),
    });
  }
  if (own.length > 0) {
    if (entries.length > 0) entries.push({ kind: "line" });
    entries.push(...own);
  }
  return entries.length === 0 ? null : { label: "Actions", entries };
}

/** A registered right-click row, as a row of this menu. */
const action = (entry: MenuAction): Action => ({ kind: "action", ...entry });

/** The box of the verses `range` in `page`. */
function versesBox(page: HTMLElement, range: Range): DOMRect | null {
  let box: DOMRect | null = null;
  for (const element of page.querySelectorAll("[data-v]")) {
    if (!within(range, Number(element.getAttribute("data-v")))) continue;
    const rect = element.getBoundingClientRect();
    box =
      box === null
        ? rect
        : new DOMRect(
            Math.min(box.left, rect.left),
            Math.min(box.top, rect.top),
            Math.max(box.right, rect.right) - Math.min(box.left, rect.left),
            Math.max(box.bottom, rect.bottom) - Math.min(box.top, rect.top),
          );
  }
  return box;
}

let opened = 0;

/**
 * What the menu offers for `target`, and where it opens: at the pointer, or from the keyboard
 * under what it is about (the selected text, the picked verses or the focused element).
 */
function menuFor(target: Element | null, pointer: { x: number; y: number } | null): Menu | null {
  // The text the menu is about: the one under the pointer, or the leading pane's.
  const page =
    target?.closest<HTMLElement>("article.page, .listening-text") ??
    document.querySelector<HTMLElement>(".listening-text") ??
    document.querySelector<HTMLElement>("[data-lead] article.page, main article.page") ??
    document.querySelector<HTMLElement>("article.page");
  const onPage = page !== null && (target === null || page.contains(target));
  const clicked = page !== null && target !== null && onPage ? verseAt(target, page) : null;
  const bySelection = page !== null && onPage ? selectedVerses(page) : null;
  const picked = page !== null && onPage ? pickedVerses(page) : null;
  let text = selectedText();

  let range: Range | null = null;
  let anchor: DOMRect | null = null;
  if (bySelection !== null && (clicked === null || within(bySelection, clicked))) {
    range = bySelection;
    anchor = window.getSelection()?.getRangeAt(0).getBoundingClientRect?.() ?? null;
  } else if (picked !== null && (clicked === null ? pointer === null : within(picked, clicked))) {
    range = picked;
  } else if (clicked !== null) {
    // A verse outside what was selected: the menu is about that verse alone.
    range = { from: clicked, to: clicked };
    text = null;
    clearVerseSelection();
  }
  if (range !== null && page !== null && anchor === null) anchor = versesBox(page, range);

  const content =
    range !== null && page !== null ? verseMenu(range, text, page) : generalMenu(target, text);
  if (content === null) return null;

  if (pointer !== null) {
    return {
      id: ++opened,
      ...content,
      left: pointer.x,
      top: pointer.y,
      above: pointer.y,
      byKeyboard: false,
    };
  }
  anchor ??= target?.getBoundingClientRect() ?? null;
  const left = anchor?.left ?? window.innerWidth / 2 - 110;
  const top = anchor === null ? window.innerHeight / 3 : anchor.bottom + 4;
  return { id: ++opened, ...content, left, top, above: (anchor?.top ?? top) - 4, byKeyboard: true };
}

/**
 * Listens for right-clicks, the context-menu key and Shift+F10 anywhere in the window and shows
 * the app's menu in place of the web view's.
 *
 * Text fields keep the web view's own menu: it has cut, copy, paste and select all, spelling
 * suggestions and the emoji panel, and it pastes without the page needing to read the
 * clipboard, which a menu of our own could only do with a clipboard permission. In development
 * builds Shift+right-click also gives the native menu, for Inspect.
 */
export function ContextMenu() {
  const { menu, show } = useMenu();
  // The context-menu key opens the menu on its own key press; the event the web view sends
  // after it is then only kept from showing the native one.
  const fromKeyboard = useRef(0);

  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      if (import.meta.env.DEV && event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target !== null && isEditable(target)) return;
      event.preventDefault();
      if (performance.now() < fromKeyboard.current) return;
      if (target?.closest(".context-menu")) return;
      show(menuFor(target, { x: event.clientX, y: event.clientY }));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
      const focused = document.activeElement;
      if (focused !== null && isEditable(focused)) return;
      event.preventDefault();
      fromKeyboard.current = performance.now() + 800;
      // From the bar over the verses picked, it is about them.
      const nowhere = focused === document.body || focused?.closest(".selection-bar") != null;
      show(menuFor(nowhere ? null : focused, null));
    };
    document.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKey);
    };
  }, [show]);

  if (menu === null) return null;
  return <MenuSurface key={menu.id} menu={menu} onClose={() => show(null)} />;
}

interface Stop {
  key: string;
  /** Which line of the menu it is on: the colours share one. */
  row: number;
  run: () => void;
  /** Where the arrow keys land first in its row. */
  preferred: boolean;
}

function stopsOf(entries: readonly Entry[]): Stop[] {
  const stops: Stop[] = [];
  entries.forEach((entry, row) => {
    if (entry.kind === "action") {
      stops.push({ key: entry.key, row, run: entry.run, preferred: true });
    } else if (entry.kind === "colours") {
      for (const { colour } of COLOURS) {
        stops.push({
          key: `colour ${colour}`,
          row,
          run: () => entry.run(colour),
          preferred: entry.current === colour,
        });
      }
    }
  });
  return stops;
}

function MenuSurface({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const items = useRef(new Map<string, HTMLElement>());
  const stops = useMemo(() => stopsOf(menu.entries), [menu.entries]);
  const [active, setActive] = useState<string | null>(
    menu.byKeyboard ? (stops[0]?.key ?? null) : null,
  );
  const [place, setPlace] = useState<{ left: number; top: number; origin: string } | null>(null);
  // Where the focus was, to give it back when the menu is closed from the keyboard.
  const [before] = useState(() => document.activeElement);
  // The key handler reads the active item without being set up again for every move.
  const activeKey = useRef(active);
  activeKey.current = active;

  // Kept inside the window: it opens to the left or above when there is no room.
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    const { width, height } = element.getBoundingClientRect();
    let { left, top } = menu;
    let x = "left";
    let y = "top";
    if (left + width > window.innerWidth - EDGE) {
      left = menu.byKeyboard ? window.innerWidth - EDGE - width : left - width;
      x = "right";
    }
    if (top + height > window.innerHeight - EDGE) {
      top = menu.above - height;
      y = "bottom";
    }
    left = Math.max(EDGE, Math.min(left, window.innerWidth - EDGE - width));
    top = Math.max(EDGE, Math.min(top, window.innerHeight - EDGE - height));
    setPlace({ left, top, origin: `${y} ${x}` });
  }, [menu]);

  const placed = place !== null;
  useEffect(() => {
    // Out of sight until it has its place, and what is out of sight cannot have the focus.
    if (!placed) return;
    const target = active === null ? box.current : (items.current.get(active) ?? null);
    target?.focus({ preventScroll: true });
    // A long run of verses names more than the menu has room for, and it scrolls.
    target?.scrollIntoView?.({ block: "nearest" });
  }, [active, placed]);

  const giveBack = useCallback(() => {
    // The bar over the verses is hidden while the menu is open, and could not take it.
    delete document.documentElement.dataset.menu;
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
  }, [before]);

  useEffect(() => {
    const close = (back: boolean) => {
      if (back) giveBack();
      onClose();
    };
    const choose = (stop: Stop | undefined) => {
      if (stop === undefined) return;
      close(true);
      stop.run();
    };
    const outside = (event: Event) =>
      !(event.target instanceof Node && box.current?.contains(event.target));
    const onPointer = (event: PointerEvent) => {
      if (outside(event)) close(false);
    };
    const onScroll = (event: Event) => {
      if (outside(event)) close(true);
    };
    const onLeave = () => close(true);
    const onKey = (event: KeyboardEvent) => {
      const at = stops.findIndex((stop) => stop.key === activeKey.current);
      const current = stops[at];
      let next: Stop | undefined;
      switch (event.key) {
        case "Escape":
        case "Tab":
          close(true);
          break;
        case "Enter":
        case " ":
          choose(current);
          break;
        case "ArrowDown":
        case "ArrowUp":
        case "Home":
        case "End": {
          const down = event.key === "ArrowDown" || event.key === "Home";
          const order = down ? stops : [...stops].reverse();
          const from =
            event.key === "Home" || event.key === "End" || current === undefined
              ? -1
              : order.indexOf(current);
          const row = from === -1 ? undefined : current?.row;
          // The next line along, wrapping round at the ends as system menus do.
          const found =
            order.slice(from + 1).find((stop) => stop.row !== row) ??
            order.find((stop) => stop.row !== row);
          const line = stops.filter((stop) => stop.row === found?.row);
          next = line.find((stop) => stop.preferred) ?? line[0];
          break;
        }
        case "ArrowLeft":
        case "ArrowRight": {
          const step = stops[at + (event.key === "ArrowRight" ? 1 : -1)];
          next = current !== undefined && step?.row === current.row ? step : current;
          break;
        }
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (next !== undefined) setActive(next.key);
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onLeave);
    window.addEventListener("blur", onLeave);
    window.addEventListener("keydown", onKey, true);
    document.documentElement.dataset.menu = "open";
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onLeave);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("keydown", onKey, true);
      delete document.documentElement.dataset.menu;
    };
  }, [stops, giveBack, onClose]);

  const choose = (key: string) => {
    const stop = stops.find((candidate) => candidate.key === key);
    if (stop === undefined) return;
    giveBack();
    onClose();
    stop.run();
  };

  const hold = (key: string) => (element: HTMLElement | null) => {
    if (element === null) items.current.delete(key);
    else items.current.set(key, element);
  };

  return createPortal(
    <div
      ref={box}
      role="menu"
      aria-label={menu.label}
      tabIndex={-1}
      className="context-menu pop"
      style={{
        left: place?.left ?? menu.left,
        top: place?.top ?? menu.top,
        transformOrigin: place?.origin,
        visibility: place === null ? "hidden" : undefined,
      }}
      // Pressing the menu must not clear the text selection it acts on.
      onPointerDown={(event) => event.preventDefault()}
      onPointerLeave={() => setActive(null)}
    >
      {menu.entries.map((entry, index) => {
        if (entry.kind === "line") {
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines are fixed in their place
          return <hr key={`line ${index}`} className="menu-line" />;
        }
        if (entry.kind === "colours") {
          return (
            // biome-ignore lint/a11y/useSemanticElements: a group of menu items, not a form
            <div key="colours" role="group" aria-label="Highlight" className="menu-colours">
              {COLOURS.map(({ colour, label }) => {
                const key = `colour ${colour}`;
                return (
                  <button
                    key={colour}
                    ref={hold(key)}
                    type="button"
                    role="menuitemradio"
                    tabIndex={-1}
                    className="swatch"
                    data-colour={colour}
                    data-active={active === key ? "" : undefined}
                    aria-checked={entry.current === colour}
                    aria-label={`Highlight ${label.toLowerCase()}`}
                    title={label}
                    onPointerMove={() => active !== key && setActive(key)}
                    onClick={() => choose(key)}
                  />
                );
              })}
            </div>
          );
        }
        const Icon = entry.icon;
        return (
          <button
            key={entry.key}
            ref={hold(entry.key)}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="menu-item"
            data-active={active === entry.key ? "" : undefined}
            onPointerMove={() => active !== entry.key && setActive(entry.key)}
            onClick={() => choose(entry.key)}
          >
            <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
            <span className="menu-label">{entry.label}</span>
            {entry.hint === undefined ? null : (
              <span className="menu-hint" aria-hidden="true">
                {entry.hint}
              </span>
            )}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

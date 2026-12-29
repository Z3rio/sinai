import {
  ArrowDown,
  ArrowUp,
  Command as CommandIcon,
  CornerDownLeft,
  Lightbulb,
  Search,
  Tags,
  TextSearch,
} from "lucide-react";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { errorMessage, search } from "../api";
import { jump, nearest } from "../jump";
import { findQuestions, openQuestion, type Question } from "../learn";
import { chapterBook, neighbours } from "../navigation";
import { verseCount } from "../numbers";
import { PLACES, placeOf } from "../places";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import { openTheme } from "../study";
import type { Book, Location } from "../types";
import { type Command, command, findCommands, type Keys } from "../workspace/registry";
import { useTabInside } from "./Modal";
import { APPLE } from "./Shortcut";
import { useAskedTheme } from "./ThemesPane";

type Row =
  | {
      kind: "place";
      book: Book;
      chapter: number;
      verse?: number;
      to?: number;
      /** Why the row is offered when it is not the place that was typed. */
      hint?: string;
    }
  | { kind: "command"; command: Command }
  /** `meant` is a search for what may have been meant, where the words typed found nothing. */
  | { kind: "search"; query: string; meant?: true }
  | { kind: "theme"; called: string; topic: string }
  | { kind: "question"; question: Question };

/** A command's keys, written the way the platform writes them. */
function keysOf(keys: Keys): string[] {
  const key = keys.key.length === 1 ? keys.key.toUpperCase() : keys.key;
  return [
    ...(keys.mod ? [APPLE ? "⌘" : "Ctrl"] : []),
    ...(keys.shift ? [APPLE ? "⇧" : "Shift"] : []),
    ...(keys.alt ? [APPLE ? "⌥" : "Alt"] : []),
    key,
  ];
}

/** What is typed is put as a question, and not only words to look for. */
const ASKING = /^(what|why|who|how|when|do|does|did|can|is|are|should)\s|\?$/i;

/** How long typing must pause before the palette counts the verses a search would find. */
const COUNT_DELAY = 120;

/** What a row is called: `John 3`, `John 3:16`, `John 3:16–18`. */
function placeName(row: Extract<Row, { kind: "place" }>): string {
  const verses =
    row.verse === undefined
      ? ""
      : row.to === undefined
        ? `:${row.verse}`
        : `:${row.verse}\u2013${row.to}`;
  return `${chapterBook([row.book], row.book.code)} ${row.chapter}${verses}`;
}

/** The quick way anywhere: type a place and press Enter, or words to search the text for. */
export function Palette({ books }: { books: readonly Book[] }) {
  const open = useReader((state) => state.paletteOpen);
  return open ? <PaletteDialog books={books} /> : null;
}

function PaletteDialog({ books }: { books: readonly Book[] }) {
  const here = useReader((state) => state.reading.location);
  const showing = useReader((state) => placeOf(state.page));
  const goTo = useReader((state) => state.goTo);
  const setPaletteOpen = useReader((state) => state.setPaletteOpen);
  const openSearch = useReader((state) => state.openSearch);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState<{
    query: string;
    total: number | string;
    suggestion?: string | undefined;
  } | null>(null);
  const words = query.trim();
  // Words with letters in them may be found in the text. Numbers alone only ever mean a place.
  const searchable = /\p{L}/u.test(words);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useTabInside(box);
  const foundNothing = searchable && count?.query === words && count.total === 0;
  const suggestion = foundNothing ? count.suggestion : undefined;
  const theme = useAskedTheme(words, foundNothing);

  const rows = useMemo<Row[]>(() => {
    if (words !== "") {
      const places: Row[] = jump(books, words, here).map((target) => ({
        kind: "place",
        ...target,
      }));
      const near = places.length === 0 ? nearest(books, words, here) : null;
      if (near !== null) {
        const { book, chapter, asked } = near;
        places.push({
          kind: "place",
          book,
          chapter,
          hint: `There is no ${chapterBook([book], book.code)} ${asked}`,
        });
      }
      // What the app can do, by its name: "open beside", "compare", "notes".
      const commands: Row[] = searchable
        ? findCommands(words, 3)
            .filter((command) => command.id !== "palette")
            .map((command) => ({ kind: "command", command }))
        : [];
      if (!searchable) return places;
      const questions: Row[] = findQuestions(words).map((question) => ({
        kind: "question",
        question,
      }));
      const search: Row = { kind: "search", query: words };
      // Words are looked for in the text, unless they are put as a question.
      const rows: Row[] = ASKING.test(words)
        ? [...places, ...commands, ...questions, search]
        : [...places, ...commands, search, ...questions];
      // Words no verse has are not the end: what may have been meant, and the theme they name.
      if (suggestion !== undefined) rows.push({ kind: "search", query: suggestion, meant: true });
      if (foundNothing && theme !== null) rows.push({ kind: "theme", ...theme });
      return rows;
    }
    // Before anything is typed, offer the chapters next to where the reader is, and the places.
    const { previous, next } = neighbours(books, here);
    const beside = (target: Location | null, hint: string): Row[] => {
      const book = books.find((candidate) => candidate.code === target?.book);
      return target === null || book === undefined
        ? []
        : [{ kind: "place", book, chapter: target.chapter, hint }];
    };
    const places: Row[] = PLACES.flatMap(({ id }) => {
      const found = id === showing ? undefined : command(`place-${id}`);
      return found === undefined ? [] : [{ kind: "command", command: found }];
    });
    return [...beside(next, "Next chapter"), ...beside(previous, "Previous chapter"), ...places];
  }, [books, words, searchable, here, showing, foundNothing, suggestion, theme]);

  // Count what a search would find once typing pauses, so the row can say before it is chosen.
  useEffect(() => {
    if (!searchable) return;
    let current = true;
    const timer = window.setTimeout(() => {
      search(words, 0, 0).then(
        ({ total, suggestion }) => current && setCount({ query: words, total, suggestion }),
        (error: unknown) => current && setCount({ query: words, total: errorMessage(error) }),
      );
    }, COUNT_DELAY);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [words, searchable]);

  // Give the focus back to whatever had it, so the keyboard carries on where it was.
  useEffect(() => {
    const before = document.activeElement;
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
  });

  const close = () => setPaletteOpen(false);
  const choose = (row: Row | undefined) => {
    if (row === undefined) return;
    close();
    if (row.kind === "search") openSearch(row.query);
    else if (row.kind === "theme") openTheme(row.topic);
    else if (row.kind === "question") openQuestion(row.question);
    else if (row.kind === "command") row.command.run();
    else void goTo({ book: row.book.code, chapter: row.chapter, verse: row.verse, to: row.to });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center px-4 pt-[16vh]">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={close}
        className="scrim absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]"
      />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Go to or search"
        className="pop relative w-full max-w-[540px] overflow-hidden rounded-2xl border border-line-strong bg-raised shadow-[var(--shadow-pop)]"
      >
        <div className="flex h-[52px] items-center gap-3 border-line border-b px-4">
          <Search size={16} strokeWidth={2} aria-hidden="true" className="flex-none text-faint" />
          <input
            // biome-ignore lint/a11y/noAutofocus: the dialog exists to be typed into
            autoFocus
            type="text"
            role="combobox"
            aria-expanded={rows.length > 0}
            aria-controls="palette-results"
            aria-activedescendant={rows[active] === undefined ? undefined : `palette-row-${active}`}
            aria-label="Place or words"
            placeholder="Go to jn 3:16, or search for words"
            spellCheck={false}
            autoComplete="off"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((index) => (rows.length === 0 ? 0 : (index + 1) % rows.length));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((index) =>
                  rows.length === 0 ? 0 : (index - 1 + rows.length) % rows.length,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                choose(rows[active]);
              } else if (event.key === "Escape") {
                event.preventDefault();
                close();
              }
            }}
            className="h-full min-w-0 flex-1 cursor-text bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
          />
        </div>

        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-muted">
            {query.trim() === ""
              ? "Type a place, like jn 3:16, or words to search for."
              : `No book or chapter matches “${words}”.`}
          </p>
        ) : (
          <div
            ref={list}
            id="palette-results"
            role="listbox"
            aria-label="Places and searches"
            className="max-h-[320px] overflow-y-auto p-1.5"
          >
            {rows.map((row, index) => {
              if (row.kind === "search") {
                const total = count?.query === row.query ? count.total : null;
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the text field handles the keys
                  <div
                    key={row.meant ? "meant" : "search"}
                    id={`palette-row-${index}`}
                    role="option"
                    aria-selected={index === active}
                    tabIndex={-1}
                    onPointerMove={() => setActive(index)}
                    onClick={() => choose(row)}
                    className={`flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13.5px] ${
                      index === active ? "bg-hover text-ink" : "text-muted"
                    } ${index > 0 ? "mt-1" : ""}`}
                  >
                    <TextSearch
                      size={15}
                      strokeWidth={2}
                      aria-hidden="true"
                      className="-mx-[3px] flex-none text-faint"
                    />
                    <span className="truncate text-ink">
                      {row.meant ? "Did you mean" : "Search for"}{" "}
                      <span className="font-medium">“{row.query}”</span>
                      {row.meant ? "?" : null}
                    </span>
                    <span className="ml-auto flex-none text-[12px] text-faint tabular-nums">
                      {row.meant || total === null
                        ? null
                        : typeof total === "string"
                          ? "Search is unavailable"
                          : total === 0
                            ? "No verses"
                            : verseCount(total)}
                    </span>
                  </div>
                );
              }
              if (row.kind === "theme") {
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the text field handles the keys
                  <div
                    key="theme"
                    id={`palette-row-${index}`}
                    role="option"
                    aria-selected={index === active}
                    tabIndex={-1}
                    onPointerMove={() => setActive(index)}
                    onClick={() => choose(row)}
                    className={`mt-1 flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13.5px] ${
                      index === active ? "bg-hover text-ink" : "text-muted"
                    }`}
                  >
                    <Tags
                      size={15}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className="-mx-[3px] flex-none text-faint"
                    />
                    <span className="truncate font-medium text-ink">{row.called}</span>
                    <span className="ml-auto flex-none text-[12px] text-faint">
                      Verses on this theme
                    </span>
                  </div>
                );
              }
              if (row.kind === "question") {
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the text field handles the keys
                  <div
                    key={`question-${row.question.id}`}
                    id={`palette-row-${index}`}
                    role="option"
                    aria-selected={index === active}
                    tabIndex={-1}
                    onPointerMove={() => setActive(index)}
                    onClick={() => choose(row)}
                    className={`mt-1 flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13.5px] ${
                      index === active ? "bg-hover text-ink" : "text-muted"
                    }`}
                  >
                    <Lightbulb
                      size={15}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className="-mx-[3px] flex-none text-faint"
                    />
                    <span className="truncate font-medium text-ink">{row.question.asks}</span>
                    <span className="ml-auto flex-none text-[12px] text-faint">Learn</span>
                  </div>
                );
              }
              if (row.kind === "command") {
                const Icon = row.command.icon ?? CommandIcon;
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the text field handles the keys
                  <div
                    key={`command-${row.command.id}`}
                    id={`palette-row-${index}`}
                    role="option"
                    aria-selected={index === active}
                    tabIndex={-1}
                    onPointerMove={() => setActive(index)}
                    onClick={() => choose(row)}
                    className={`flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13.5px] ${
                      index === active ? "bg-hover text-ink" : "text-muted"
                    }`}
                  >
                    <Icon
                      size={15}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className="-mx-[3px] flex-none text-faint"
                    />
                    <span className="truncate text-ink">{row.command.title}</span>
                    {row.command.keys === undefined ? null : (
                      <span
                        className="ml-auto flex flex-none items-center gap-0.5"
                        aria-hidden="true"
                      >
                        {keysOf(row.command.keys).map((key) => (
                          <kbd key={key} className="kbd">
                            {key}
                          </kbd>
                        ))}
                      </span>
                    )}
                  </div>
                );
              }
              const section = sectionOf(row.book);
              const colour = {
                "--accent-h": section.hue,
                "--accent-c": section.chroma,
              } as CSSProperties;
              return (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the text field handles the keys
                <div
                  key={placeName(row)}
                  id={`palette-row-${index}`}
                  role="option"
                  aria-selected={index === active}
                  tabIndex={-1}
                  onPointerMove={() => setActive(index)}
                  onClick={() => choose(row)}
                  style={colour}
                  className={`tint flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13.5px] ${
                    index === active ? "bg-accent-soft text-ink" : "text-muted"
                  }`}
                >
                  <span aria-hidden="true" className="size-2 flex-none rounded-full bg-accent" />
                  <span className="truncate font-medium text-ink">{placeName(row)}</span>
                  <span className="ml-auto flex-none text-[12px] text-faint">
                    {row.hint ?? section.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex h-9 items-center gap-4 border-line border-t px-4 text-[11.5px] text-faint">
          <span className="flex items-center gap-1.5">
            <kbd className="kbd">
              <ArrowUp size={11} strokeWidth={2.25} aria-hidden="true" />
            </kbd>
            <kbd className="kbd">
              <ArrowDown size={11} strokeWidth={2.25} aria-hidden="true" />
            </kbd>
            Move
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="kbd">
              <CornerDownLeft size={11} strokeWidth={2.25} aria-hidden="true" />
            </kbd>
            Open
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <kbd className="kbd">Esc</kbd>
            Close
          </span>
        </div>
      </div>
    </div>
  );
}

import { ArrowRight, Search, Tags, X } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { theme as loadTheme } from "../api";
import { excerpt } from "../excerpt";
import { excerptKey, useExcerpts } from "../excerpts";
import { MARK_CLASS } from "../marks";
import { useCounted } from "../motion";
import { bookName, chapterBook } from "../navigation";
import { formatNumber, verseCount } from "../numbers";
import { sectionOf } from "../sections";
import { translationId, useReader } from "../store";
import { openTheme, openTool } from "../study";
import { smallCapitals } from "../text";
import type { Book, FoundVerse, SearchResults, SearchSegment, Theme } from "../types";
import { Invite } from "./Invite";
import { passageName } from "./NotesPanel";
import { excerptOf } from "./PassageList";
import { keyPassages, onlyWayTo, useAskedTheme } from "./ThemesPane";

/** How long typing must pause before the search runs. */
const TYPING_PAUSE = 150;
/** How many passages of a theme a search quotes, and how many verses of each at most. */
const QUOTED = 5;
const QUOTED_VERSES = 3;

/** Found verses of one book, in the order the search returned them. */
interface Group {
  book: Book | undefined;
  code: string;
  count: number;
  verses: FoundVerse[];
}

function groups(results: SearchResults, books: readonly Book[]): Group[] {
  const found: Group[] = [];
  for (const verse of results.verses) {
    const last = found.at(-1);
    if (last?.code === verse.book) {
      last.verses.push(verse);
    } else {
      found.push({
        book: books.find((book) => book.code === verse.book),
        code: verse.book,
        count: results.books.find((count) => count.book === verse.book)?.count ?? 0,
        verses: [verse],
      });
    }
  }
  return found;
}

/**
 * The sidebar while searching, or a search pane of the workspace: a search field and the verses
 * found, book by book.
 */
export function SearchPanel({
  books,
  onClose,
}: {
  books: readonly Book[];
  /** What closing does in a pane; in the sidebar it brings the books back. */
  onClose?: () => void;
}) {
  const search = useReader((state) => state.search);
  const runSearch = useReader((state) => state.runSearch);
  const closeSearch = useReader((state) => state.closeSearch);
  const close = onClose ?? closeSearch;
  const moreResults = useReader((state) => state.moreResults);
  const [text, setText] = useState(search.query);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Search as the reader types, once typing pauses.
  useEffect(() => {
    if (text === useReader.getState().search.query) return;
    const timer = window.setTimeout(() => void runSearch(text), TYPING_PAUSE);
    return () => window.clearTimeout(timer);
  }, [text, runSearch]);

  const { results } = search;
  const grouped = useMemo(() => (results === null ? [] : groups(results, books)), [results, books]);

  const resultRows = () => Array.from(list.current?.querySelectorAll("[data-result]") ?? []);
  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = resultRows();
    const at = rows.indexOf(document.activeElement as Element);
    if (at === -1) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? rows[at + 1] : rows[at - 1];
    if (next instanceof HTMLElement) next.focus();
    else if (event.key === "ArrowUp") field.current?.focus();
  };

  return (
    <>
      <div
        className="sidebar-head"
        data-tauri-drag-region={onClose === undefined ? true : undefined}
      >
        {/* biome-ignore lint/a11y/useSemanticElements: a search landmark around the field alone */}
        <div
          role="search"
          className="flex h-8 w-full items-center gap-2 rounded-lg border border-line-strong bg-pane pr-1 pl-2.5 transition-colors focus-within:border-faint"
        >
          <Search size={14} strokeWidth={2} aria-hidden="true" className="flex-none text-faint" />
          <input
            ref={field}
            // biome-ignore lint/a11y/noAutofocus: the panel opens to be typed into
            autoFocus
            type="search"
            aria-label="Search the Bible"
            placeholder="Search the Bible"
            spellCheck={false}
            autoComplete="off"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void runSearch(text);
              } else if (event.key === "ArrowDown") {
                const first = resultRows()[0];
                if (first instanceof HTMLElement) {
                  event.preventDefault();
                  first.focus();
                }
              } else if (event.key === "Escape") {
                event.preventDefault();
                if (text === "") {
                  close();
                } else {
                  setText("");
                  void runSearch("");
                }
              }
            }}
            className="search-field h-full min-w-0 flex-1 cursor-text bg-transparent text-ink outline-none placeholder:text-faint"
          />
          <button
            type="button"
            aria-label="Close search"
            title="Close search"
            onClick={close}
            className="flex size-6 flex-none items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink"
          >
            <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-none px-4 pt-1 pb-2 text-[11.5px] text-faint" aria-live="polite">
        <Summary
          onTry={(query) => {
            setText(query);
            void runSearch(query);
          }}
        />
      </div>

      {/* biome-ignore lint/a11y/noStaticElementInteractions: arrow keys move between the results */}
      <div
        ref={list}
        className="result-list arrive min-h-0 flex-1 overflow-y-auto px-2 pb-6"
        onKeyDown={moveFocus}
      >
        {search.query === "" ? (
          <Help />
        ) : (
          <ThemeAnswer query={search.query} foundNothing={results?.total === 0} books={books} />
        )}
        {results?.total === 0 ? <NothingFound query={search.query} /> : null}
        {grouped.map((group) => (
          <BookResults key={group.code} group={group} books={books} />
        ))}
        {results !== null && results.verses.length < results.total ? (
          <button
            type="button"
            onClick={() => void moreResults()}
            disabled={search.loadingMore}
            className="mx-2 mt-3 h-8 rounded-lg border border-line px-3 text-[12.5px] text-muted transition-colors hover:border-line-strong hover:text-ink disabled:opacity-60"
          >
            {search.loadingMore
              ? "Loading…"
              : `Show more (${formatNumber(results.total - results.verses.length)} left)`}
          </button>
        ) : null}
      </div>
    </>
  );
}

function Summary({ onTry }: { onTry: (query: string) => void }) {
  const search = useReader((state) => state.search);
  const { results } = search;
  const total = useCounted(results?.total ?? 0);
  if (search.status === "error") {
    return (
      <span role="alert" className="text-muted">
        {search.message}
      </span>
    );
  }
  if (search.query === "") return null;
  if (results === null) {
    return search.status === "loading" ? <span className="quiet-loading">Searching…</span> : null;
  }
  if (results.total === 0) {
    const { suggestion } = results;
    return (
      <span>
        No verses have “{search.query.trim()}”.
        {suggestion === undefined ? null : (
          <>
            {" "}
            Did you mean{" "}
            <button
              type="button"
              onClick={() => onTry(suggestion)}
              className="font-medium text-accent hover:underline"
            >
              {suggestion}
            </button>
            ?
          </>
        )}
      </span>
    );
  }
  const books = results.books.length;
  return (
    <span className={search.status === "loading" ? "opacity-60" : undefined}>
      {verseCount(total)} in {formatNumber(books)} {books === 1 ? "book" : "books"}
    </span>
  );
}

/** Where words no verse has, and no theme is named by, may still lead: the themes. */
function NothingFound({ query }: { query: string }) {
  const asked = useAskedTheme(query, true);
  if (asked !== null) return null;
  return (
    <div className="mx-2 mt-1">
      <Invite icon={Tags} way="Open the themes" onPress={() => openTool("themes")}>
        Search finds the words as this Bible writes them; what it says on a subject is gathered in
        the themes.
      </Invite>
    </div>
  );
}

/** What a search can say, shown before anything is typed. */
function Help() {
  const ways: [string, string][] = [
    ["shepherd", "Verses with the word"],
    ["love*", "Words that start with love"],
    ["faith hope", "Verses with both words"],
    ["“living water”", "The words in a row"],
    ["about forgiveness", "Verses on the theme, quoted"],
  ];
  return (
    <dl className="mx-2 mt-2 grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2.5 text-[12.5px]">
      {ways.map(([example, meaning]) => (
        <div key={example} className="contents">
          <dt className="font-serif text-[13.5px] text-ink">{example}</dt>
          <dd className="text-faint">{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * What the Bible says on the theme a search asks about, if it asks about one: the passages that
 * say most of it, from the topical index, quoted, and the way to the whole theme. Nothing is said in
 * words of the app's own; it is the index and the text.
 */
function ThemeAnswer({
  query,
  foundNothing,
  books,
}: {
  query: string;
  foundNothing: boolean;
  books: readonly Book[];
}) {
  const goTo = useReader((state) => state.goTo);
  const translation = useReader(translationId);
  const [found, setFound] = useState<{ name: string; theme: Theme | null } | null>(null);
  const asked = useAskedTheme(query, foundNothing);
  const name = asked?.topic ?? null;
  const called = asked?.called ?? "";
  useEffect(() => {
    if (name === null) return;
    let current = true;
    const load = async () => {
      const theme = await loadTheme(name, translation);
      const elsewhere = theme === null ? undefined : onlyWayTo(theme);
      return elsewhere === undefined ? theme : loadTheme(elsewhere, translation);
    };
    load().then(
      (theme) => current && setFound({ name, theme }),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [name, translation]);

  const theme = found?.name === name ? found.theme : null;
  const quoted = useMemo(() => (theme === null ? [] : keyPassages(theme, QUOTED)), [theme]);
  const excerpts = useMemo(
    () =>
      quoted.map(({ passage }) => {
        const shown = excerptOf(passage);
        const from = shown.from ?? 1;
        return { ...shown, to: Math.min(shown.to ?? from, from + QUOTED_VERSES - 1) };
      }),
    [quoted],
  );
  const texts = useExcerpts(excerpts, translation);
  if (theme === null || quoted.length === 0) return null;

  return (
    <section className="mt-1 mb-4" aria-label={`The theme ${called}`}>
      <h3 className="flex h-7 items-center gap-2 px-2 font-medium text-[11.5px] text-muted">
        <Tags size={12} strokeWidth={2} aria-hidden="true" className="flex-none text-accent" />
        <span className="flex-1 truncate">{called}: key verses</span>
      </h3>
      {quoted.map(({ passage, about }, at) => {
        const shown = excerpts[at];
        const text = shown === undefined ? undefined : texts.get(excerptKey(shown));
        const cut = shown !== undefined && passageEnd(passage) > (shown.to ?? 0);
        const label = passageName(books, passage);
        return (
          <button
            key={`${label} ${about}`}
            type="button"
            data-result=""
            aria-label={label}
            onClick={() =>
              void goTo({ book: passage.book, chapter: passage.chapter, verse: passage.verse })
            }
            className="result block w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-hover"
          >
            <span className="block truncate text-[11px]">
              <span className="font-semibold text-accent">{label}</span>
              {about === "" ? null : <span className="text-faint"> · {about}</span>}
            </span>
            <span className="result-text">
              {text === undefined ? "\u00a0" : `${text}${cut ? " …" : ""}`}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        data-result=""
        onClick={() => openTheme(theme.name)}
        className="group mx-2 mt-1 inline-flex items-center gap-1.5 rounded-md text-[12px] text-muted transition-colors hover:text-ink"
      >
        All of {called}, in Themes
        <ArrowRight
          size={13}
          strokeWidth={1.75}
          aria-hidden="true"
          className="transition-transform group-hover:translate-x-0.5"
        />
      </button>
    </section>
  );
}

/** The last verse of a passage in its first chapter. */
const passageEnd = (passage: { chapter: number; end_chapter: number; end_verse: number }) =>
  passage.end_chapter === passage.chapter ? passage.end_verse : Number.POSITIVE_INFINITY;

function BookResults({ group, books }: { group: Group; books: readonly Book[] }) {
  const focus = useReader((state) => state.focus);
  const goTo = useReader((state) => state.goTo);
  const section = group.book === undefined ? null : sectionOf(group.book);
  const colour =
    section === null
      ? undefined
      : ({ "--accent-h": section.hue, "--accent-c": section.chroma } as CSSProperties);
  const name = bookName(books, group.code);

  return (
    <section className="tint mt-3 first:mt-1" style={colour} aria-label={name}>
      <h3 className="flex h-7 items-center gap-2 px-2 font-medium text-[11.5px] text-muted">
        <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
        <span className="flex-1 truncate">{name}</span>
        <span className="text-faint tabular-nums">{formatNumber(group.count)}</span>
      </h3>
      {group.verses.map((verse) => {
        const current =
          focus !== null &&
          focus.book === verse.book &&
          focus.chapter === verse.chapter &&
          focus.from === verse.verse;
        return (
          <button
            key={`${verse.chapter}:${verse.verse}`}
            type="button"
            data-result=""
            aria-current={current ? "true" : undefined}
            aria-label={`${chapterBook(books, group.code)} ${verse.chapter}:${verse.verse}`}
            onClick={() =>
              void goTo({ book: verse.book, chapter: verse.chapter, verse: verse.verse })
            }
            className={`result grid w-full grid-cols-[2.6rem_minmax(0,1fr)] items-baseline rounded-md py-1.5 pr-2 text-left transition-colors ${
              current ? "bg-accent-soft" : "hover:bg-hover"
            }`}
          >
            <span className="pr-2 text-right font-semibold text-[11px] text-accent tabular-nums">
              {verse.chapter}:{verse.verse}
            </span>
            <span className="result-text">{snippet(verse)}</span>
          </button>
        );
      })}
    </section>
  );
}

/**
 * A found verse as text, with each run of found words in one highlight, even where the run
 * crosses words set apart differently, as "the LORD is my" does.
 */
function snippet(verse: FoundVerse): ReactNode {
  const runs: { hit: boolean; segments: SearchSegment[] }[] = [];
  for (const segment of excerpt(verse.segments)) {
    const hit = segment.hit === true;
    const last = runs.at(-1);
    if (last?.hit === hit) last.segments.push(segment);
    else runs.push({ hit, segments: [segment] });
  }
  return runs.map((run, index) => {
    const pieces = run.segments.map((segment, at) => {
      const marks = segment.marks ?? [];
      const className = marks.map((mark) => MARK_CLASS[mark]).join(" ") || undefined;
      const text = marks.includes("divine_name") ? smallCapitals(segment.text) : segment.text;
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: a found verse never changes in place
        <span key={at} className={className}>
          {text}
        </span>
      );
    });
    // biome-ignore lint/suspicious/noArrayIndexKey: as above
    return run.hit ? <mark key={index}>{pieces}</mark> : <span key={index}>{pieces}</span>;
  });
}

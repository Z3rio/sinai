import { Search, X } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { excerpt } from "../excerpt";
import { MARK_CLASS } from "../marks";
import { bookName } from "../navigation";
import { formatNumber, verseCount } from "../numbers";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import { smallCapitals } from "../text";
import type { Book, FoundVerse, SearchResults, SearchSegment } from "../types";

/** How long typing must pause before the search runs. */
const TYPING_PAUSE = 150;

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
        <Summary />
      </div>

      {/* biome-ignore lint/a11y/noStaticElementInteractions: arrow keys move between the results */}
      <div
        ref={list}
        className="result-list min-h-0 flex-1 overflow-y-auto px-2 pb-6"
        onKeyDown={moveFocus}
      >
        {search.query === "" ? <Help /> : null}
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

function Summary() {
  const search = useReader((state) => state.search);
  const { results } = search;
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
    return <span>No verses have “{search.query.trim()}”.</span>;
  }
  const books = results.books.length;
  return (
    <span className={search.status === "loading" ? "opacity-60" : undefined}>
      {verseCount(results.total)} in {formatNumber(books)} {books === 1 ? "book" : "books"}
    </span>
  );
}

/** What a search can say, shown before anything is typed. */
function Help() {
  const ways: [string, string][] = [
    ["shepherd", "Verses with the word"],
    ["love*", "Words that start with love"],
    ["faith hope", "Verses with both words"],
    ["“living water”", "The words in a row"],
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
            aria-label={`${name} ${verse.chapter}:${verse.verse}`}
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

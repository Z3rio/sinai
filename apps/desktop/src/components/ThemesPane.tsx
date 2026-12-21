import { ChevronLeft, Search } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { chapterThemes, errorMessage, theme as loadTheme, themeNames } from "../api";
import { scrollBehaviour } from "../motion";
import { bookName } from "../navigation";
import type { Book, Place, Reference, Theme, ThemeLine, ThemeMention, ThemeNames } from "../types";
import { placeOf } from "./CommentaryPane";

/** How many themes a verse names until it is opened. */
const NAMED = 5;
/** How many names a search shows. */
const FOUND = 40;
/** How many lines of a theme are shown until more are asked for, and how many more a press. */
const LINES = 120;
const MORE_LINES = 400;

export interface ThemesPaneProps {
  /** The place to follow: the chapter being read, and the verse being read in it, if any. */
  place: Place;
  /** Goes to a passage: called when one is pressed. */
  onGo: (target: Place) => void;
  /** The books of the translation being read, to name passages with. */
  books?: readonly Book[] | undefined;
}

type Loaded<T> =
  { key: string; status: "ready"; found: T } | { key: string; status: "failed"; problem: string };

/** A theme as a verse names it: its name, and what the lines that name the verse are about. */
interface Named {
  topic: string;
  about: string[];
}

/**
 * Themes, from a topical index (Nave's): what the Bible says on each of many things, each
 * leading to its passages. The verse being read is open, with every theme that names it, the
 * narrowest first; any other verse names a few and opens with a press. A theme opens in the
 * pane, in its lines, each passage a link; it stays open as the text goes where it leads. Any
 * theme can be found by name.
 */
export function ThemesPane({ place, onGo, books = [] }: ThemesPaneProps) {
  const { book, chapter, verse } = place;
  const key = `${book} ${chapter}`;
  const [loaded, setLoaded] = useState<Loaded<ThemeMention[]> | null>(null);
  const here = `${key}:${verse ?? ""}`;
  const [chosen, setChosen] = useState<{ here: string; verse: number | undefined } | null>(null);
  const open = chosen?.here === here ? chosen.verse : verse;
  const [index, setIndex] = useState<ThemeNames | null | undefined>(undefined);
  const [shown, setShown] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    chapterThemes(book, chapter).then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key, book, chapter]);

  useEffect(() => {
    let current = true;
    themeNames().then(
      (found) => current && setIndex(found),
      () => current && setIndex(null),
    );
    return () => {
      current = false;
    };
  }, []);

  // What was read last stays in view until the next chapter's themes are in.
  const fresh = loaded?.key === key;
  const mentions = loaded?.status === "ready" ? loaded.found : [];
  const verses = useMemo(() => themesByVerse(mentions, open), [mentions, open]);
  const openAt = fresh && verses.some(([at]) => at === open) ? (open ?? null) : null;

  // Brings the open verse to the top of the pane, or a new chapter's start, as the commentary
  // does: gliding within a chapter, placed at once in a new one. A theme opens at its top.
  const placed = useRef<string | null>(null);
  const listed = shown === null && query.trim() === "";
  useLayoutEffect(() => {
    const box = body.current;
    if (box === null || !fresh) return;
    const view = listed ? key : `theme ${shown ?? query}`;
    const sameView = placed.current === view;
    placed.current = view;
    const target =
      !listed || openAt === null
        ? null
        : box.querySelector<HTMLElement>(`[data-entry="${openAt}"]`);
    if (target === null && sameView) return;
    const top = target === null ? 0 : Math.max(0, target.offsetTop - 12);
    const behavior = sameView ? scrollBehaviour() : "auto";
    if (typeof box.scrollTo === "function") {
      box.scrollTo({ top, behavior });
    } else {
      box.scrollTop = top;
    }
  }, [fresh, openAt, key, listed, shown, query]);

  const placeName = `${bookName(books, book)} ${chapter}`;
  const toggle = (at: number) => setChosen({ here, verse: at === open ? undefined : at });
  const show = (name: string) => {
    setShown(name);
    setQuery("");
  };
  const themeLink = (name: string) => (
    <button
      type="button"
      className="commentary-link"
      title={`Open the theme ${name}`}
      onClick={() => show(name)}
    >
      {name}
    </button>
  );

  return (
    <section className="commentary" aria-label="Themes">
      <div className="commentary-body" ref={body}>
        <p className="commentary-title">
          <span className="commentary-name">Themes</span>
          <span className="commentary-place">{placeName}</span>
        </p>

        {index === null ? (
          <p className="commentary-quiet">No topical index is installed.</p>
        ) : (
          <>
            <div className="theme-find">
              <Search size={14} strokeWidth={2} aria-hidden="true" className="flex-none" />
              <input
                type="search"
                aria-label="Find a theme"
                placeholder="Find a theme"
                spellCheck={false}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && query !== "") {
                    event.stopPropagation();
                    setQuery("");
                  }
                }}
                className="search-field"
              />
            </div>

            {query.trim() !== "" ? (
              <ThemeMatches names={index?.names ?? []} query={query} onShow={show} />
            ) : shown !== null ? (
              <ThemeView
                key={shown}
                name={shown}
                back={`Themes of ${placeName}`}
                onBack={() => setShown(null)}
                onShow={show}
                onGo={onGo}
                books={books}
              />
            ) : loaded === null ? (
              <p className="commentary-quiet quiet-loading">Loading…</p>
            ) : loaded.status === "failed" ? (
              <p className="commentary-quiet">{loaded.problem}</p>
            ) : verses.length === 0 && fresh ? (
              <p className="commentary-quiet">No theme names {placeName}.</p>
            ) : (
              <div className={fresh ? undefined : "opacity-60"}>
                {verses.map(([at, named]) => {
                  const current = at === openAt;
                  const more = named.length - NAMED;
                  return (
                    <article
                      key={at}
                      className="commentary-entry"
                      data-entry={at}
                      data-current={current ? "" : undefined}
                      aria-current={current ? "location" : undefined}
                    >
                      <h3 className="commentary-range">
                        <button
                          type="button"
                          className="xref-verse"
                          aria-expanded={current}
                          onClick={() => toggle(at)}
                        >
                          Verse {at}
                        </button>
                      </h3>
                      {current ? (
                        <ul className="theme-list">
                          {named.map(({ topic, about }) => (
                            <li key={topic}>
                              {themeLink(topic)}
                              {about.length === 0 ? null : (
                                <span className="theme-about">{about.join(" · ")}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="xref-names">
                          {named.slice(0, NAMED).map(({ topic }, index, some) => (
                            <Fragment key={topic}>
                              {/* A name keeps its dot, so no line starts with one. */}
                              <span className="xref-name">
                                {themeLink(topic)}
                                {index < some.length - 1 ? (
                                  <span aria-hidden="true">{" ·"}</span>
                                ) : null}
                              </span>{" "}
                            </Fragment>
                          ))}
                          {more > 0 ? (
                            <button type="button" className="xref-more" onClick={() => toggle(at)}>
                              {more} more
                            </button>
                          ) : null}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {index == null ? null : (
          <footer className="commentary-credit">
            <p>
              {index.info.source ?? index.info.name}. {index.info.license}.
            </p>
          </footer>
        )}
      </div>
    </section>
  );
}

/** The themes whose names hold what was typed: those that start with it first. */
function ThemeMatches({
  names,
  query,
  onShow,
}: {
  names: readonly string[];
  query: string;
  onShow: (name: string) => void;
}) {
  const found = useMemo(() => findThemes(names, query), [names, query]);
  if (found.length === 0) {
    return <p className="commentary-quiet">No theme is called that.</p>;
  }
  return (
    <ul className="theme-found">
      {found.map((name) => (
        <li key={name}>
          <button type="button" className="theme-found-name" onClick={() => onShow(name)}>
            {name}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The names that hold `query`, ignoring case: those that start with it first, in order. */
export function findThemes(names: readonly string[], query: string): string[] {
  const wanted = query.trim().toLowerCase();
  if (wanted === "") return [];
  const starting: string[] = [];
  const holding: string[] = [];
  for (const name of names) {
    const at = name.toLowerCase().indexOf(wanted);
    if (at === 0) starting.push(name);
    else if (at > 0) holding.push(name);
  }
  return [...starting, ...holding].slice(0, FOUND);
}

interface ThemeViewProps {
  name: string;
  /** What the way back says. */
  back: string;
  onBack: () => void;
  onShow: (name: string) => void;
  onGo: (target: Place) => void;
  books: readonly Book[];
}

/** A theme in full: its lines, the headings among them set apart, every passage a link. */
function ThemeView({ name, back, onBack, onShow, onGo, books }: ThemeViewProps) {
  const [found, setFound] = useState<Loaded<Theme | null> | null>(null);
  const [lines, setLines] = useState(LINES);
  useEffect(() => {
    let current = true;
    loadTheme(name).then(
      (theme) => current && setFound({ key: name, status: "ready", found: theme }),
      (error: unknown) =>
        current && setFound({ key: name, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [name]);

  const all = found?.status === "ready" ? (found.found?.lines ?? []) : [];
  const more = all.length - lines;
  return (
    <div className="theme">
      <button type="button" className="theme-back" onClick={onBack}>
        <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
        {back}
      </button>
      <h3 className="theme-name">{name}</h3>
      {found === null ? (
        <p className="commentary-quiet quiet-loading">Loading…</p>
      ) : found.status === "failed" ? (
        <p className="commentary-quiet">{found.problem}</p>
      ) : found.found === null ? (
        <p className="commentary-quiet">There is no such theme.</p>
      ) : (
        <>
          {all.slice(0, lines).map((line, at) => (
            <Line
              // A theme never changes in place, so a line's position is its key.
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              key={at}
              line={line}
              onShow={onShow}
              onGo={onGo}
              books={books}
            />
          ))}
          {more > 0 ? (
            <button
              type="button"
              className="xref-more theme-more"
              onClick={() => setLines((was) => was + MORE_LINES)}
            >
              {more} more {more === 1 ? "line" : "lines"}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function Line({
  line,
  onShow,
  onGo,
  books,
}: {
  line: ThemeLine;
  onShow: (name: string) => void;
  onGo: (target: Place) => void;
  books: readonly Book[];
}) {
  return (
    <p className={line.heading ? "theme-heading" : "theme-line"}>
      {line.words.length === 0 ? null : (
        <span className="theme-words">
          {line.words.map((run, at) =>
            run.topic === undefined ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: the runs never change in place
              <Fragment key={at}>{run.text}</Fragment>
            ) : (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: the runs never change in place
                key={at}
                type="button"
                className="commentary-link"
                onClick={() => onShow(run.topic ?? "")}
              >
                {run.text}
              </button>
            ),
          )}
        </span>
      )}
      {line.passages.length === 0 ? null : (
        <span className="theme-passages">
          {passageGroups(line.passages).map(({ book, passages }, group) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a book may come twice in a line
            <span key={group} className="theme-book">
              {group > 0 ? "; " : null}
              {bookName(books, book)}{" "}
              {passages.map((to, at) => (
                <Fragment key={`${to.chapter}:${to.verse}`}>
                  {at > 0 ? ", " : null}
                  <button
                    type="button"
                    className="commentary-link"
                    aria-label={`${bookName(books, book)} ${verses(to)}`}
                    title={`Go to ${bookName(books, book)} ${verses(to)}`}
                    onClick={() => onGo(placeOf(to))}
                  >
                    {verses(to)}
                  </button>
                </Fragment>
              ))}
            </span>
          ))}
        </span>
      )}
    </p>
  );
}

/** A passage's verses without its book: `6:12`, `6:14–15` or `5:1–7:29`. */
function verses({ chapter, verse, end_chapter, end_verse }: Reference): string {
  if (end_chapter !== chapter) return `${chapter}:${verse}–${end_chapter}:${end_verse}`;
  return end_verse === verse ? `${chapter}:${verse}` : `${chapter}:${verse}–${end_verse}`;
}

/** Passages in runs of one book, so the book is named once a run, as an index prints them. */
export function passageGroups(
  passages: readonly Reference[],
): { book: string; passages: Reference[] }[] {
  const groups: { book: string; passages: Reference[] }[] = [];
  for (const passage of passages) {
    const last = groups.at(-1);
    if (last?.book === passage.book) last.passages.push(passage);
    else groups.push({ book: passage.book, passages: [passage] });
  }
  return groups;
}

/**
 * The verses of a chapter where a theme begins, and the one being read, each with the themes
 * that name it: those that name it most narrowly first, each theme once.
 */
export function themesByVerse(
  mentions: readonly ThemeMention[],
  reading: number | undefined,
): [number, Named[]][] {
  const starts = new Set(mentions.map((mention) => mention.verse));
  if (reading !== undefined && mentions.some((at) => covers(at, reading))) starts.add(reading);
  return [...starts]
    .sort((a, b) => a - b)
    .map((at) => {
      const named = new Map<string, Named>();
      const covering = mentions
        .filter((mention) => covers(mention, at))
        .sort((a, b) => a.end_verse - a.verse - (b.end_verse - b.verse));
      for (const { topic, about } of covering) {
        const theme = named.get(topic) ?? { topic, about: [] };
        named.set(topic, theme);
        if (about !== "" && !theme.about.includes(about)) theme.about.push(about);
      }
      return [at, [...named.values()]];
    });
}

const covers = (mention: ThemeMention, verse: number) =>
  mention.verse <= verse && verse <= mention.end_verse;

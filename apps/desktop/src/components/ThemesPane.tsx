import { ArrowRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { chapterThemes, errorMessage, theme as loadTheme, themeNames } from "../api";
import { scrollBehaviour } from "../motion";
import { bookName, chapterBook } from "../navigation";
import { formatNumber } from "../numbers";
import { translationId, useReader } from "../store";
import { useStudy } from "../study";
import type {
  Book,
  Place,
  Reference,
  Theme,
  ThemeGroup,
  ThemeLine,
  ThemeMention,
  ThemeNames,
} from "../types";
import { placeOf } from "./CommentaryPane";
import { PassageList } from "./PassageList";
import { Segments } from "./Segments";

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

/** What a reader calls a theme: by the list's name where it has one ("Greed"), else its own. */
type CalledAs = (topic: string) => string;

/**
 * Themes, from a topical index (Nave's): what the whole Bible says on each of many things. The
 * pane opens at the themes most readers look for, with a field to find any other and the way to
 * all of them; the themes of the chapter being read are beside it. A theme opens in the pane at
 * the verses that say most of it, each with its words, and stays open as the text goes where one
 * leads.
 */
export function ThemesPane({ place, onGo, books = [] }: ThemesPaneProps) {
  const [index, setIndex] = useState<ThemeNames | null | undefined>(undefined);
  const [list, setList] = useState<"bible" | "chapter">("bible");
  // The letter of the whole index that is open, if it is.
  const [letter, setLetter] = useState<string | null>(null);
  // The themes opened, one from another; the last is shown.
  const [trail, setTrail] = useState<readonly string[]>([]);
  const [query, setQuery] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const shown = trail.at(-1);

  // A theme asked for from elsewhere (search) opens here, once.
  const asked = useStudy((state) => state.asked);
  useEffect(() => {
    if (asked === null) return;
    setTrail([asked]);
    setQuery("");
    useStudy.setState({ asked: null });
  }, [asked]);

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

  // Each view keeps its place: a theme opens at its top, and the way back leads to where the
  // reader was. The chapter's themes follow the verse being read instead.
  const view =
    query.trim() !== ""
      ? "find"
      : shown !== undefined
        ? `theme ${trail.length} ${shown}`
        : `${list} ${letter ?? ""}`;
  const kept = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    if (body.current !== null) body.current.scrollTop = kept.current.get(view) ?? 0;
  }, [view]);

  const calledAs = useMemo<CalledAs>(() => {
    const names = new Map(
      (index?.groups ?? []).flatMap((group) =>
        group.topics.map(({ name, topic }) => [topic, name] as const),
      ),
    );
    return (topic) => names.get(topic) ?? topic;
  }, [index]);

  const placeName = `${chapterBook(books, place.book)} ${place.chapter}`;
  const show = (topic: string) => {
    kept.current.delete(`theme ${trail.length + 1} ${topic}`);
    setTrail([...trail, topic]);
    setQuery("");
  };
  const before = trail.at(-2);

  return (
    <section className="commentary" aria-label="Themes">
      <div
        className="commentary-body themes"
        ref={body}
        onScroll={(event) => kept.current.set(view, event.currentTarget.scrollTop)}
      >
        {index === undefined ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : index === null ? (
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
              <ThemeMatches index={index} query={query} onShow={show} />
            ) : shown !== undefined ? (
              <ThemeView
                key={view}
                topic={shown}
                calledAs={calledAs}
                back={
                  before !== undefined
                    ? calledAs(before)
                    : list === "chapter"
                      ? `Themes in ${placeName}`
                      : "All themes"
                }
                onBack={() => setTrail(trail.slice(0, -1))}
                onShow={show}
                onReplace={(topic) => setTrail([...trail.slice(0, -1), topic])}
                onGo={onGo}
                here={place}
                books={books}
              />
            ) : (
              <>
                {letter === null ? (
                  <Segments
                    className="theme-lists"
                    options={[
                      { value: "bible", label: "Whole Bible" },
                      { value: "chapter", label: placeName },
                    ]}
                    value={list}
                    onChange={setList}
                  />
                ) : null}
                {list === "chapter" ? (
                  <ChapterThemes
                    place={place}
                    placeName={placeName}
                    calledAs={calledAs}
                    onShow={show}
                  />
                ) : letter === null ? (
                  <Groups
                    index={index}
                    onShow={show}
                    onAll={() => setLetter(index.names[0]?.charAt(0) ?? null)}
                  />
                ) : (
                  <Letters
                    names={index.names}
                    letter={letter}
                    onLetter={setLetter}
                    onBack={() => setLetter(null)}
                    onShow={show}
                  />
                )}
              </>
            )}
            <footer className="commentary-credit">
              <p>
                {index.info.source ?? index.info.name}. {index.info.license}.
              </p>
            </footer>
          </>
        )}
      </div>
    </section>
  );
}

/** The themes most readers look for, under their headings, and the way to all the others. */
function Groups({
  index,
  onShow,
  onAll,
}: {
  index: ThemeNames;
  onShow: (topic: string) => void;
  onAll: () => void;
}) {
  return (
    <>
      {index.groups.map((group) => (
        <section key={group.heading} className="theme-group">
          <h3 className="theme-group-name">{group.heading}</h3>
          <ul className="theme-names">
            {group.topics.map(({ name, topic }) => (
              <li key={name}>
                <button type="button" className="theme-pick" onClick={() => onShow(topic)}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button type="button" className="theme-all" onClick={onAll}>
        All {formatNumber(index.names.length)} themes, A to Z
        <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
      </button>
    </>
  );
}

/** The whole index, a letter at a time. */
function Letters({
  names,
  letter,
  onLetter,
  onBack,
  onShow,
}: {
  names: readonly string[];
  letter: string;
  onLetter: (letter: string) => void;
  onBack: () => void;
  onShow: (topic: string) => void;
}) {
  const letters = useMemo(() => [...new Set(names.map((name) => name.charAt(0)))], [names]);
  return (
    <>
      <button type="button" className="theme-back" onClick={onBack}>
        <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
        Most looked for
      </button>
      <fieldset className="theme-letters">
        <legend className="sr-only">Themes that start with</legend>
        {letters.map((at) => (
          <button key={at} type="button" aria-pressed={at === letter} onClick={() => onLetter(at)}>
            {at}
          </button>
        ))}
      </fieldset>
      <ul className="theme-found">
        {names
          .filter((name) => name.startsWith(letter))
          .map((name) => (
            <li key={name}>
              <button type="button" className="theme-found-name" onClick={() => onShow(name)}>
                {name}
              </button>
            </li>
          ))}
      </ul>
    </>
  );
}

/**
 * The themes the verses of the chapter being read are on. The verse being read is open, with
 * every theme that names it, the narrowest first; any other names a few and opens with a press.
 */
function ChapterThemes({
  place,
  placeName,
  calledAs,
  onShow,
}: {
  place: Place;
  placeName: string;
  calledAs: CalledAs;
  onShow: (topic: string) => void;
}) {
  const { book, chapter, verse } = place;
  const translation = useReader(translationId);
  const key = `${translation} ${book} ${chapter}`;
  const [loaded, setLoaded] = useState<Loaded<ThemeMention[]> | null>(null);
  const here = `${key}:${verse ?? ""}`;
  const [chosen, setChosen] = useState<{ here: string; verse: number | undefined } | null>(null);
  const open = chosen?.here === here ? chosen.verse : verse;
  const entries = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    chapterThemes(book, chapter, translation).then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key, book, chapter, translation]);

  // What was read last stays in view until the next chapter's themes are in.
  const fresh = loaded?.key === key;
  const mentions = loaded?.status === "ready" ? loaded.found : [];
  const verses = useMemo(() => themesByVerse(mentions, open), [mentions, open]);
  const openAt = fresh && verses.some(([at]) => at === open) ? (open ?? null) : null;

  // Brings the open verse to the top of the pane, or a new chapter's start, as the commentary
  // does: gliding within a chapter, placed at once in a new one.
  const placed = useRef<string | null>(null);
  useLayoutEffect(() => {
    const box = entries.current?.closest<HTMLElement>(".commentary-body");
    if (box == null || !fresh) return;
    const sameChapter = placed.current === key;
    // Drawn again on the way back from a theme, the pane is put where the reader was.
    const first = placed.current === null;
    placed.current = key;
    const target =
      openAt === null ? null : box.querySelector<HTMLElement>(`[data-entry="${openAt}"]`);
    if ((target === null && sameChapter) || (first && box.scrollTop > 0)) return;
    const top = target === null ? 0 : Math.max(0, target.offsetTop - 12);
    if (typeof box.scrollTo === "function") {
      box.scrollTo({ top, behavior: sameChapter ? scrollBehaviour() : "auto" });
    } else {
      box.scrollTop = top;
    }
  }, [fresh, openAt, key]);

  if (loaded === null) return <p className="commentary-quiet quiet-loading">Loading…</p>;
  if (loaded.status === "failed") return <p className="commentary-quiet">{loaded.problem}</p>;
  if (verses.length === 0 && fresh) {
    return <p className="commentary-quiet">No theme names {placeName}.</p>;
  }
  const toggle = (at: number) => setChosen({ here, verse: at === open ? undefined : at });
  const link = (topic: string) => (
    <button
      type="button"
      className="commentary-link"
      title={`Open the theme ${calledAs(topic)}`}
      onClick={() => onShow(topic)}
    >
      {calledAs(topic)}
    </button>
  );
  return (
    <div ref={entries} className={fresh ? undefined : "opacity-60"}>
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
                    {link(topic)}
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
                      {link(topic)}
                      {index < some.length - 1 ? <span aria-hidden="true">{"\u00a0·"}</span> : null}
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
  );
}

/**
 * The themes whose names hold what was typed: first those most readers look for, by the names
 * the list gives them, then the rest, those that start with it first.
 */
function ThemeMatches({
  index,
  query,
  onShow,
}: {
  index: ThemeNames;
  query: string;
  onShow: (topic: string) => void;
}) {
  const found = useMemo(() => {
    const picked = pickedThemes(index.groups);
    const first = findThemes([...picked.keys()], query).map((name) => ({
      name,
      topic: picked.get(name) ?? name,
    }));
    const taken = new Set(first.map(({ topic }) => topic));
    const rest = findThemes(index.names, query)
      .filter((name) => !taken.has(name))
      .map((name) => ({ name, topic: name }));
    return [...first, ...rest];
  }, [index, query]);
  if (found.length === 0) {
    return <p className="commentary-quiet">No theme is called that.</p>;
  }
  return (
    <ul className="theme-found">
      {found.map(({ name, topic }) => (
        <li key={topic}>
          <button type="button" className="theme-found-name" onClick={() => onShow(topic)}>
            {name}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The themes put first: the topic each opens, by the name the list gives it. */
export const pickedThemes = (groups: readonly ThemeGroup[]): ReadonlyMap<string, string> =>
  new Map(groups.flatMap(({ topics }) => topics.map(({ name, topic }) => [name, topic] as const)));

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

/** Words a question is put in, around what it asks about: "what does the Bible say about". */
const ASKING = new Set(
  (
    "what whats what's which where how why who when is are was does do did can could should " +
    "will the a an bible scripture scriptures say says said teach teaches tell tells me us i " +
    "find show verses verse passages passage texts there any some about on concerning " +
    "regarding in for of to with"
  ).split(" "),
);

/**
 * The theme a search asks about, if there is one: "forgiveness", "what does the Bible say about
 * anger?" or "verses on the word of God". The words a question is put in are dropped from
 * either end, and what is left is looked for as a theme's name, then in the singular or the
 * plural, then as the start of one ("jesus" is "Jesus, the Christ"), then as the start of a
 * single word ("forgive" is "Forgiveness", "pray" is "Prayer"). A search for exact words, in
 * quotes or with a star, asks about none.
 */
export function themeFor(names: readonly string[], query: string): string | null {
  if (/["*\u201c\u201d]/.test(query)) return null;
  const words = query
    .toLowerCase()
    .replace(/[?!.,;:]/g, " ")
    .split(/\s+/)
    .filter((word) => word !== "");
  while (words.length > 0 && ASKING.has(words[0] ?? "")) words.shift();
  while (words.length > 0 && ASKING.has(words.at(-1) ?? "")) words.pop();
  const phrase = words.join(" ");
  if (phrase.length < 3) return null;
  const lower = names.map((name) => name.toLowerCase());
  const forms = [
    phrase,
    `${phrase}s`,
    `${phrase}es`,
    phrase.replace(/ies$/, "y"),
    phrase.replace(/s$/, ""),
    phrase.replace(/es$/, ""),
  ];
  for (const form of forms) {
    const at = lower.indexOf(form);
    if (at !== -1) return names[at] ?? null;
  }
  const named = lower.findIndex(
    (name) => name.startsWith(`${phrase}, `) || name.startsWith(`${phrase} (`),
  );
  if (named !== -1) return names[named] ?? null;
  if (phrase.length < 4 || phrase.includes(" ")) return null;
  const stems = names.filter((_, at) => {
    const word = lower[at] ?? "";
    return word.startsWith(phrase) && !word.includes(" ");
  });
  return stems.sort((a, b) => a.length - b.length)[0] ?? null;
}

/**
 * The theme a search asks about: the name it is called by, and the topic it opens. By the names
 * readers know first: "greed" is a name of the theme Covetousness. A search that `foundNothing`
 * is tried word by word as well, the last first: "how do I deal with anxiety" is Anxiety.
 */
export function askedTheme(
  index: ThemeNames,
  query: string,
  foundNothing: boolean,
): { called: string; topic: string } | null {
  const picked = pickedThemes(index.groups);
  const words = query.split(/\s+/).filter((word) => word.length > 3);
  for (const asked of [query, ...(foundNothing ? words.reverse() : [])]) {
    const called = themeFor([...picked.keys()], asked) ?? themeFor(index.names, asked);
    if (called !== null) return { called, topic: picked.get(called) ?? called };
  }
  return null;
}

/** {@link askedTheme}, once the names are loaded; null until then, and where there are none. */
export function useAskedTheme(query: string, foundNothing: boolean) {
  const [index, setIndex] = useState<ThemeNames | null>(null);
  useEffect(() => {
    let current = true;
    themeNames().then(
      (found) => current && setIndex(found),
      () => {},
    );
    return () => {
      current = false;
    };
  }, []);
  return useMemo(
    () => (index === null ? null : askedTheme(index, query, foundNothing)),
    [index, query, foundNothing],
  );
}

/** A passage of a theme to quote, with what the theme's line says of it. */
export interface KeyPassage {
  passage: Reference;
  about: string;
}

/** The passages that say most of a theme, to quote, each with what a line says of it. */
export function keyPassages(theme: Theme, count: number): KeyPassage[] {
  return theme.best.slice(0, count).map((passage) => {
    const name = JSON.stringify(passage);
    const line = theme.lines.find(({ passages }) =>
      passages.some((other) => JSON.stringify(other) === name),
    );
    return { passage, about: line?.words.map((run) => run.text).join("") ?? "" };
  });
}

interface ThemeViewProps {
  /** The theme's own name, which it is loaded by. */
  topic: string;
  calledAs: CalledAs;
  /** What the way back says. */
  back: string;
  onBack: () => void;
  onShow: (topic: string) => void;
  /** Shows another theme in this one's place. */
  onReplace: (topic: string) => void;
  onGo: (target: Place) => void;
  /** The place being read, to mark the verse it is at. */
  here: Place;
  books: readonly Book[];
}

/**
 * A theme: the verses that say most of it with their words, or everything the index has on it,
 * by subject; then the themes it leads to.
 */
function ThemeView({
  topic,
  calledAs,
  back,
  onBack,
  onShow,
  onReplace,
  onGo,
  here,
  books,
}: ThemeViewProps) {
  const translation = useReader(translationId);
  const [found, setFound] = useState<Loaded<Theme | null> | null>(null);
  const [by, setBy] = useState<"verses" | "subject">("verses");
  const [lines, setLines] = useState(LINES);
  useEffect(() => {
    let current = true;
    loadTheme(topic, translation).then(
      (theme) => current && setFound({ key: topic, status: "ready", found: theme }),
      (error: unknown) =>
        current && setFound({ key: topic, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [topic, translation]);

  const theme = found?.status === "ready" ? found.found : null;
  const others = useMemo(() => (theme === null ? [] : seeAlso(theme)), [theme]);
  const elsewhere = theme === null ? undefined : onlyWayTo(theme);
  useEffect(() => {
    if (elsewhere !== undefined) onReplace(elsewhere);
  }, [elsewhere, onReplace]);

  const all = theme?.lines ?? [];
  const more = all.length - lines;
  // A theme that is only a list of verses has no subjects to show it by.
  const subjects = all.some((line) => line.words.length > 0 && line.passages.length > 0);
  const passages = theme?.best ?? [];
  return (
    <div className="theme">
      <button type="button" className="theme-back" onClick={onBack}>
        <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
        {back}
      </button>
      <h3 className="theme-name">{calledAs(topic)}</h3>
      {found === null || elsewhere !== undefined ? (
        <p className="commentary-quiet quiet-loading">Loading…</p>
      ) : found.status === "failed" ? (
        <p className="commentary-quiet">{found.problem}</p>
      ) : theme === null ? (
        <p className="commentary-quiet">There is no such theme.</p>
      ) : (
        <>
          {subjects ? (
            <Segments
              className="theme-lists"
              options={[
                { value: "verses", label: "Key verses" },
                { value: "subject", label: "By subject" },
              ]}
              value={by}
              onChange={setBy}
            />
          ) : null}
          {by === "verses" && passages.length > 0 ? (
            <PassageList passages={passages} books={books} onGo={onGo} here={here} />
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
                  className="pane-more"
                  onClick={() => setLines((was) => was + MORE_LINES)}
                >
                  Show more
                  <span className="pane-more-rest">
                    {more} {more === 1 ? "line" : "lines"} left
                  </span>
                </button>
              ) : null}
            </>
          )}
          {others.length === 0 || by === "subject" ? null : (
            <section className="theme-also">
              <h4 className="theme-group-name">See also</h4>
              <ul>
                {others.map((other) => (
                  <li key={other}>
                    <button type="button" className="theme-chip" onClick={() => onShow(other)}>
                      {calledAs(other)}
                      <ChevronRight size={12} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** The other themes a theme's lines lead to, each once. */
const seeAlso = (theme: Theme): string[] => [
  ...new Set(
    theme.lines.flatMap((line) =>
      line.words.flatMap(({ topic }) =>
        topic === undefined || topic === theme.name ? [] : [topic],
      ),
    ),
  ),
];

/** The theme that `theme` is only a way to: "Avarice: see Covetousness". */
export function onlyWayTo(theme: Theme): string | undefined {
  const others = seeAlso(theme);
  return theme.best.length === 0 && others.length === 1 ? others[0] : undefined;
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
                    aria-label={`${chapterBook(books, book)} ${verses(to)}`}
                    title={`Go to ${chapterBook(books, book)} ${verses(to)}`}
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

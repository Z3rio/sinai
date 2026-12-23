import { ChevronLeft } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { errorMessage, wordStudy } from "../api";
import { bookName } from "../navigation";
import { formatNumber } from "../numbers";
import { translationId, useReader } from "../store";
import type { Book, LexiconEntry, Place, WordStudy, WordUse } from "../types";
import { PassageList, TAGGED } from "./PassageList";
import { Lemma } from "./WordsPane";

/** How many are shown of a list that may be long, until the rest are asked for. */
const FEW = 5;

/** How often a word is put a certain way, or used in a certain book. */
interface Count {
  name: string;
  count: number;
}

/**
 * One word of the original, to study: what it means, where it comes from, the words akin to it,
 * how the King James Version puts it, the books that use it, and every verse with it. A way of
 * putting it, or a book, narrows the verses to those.
 */
export function WordPage({
  entry,
  back,
  onBack,
  onOpen,
  onGo,
  here,
  books,
}: {
  entry: LexiconEntry;
  /** Where the way back leads. */
  back: string;
  onBack: () => void;
  /** Opens another word. */
  onOpen: (entry: LexiconEntry) => void;
  onGo: (target: Place) => void;
  here: Place;
  books: readonly Book[];
}) {
  const translation = useReader(translationId);
  const [study, setStudy] = useState<WordStudy | string | null>(null);
  useEffect(() => {
    let current = true;
    wordStudy(entry.strong, TAGGED, translation).then(
      (found) => current && setStudy(found),
      (error: unknown) => current && setStudy(errorMessage(error)),
    );
    return () => {
      current = false;
    };
  }, [entry.strong, translation]);

  const ready = study !== null && typeof study !== "string" ? study : null;
  const related = ready?.related ?? [];
  const greek = entry.strong.startsWith("G");
  return (
    <>
      <button type="button" className="theme-back" aria-label={`Back to ${back}`} onClick={onBack}>
        <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
        {back}
      </button>
      <h2 className="word-title">
        <Lemma entry={entry} className="word-lemma" />
      </h2>
      <p className="word-say">
        <span className="lex-translit">{entry.transliteration}</span>
        {entry.pronunciation === "" ? null : <span>said {entry.pronunciation}</span>}
        <span>
          {greek ? "Greek" : "Hebrew"} {entry.strong.slice(1)}
        </span>
      </p>

      <h3 className="pane-heading">Meaning</h3>
      <p className="word-text">
        <Linked text={entry.definition} words={related} onOpen={onOpen} />
      </p>
      {entry.derivation === "" ? null : (
        <>
          <h3 className="pane-heading">Origin</h3>
          <p className="word-text">
            <Linked text={entry.derivation.replace(/;$/, "")} words={related} onOpen={onOpen} />
          </p>
        </>
      )}
      {typeof study === "string" ? (
        <p className="commentary-quiet">{study}</p>
      ) : ready === null ? null : (
        <>
          <Related words={related} onOpen={onOpen} />
          <Uses uses={ready.uses} strong={entry.strong} onGo={onGo} here={here} books={books} />
          <footer className="commentary-credit">
            <p>
              {ready.info.source ?? ready.info.name}. {ready.info.license}.
            </p>
          </footer>
        </>
      )}
    </>
  );
}

/** A text of the lexicon's, in which the words it names by number are ways to them. */
function Linked({
  text,
  words,
  onOpen,
}: {
  text: string;
  words: readonly LexiconEntry[];
  onOpen: (entry: LexiconEntry) => void;
}) {
  const parts: ReactNode[] = [];
  let from = 0;
  for (const match of text.matchAll(/[HG][1-9]\d*/g)) {
    const word = words.find((one) => one.strong === match[0]);
    if (word === undefined) continue;
    // "G25 agapáō": the number goes, the word stays.
    const named = `${match[0]} ${word.transliteration}`;
    const whole = text.startsWith(named, match.index);
    parts.push(
      text.slice(from, match.index),
      <button
        key={match.index}
        type="button"
        className="commentary-link"
        title={`${word.lemma}, ${word.strong}`}
        onClick={() => onOpen(word)}
      >
        {word.transliteration}
      </button>,
    );
    from = match.index + (whole ? named : match[0]).length;
  }
  return (
    <>
      {parts}
      {text.slice(from)}
    </>
  );
}

/** The words akin to this one, each with the start of what it means. */
function Related({
  words,
  onOpen,
}: {
  words: readonly LexiconEntry[];
  onOpen: (entry: LexiconEntry) => void;
}) {
  const [all, setAll] = useState(false);
  if (words.length === 0) return null;
  return (
    <>
      <h3 className="pane-heading">Related words</h3>
      <ul className="word-related">
        {(all ? words : words.slice(0, FEW)).map((word) => (
          <li key={word.strong}>
            <button type="button" className="word-row" onClick={() => onOpen(word)}>
              <Lemma entry={word} className="related-lemma" />
              <span className="related-means">
                <span className="lex-translit">{word.transliteration}</span> {word.definition}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Rest all={all} few={FEW} of={words.length} what="words" onAll={setAll} />
    </>
  );
}

/** Shows the rest of a list, or only its start again. */
function Rest({
  all,
  few,
  of,
  what,
  onAll,
}: {
  all: boolean;
  few: number;
  of: number;
  what: string;
  onAll: (all: boolean) => void;
}) {
  if (of <= few) return null;
  return (
    <button type="button" className="word-rest" aria-expanded={all} onClick={() => onAll(!all)}>
      {all ? "Show fewer" : `All ${of} ${what}`}
    </button>
  );
}

/** How the word is put, the books it is in, and the verses, which either of them narrows. */
function Uses({
  uses,
  strong,
  onGo,
  here,
  books,
}: {
  uses: readonly WordUse[];
  strong: string;
  onGo: (target: Place) => void;
  here: Place;
  books: readonly Book[];
}) {
  const [said, setSaid] = useState<string | null>(null);
  const [book, setBook] = useState<string | null>(null);
  const [allSaid, setAllSaid] = useState(false);
  const [allBooks, setAllBooks] = useState(false);

  const ways = useMemo(() => renderingsOf(uses), [uses]);
  const inBooks = useMemo(
    () => counted(uses.flatMap((use) => use.words.map(() => use.book))),
    [uses],
  );
  const verses = useMemo(
    () =>
      uses
        .filter((use) => book === null || use.book === book)
        .filter((use) => said === null || use.words.some((word) => word.toLowerCase() === said))
        .map(({ words: _, ...at }) => ({
          ...at,
          end_chapter: at.chapter,
          end_verse: at.verse,
        })),
    [uses, said, book],
  );
  if (uses.length === 0) return null;

  const total = inBooks.reduce((sum, { count }) => sum + count, 0);
  const most = inBooks[0]?.count ?? 1;
  const saidName = ways.find(({ name }) => name.toLowerCase() === said)?.name;
  return (
    <>
      <h3 className="pane-heading">In the King James Version</h3>
      <div className="word-ways">
        {(allSaid ? ways : ways.slice(0, 2 * FEW)).map(({ name, count }) => {
          const key = name.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              className="theme-chip"
              aria-pressed={said === key}
              onClick={() => setSaid(said === key ? null : key)}
            >
              {name} <span className="word-count">{formatNumber(count)}</span>
            </button>
          );
        })}
      </div>
      <Rest all={allSaid} few={2 * FEW} of={ways.length} what="ways" onAll={setAllSaid} />

      <h3 className="pane-heading">
        Used {total === 1 ? "once" : `${formatNumber(total)} times`}
        {inBooks.length > 1 ? `, in ${inBooks.length} books` : null}
      </h3>
      <ul className="word-books">
        {(allBooks ? inBooks : inBooks.slice(0, FEW)).map(({ name, count }) => (
          <li key={name}>
            <button
              type="button"
              className="word-book"
              aria-pressed={book === name}
              title={`${bookName(books, name)}: ${count} of ${total}`}
              onClick={() => setBook(book === name ? null : name)}
            >
              <span className="truncate">{bookName(books, name)}</span>
              <span className="word-bar" aria-hidden="true">
                <span style={{ width: `${Math.max(1.5, (100 * count) / most)}%` }} />
              </span>
              <span className="word-count">{formatNumber(count)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Rest all={allBooks} few={FEW} of={inBooks.length} what="books" onAll={setAllBooks} />

      <div className="word-verses">
        <h3 className="pane-heading" aria-live="polite">
          {verses.length === 1 ? "One verse" : `${formatNumber(verses.length)} verses`}
          {saidName === undefined ? null : ` with “${saidName}”`}
          {book === null ? null : ` in ${bookName(books, book)}`}
        </h3>
        {said === null && book === null ? null : (
          <button
            type="button"
            className="word-rest"
            onClick={() => {
              setSaid(null);
              setBook(null);
            }}
          >
            Show all
          </button>
        )}
      </div>
      <PassageList
        key={`${said ?? ""}/${book ?? ""}`}
        passages={verses}
        books={books}
        onGo={onGo}
        here={here}
        strong={strong}
      />
    </>
  );
}

/** Names counted, the most frequent first, and otherwise as they came. */
function counted(names: readonly string[]): Count[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

/**
 * The ways a word is put, the most frequent first. Capitals make no other way ("Love" is
 * "love"); it is written the way it most often is.
 */
export function renderingsOf(uses: readonly WordUse[]): Count[] {
  const written = counted(uses.flatMap((use) => use.words));
  const ways = new Map<string, Count>();
  for (const { name, count } of written) {
    const way = ways.get(name.toLowerCase());
    if (way === undefined) ways.set(name.toLowerCase(), { name, count });
    else way.count += count;
  }
  return [...ways.values()].sort((a, b) => b.count - a.count);
}

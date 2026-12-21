import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { errorMessage, getChapter, lexiconEntries, strongVerses } from "../api";
import { scrollBehaviour } from "../motion";
import { bookName } from "../navigation";
import type {
  Book,
  Chapter,
  LexiconEntries,
  LexiconEntry,
  Place,
  Reference,
  Verse,
} from "../types";
import { placeOf, referenceName } from "./CommentaryPane";

/** The Bible whose words carry Strong's numbers: the words are always its. */
export const TAGGED = "kjv";

/** How many of a word's verses are named until more are asked for, and how many more a press. */
const NAMED = 24;
const MORE = 200;

export interface WordsPaneProps {
  /** The place to follow: the chapter being read, and the verse being read in it, if any. */
  place: Place;
  /** Goes to a passage: called when a verse is pressed. */
  onGo: (target: Place) => void;
  /** The books of the translation being read, to name passages with. */
  books?: readonly Book[] | undefined;
  /** The translation being read, to say so when its words are not the ones shown. */
  translation?: string | undefined;
}

type Loaded<T> =
  { key: string; status: "ready"; found: T } | { key: string; status: "failed"; problem: string };

/** A word of a verse: the number behind it, and the English that renders it there. */
interface Word {
  strong: string;
  english: string;
}

/**
 * The Hebrew and Greek words behind the chapter being read, from the King James Version, whose
 * words carry Strong's numbers, with Strong's own dictionaries. The verse being read is open: each
 * word with its original, and the start of what it means. A word opens to the whole entry and the
 * other verses that use it. Any other verse opens with a press on it.
 */
export function WordsPane({ place, onGo, books = [], translation }: WordsPaneProps) {
  const { book, chapter, verse } = place;
  const key = `${book} ${chapter}`;
  const [loaded, setLoaded] = useState<Loaded<Chapter> | null>(null);
  const here = `${key}:${verse ?? ""}`;
  const [chosen, setChosen] = useState<{ here: string; verse: number | undefined } | null>(null);
  const open = chosen?.here === here ? chosen.verse : verse;
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    getChapter(book, chapter, TAGGED).then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key, book, chapter]);

  // What was read last stays in view until the next chapter is in.
  const verses = loaded?.status === "ready" ? loaded.found.verses : [];
  const fresh = loaded?.key === key;
  const opened = fresh ? verses.find((at) => at.number === open) : undefined;
  const words = useMemo(() => (opened === undefined ? [] : wordsOf(opened)), [opened]);

  // The open verse's words in the lexicon, and the lexicon itself to credit.
  const wanted = words.map((word) => word.strong).join(" ");
  const [lexicon, setLexicon] = useState<Loaded<LexiconEntries | null> | null>(null);
  useEffect(() => {
    let current = true;
    lexiconEntries(wanted === "" ? [] : wanted.split(" ")).then(
      (found) => current && setLexicon({ key: wanted, status: "ready", found }),
      (error: unknown) =>
        current && setLexicon({ key: wanted, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [wanted]);
  const found = lexicon?.status === "ready" ? lexicon.found : null;
  const entries = useMemo(
    () => new Map((found?.entries ?? []).map((entry) => [entry.strong, entry])),
    [found],
  );

  // The word opened, in the verse it was opened in.
  const [picked, setPicked] = useState<{ at: string; strong: string } | null>(null);
  const openedAt = `${here}:${open ?? ""}`;
  const pickedStrong = picked?.at === openedAt ? picked.strong : null;

  // Brings the open verse to the top of the pane, or a new chapter's start, as the commentary
  // does: gliding within a chapter, placed at once in a new one.
  const placed = useRef<string | null>(null);
  const openAt = opened?.number ?? null;
  useLayoutEffect(() => {
    const box = body.current;
    if (box === null || !fresh) return;
    const sameChapter = placed.current === key;
    placed.current = key;
    const target =
      openAt === null ? null : box.querySelector<HTMLElement>(`[data-entry="${openAt}"]`);
    if (target === null && sameChapter) return;
    const top = target === null ? 0 : Math.max(0, target.offsetTop - 12);
    const behavior = sameChapter ? scrollBehaviour() : "auto";
    if (typeof box.scrollTo === "function") {
      box.scrollTo({ top, behavior });
    } else {
      box.scrollTop = top;
    }
  }, [fresh, openAt, key]);

  const placeName = `${bookName(books, book)} ${chapter}`;
  const toggle = (at: number) => setChosen({ here, verse: at === open ? undefined : at });
  const pick = (strong: string) =>
    setPicked({ at: openedAt, strong: strong === pickedStrong ? "" : strong });

  return (
    <section className="commentary" aria-label="Hebrew and Greek">
      <div className="commentary-body" ref={body}>
        <p className="commentary-title">
          <span className="commentary-name">Hebrew and Greek</span>
          <span className="commentary-place">{placeName}</span>
        </p>
        {translation !== undefined && translation !== TAGGED ? (
          <p className="lex-note">
            The words are the King James Version's, which carry the numbers.
          </p>
        ) : null}

        {loaded === null ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : loaded.status === "failed" ? (
          <p className="commentary-quiet">{loaded.problem}</p>
        ) : lexicon?.status === "ready" && lexicon.found === null ? (
          <p className="commentary-quiet">No lexicon is installed.</p>
        ) : (
          <div className={fresh ? undefined : "opacity-60"}>
            {verses.map((at) => {
              const current = at.number === openAt;
              return (
                <article
                  key={at.number}
                  className="commentary-entry"
                  data-entry={at.number}
                  data-current={current ? "" : undefined}
                  aria-current={current ? "location" : undefined}
                >
                  <h3 className="commentary-range">
                    <button
                      type="button"
                      className="xref-verse"
                      aria-expanded={current}
                      onClick={() => toggle(at.number)}
                    >
                      Verse {at.number}
                    </button>
                  </h3>
                  {current ? (
                    words.length === 0 ? (
                      <p className="lex-line">No word of this verse carries a number.</p>
                    ) : (
                      <ul className="lex-words">
                        {words.map((word) => (
                          <WordRow
                            key={word.strong}
                            word={word}
                            entry={entries.get(word.strong)}
                            open={word.strong === pickedStrong}
                            onToggle={() => pick(word.strong)}
                            onGo={onGo}
                            books={books}
                          />
                        ))}
                      </ul>
                    )
                  ) : (
                    <p className="lex-line">{textOf(at)}</p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {found === null ? null : (
          <footer className="commentary-credit">
            <p>
              {found.info.source ?? found.info.name}. {found.info.license}.
            </p>
          </footer>
        )}
      </div>
    </section>
  );
}

interface WordRowProps {
  word: Word;
  entry: LexiconEntry | undefined;
  open: boolean;
  onToggle: () => void;
  onGo: (target: Place) => void;
  books: readonly Book[];
}

/** A word of the open verse: its English and its original, opening to the whole entry. */
function WordRow({ word, entry, open, onToggle, onGo, books }: WordRowProps) {
  const hebrew = word.strong.startsWith("H");
  return (
    <li className="lex-word" data-open={open ? "" : undefined}>
      <button type="button" className="lex-head" aria-expanded={open} onClick={onToggle}>
        <span className="lex-english">{word.english}</span>
        {entry === undefined ? (
          <span className="lex-number">{word.strong}</span>
        ) : (
          <>
            <span className="lex-lemma" lang={hebrew ? "he" : "grc"} dir={hebrew ? "rtl" : "ltr"}>
              {entry.lemma}
            </span>
            <span className="lex-gloss">
              <span className="lex-translit">{entry.transliteration}</span> {entry.definition}
            </span>
          </>
        )}
      </button>
      {open && entry !== undefined ? <WordEntry entry={entry} onGo={onGo} books={books} /> : null}
    </li>
  );
}

/** The whole of a word's entry, and the verses whose words carry its number. */
function WordEntry({
  entry,
  onGo,
  books,
}: {
  entry: LexiconEntry;
  onGo: (target: Place) => void;
  books: readonly Book[];
}) {
  const [verses, setVerses] = useState<Loaded<Reference[]> | null>(null);
  const [shown, setShown] = useState(NAMED);
  useEffect(() => {
    let current = true;
    strongVerses(entry.strong, TAGGED).then(
      (found) => current && setVerses({ key: entry.strong, status: "ready", found }),
      (error: unknown) =>
        current && setVerses({ key: entry.strong, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [entry.strong]);

  const all = verses?.status === "ready" ? verses.found : [];
  const named = all.slice(0, shown);
  const more = all.length - named.length;
  return (
    <div className="lex-entry">
      <p className="lex-say">
        {entry.strong} · <span className="lex-translit">{entry.transliteration}</span>
        {entry.pronunciation === "" ? null : <> · {entry.pronunciation}</>}
      </p>
      <p className="lex-definition">{entry.definition}</p>
      {entry.derivation === "" ? null : (
        <p className="lex-part">
          <span className="lex-label">Origin</span> {entry.derivation}
        </p>
      )}
      {entry.renderings === "" ? null : (
        <p className="lex-part">
          <span className="lex-label">In the KJV</span> {entry.renderings}
        </p>
      )}
      {verses === null ? null : verses.status === "failed" ? (
        <p className="lex-part">{verses.problem}</p>
      ) : (
        <p className="lex-part xref-names">
          <span className="lex-label">
            In {all.length} {all.length === 1 ? "verse" : "verses"}
          </span>{" "}
          {named.map((to, index) => (
            <Fragment key={`${to.book} ${to.chapter}:${to.verse}`}>
              {/* A name keeps its dot, so no line starts with one. */}
              <span className="xref-name">
                <button
                  type="button"
                  className="commentary-link"
                  title={`Go to ${referenceName(to, books)}`}
                  onClick={() => onGo(placeOf(to))}
                >
                  {referenceName(to, books)}
                </button>
                {index < named.length - 1 ? <span aria-hidden="true">{" ·"}</span> : null}
              </span>{" "}
            </Fragment>
          ))}
          {more > 0 ? (
            <button
              type="button"
              className="xref-more"
              onClick={() => setShown((was) => was + MORE)}
            >
              {more} more
            </button>
          ) : null}
        </p>
      )}
    </div>
  );
}

/**
 * The words of a verse that carry a number, each number once, in the order they come. A number
 * rendered by different words in the verse gives them all.
 */
export function wordsOf(verse: Verse): Word[] {
  const words = new Map<string, string[]>();
  for (const node of verse.nodes) {
    if (!("text" in node) || !("strong" in node) || node.strong === undefined) continue;
    const english = node.text.trim();
    for (const strong of node.strong) {
      const said = words.get(strong);
      if (said === undefined) words.set(strong, [english]);
      else if (!said.includes(english)) said.push(english);
    }
  }
  return [...words].map(([strong, said]) => ({ strong, english: said.join(" … ") }));
}

/** A verse's words as plain text, for a verse not open. */
function textOf(verse: Verse): string {
  return verse.nodes
    .map((node) => ("text" in node && !("heading" in node) ? node.text : " "))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

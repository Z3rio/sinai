import { useEffect, useMemo, useState } from "react";
import { errorMessage, getChapter, lexiconEntries } from "../api";
import { chapterBook } from "../navigation";
import type { Book, Chapter, LexiconEntries, LexiconEntry, Place, Verse } from "../types";
import { TAGGED } from "./PassageList";
import { useStudiedVerse, VerseAway, VerseHead, verseName } from "./VerseHead";
import { WordPage } from "./WordPage";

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

/** A stretch of a verse: its English, and the number of the word behind it, if it has one. */
interface Word {
  english: string;
  strong?: string;
  /** Put in by the translators, with nothing behind it. */
  added?: boolean;
}

/**
 * The Hebrew or Greek behind one verse: each word of the King James Version, whose words carry
 * Strong's numbers, with the original over it. A word opens to a page of its own.
 */
export function WordsPane({ place, onGo, books = [], translation }: WordsPaneProps) {
  const studied = useStudiedVerse(place, onGo);
  const key = `${translation} ${studied.at.book} ${studied.at.chapter}`;
  const [loaded, setLoaded] = useState<Loaded<Chapter> | null>(null);
  useEffect(() => {
    let current = true;
    getChapter(studied.at.book, studied.at.chapter, TAGGED, translation).then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key, studied.at.book, studied.at.chapter, translation]);

  const ready = loaded?.key === key ? loaded : null;
  const verses = ready?.status === "ready" ? ready.found.verses : [];
  // A psalm's title, which some translations count as its first verses, has no words here.
  const first = verses[0]?.number ?? 1;
  const at = studied.at.verse < first ? { ...studied.at, verse: first } : studied.at;
  const verseKey = `${key}:${at.verse}`;
  const verse = verses.find((one) => one.number === at.verse);
  const words = useMemo(() => (verse === undefined ? [] : wordsOf(verse)), [verse]);

  // The verse's words in the lexicon, and the lexicon itself to credit.
  const wanted = [...new Set(words.flatMap((word) => word.strong ?? []))].join(" ");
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

  // The words opened from this verse, one from another; the last is shown.
  const [opened, setOpened] = useState<{ from: string; trail: readonly LexiconEntry[] } | null>(
    null,
  );
  const trail = opened?.from === verseKey ? opened.trail : [];
  const word = trail.at(-1);
  const open = (entry: LexiconEntry) => setOpened({ from: verseKey, trail: [...trail, entry] });

  if (word !== undefined) {
    const before = trail.at(-2);
    return (
      <section className="commentary" aria-label="Hebrew and Greek">
        <div className="commentary-body" key={`${verseKey} ${trail.length} ${word.strong}`}>
          <WordPage
            entry={word}
            back={before?.lemma ?? verseName(at, books)}
            onBack={() => setOpened({ from: verseKey, trail: trail.slice(0, -1) })}
            onOpen={open}
            onGo={studied.go}
            here={place}
            books={books}
          />
        </div>
      </section>
    );
  }

  const hebrew = words.find((one) => one.strong !== undefined)?.strong?.startsWith("H") === true;
  return (
    <section className="commentary" aria-label="Hebrew and Greek">
      <div className="commentary-body" key={verseKey}>
        <VerseAway studied={studied} books={books} />
        <p className="commentary-name">{hebrew ? "Hebrew" : "Greek"} word by word</p>
        <VerseHead
          studied={{ ...studied, at }}
          verses={verses.map((one) => one.number)}
          books={books}
        />

        {ready === null ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : ready.status === "failed" ? (
          <p className="commentary-quiet">{ready.problem}</p>
        ) : lexicon?.status === "ready" && lexicon.found === null ? (
          <p className="commentary-quiet">No lexicon is installed.</p>
        ) : verse === undefined ? (
          <p className="commentary-quiet">
            {chapterBook(books, at.book)} {at.chapter} has no verse {at.verse} here.
          </p>
        ) : (
          <>
            <p className="pane-hint">
              Press a word for its meaning, its origin and everywhere it is used. Each is in its
              dictionary form, and they stand in the order of the English.
              {translation !== undefined && translation !== TAGGED
                ? " The English is the King James Version's, whose words are numbered."
                : null}
            </p>
            <div className="interlinear">
              {words.map((one, index) => {
                const entry = one.strong === undefined ? undefined : entries.get(one.strong);
                return (
                  <Tile
                    // biome-ignore lint/suspicious/noArrayIndexKey: the words never move
                    key={index}
                    word={one}
                    entry={entry}
                    onOpen={() => entry !== undefined && open(entry)}
                  />
                );
              })}
            </div>
          </>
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

/** One word of the verse: the original and how it is said over the English. */
function Tile({
  word,
  entry,
  onOpen,
}: {
  word: Word;
  entry: LexiconEntry | undefined;
  onOpen: () => void;
}) {
  if (entry === undefined) {
    return (
      <span className="tile" data-plain="">
        <span className="tile-english" data-added={word.added ? "" : undefined}>
          {word.english}
        </span>
      </span>
    );
  }
  return (
    <button type="button" className="tile" onClick={onOpen}>
      <Lemma entry={entry} className="tile-lemma" />
      <span className="lex-translit">{entry.transliteration}</span>
      <span className="tile-english">{word.english}</span>
    </button>
  );
}

/** A word in its own script. */
export function Lemma({ entry, className }: { entry: LexiconEntry; className: string }) {
  const hebrew = entry.strong.startsWith("H");
  return (
    <span className={className} lang={hebrew ? "he" : "grc"} dir={hebrew ? "rtl" : "ltr"}>
      {entry.lemma}
    </span>
  );
}

/** A verse in stretches of English, as the original's words divide it, with its punctuation. */
export function wordsOf(verse: Verse): Word[] {
  const words: Word[] = [];
  for (const node of verse.nodes) {
    if (!("text" in node) || "heading" in node) continue;
    let text = node.text;
    const strong = node.strong?.[0];
    const last = words.at(-1);
    if (strong === undefined && last !== undefined) {
      // Punctuation belongs to the word it follows.
      const [mark = ""] = /^[^\p{L}\p{N}\s([“‘]+/u.exec(text) ?? [];
      last.english += mark;
      text = text.slice(mark.length);
    }
    const english = text.replace(/\s+/g, " ").trim();
    if (english === "") continue;
    words.push({
      english,
      ...(strong === undefined ? {} : { strong }),
      ...(node.marks?.includes("added") ? { added: true } : {}),
    });
  }
  return words;
}

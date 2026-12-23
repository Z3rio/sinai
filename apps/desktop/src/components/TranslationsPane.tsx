import { useEffect, useState } from "react";
import { errorMessage, getChapter, verseInTranslations } from "../api";
import { chapterBook } from "../navigation";
import type { Book, ModuleInfo, Place, VerseThere } from "../types";
import { useStudiedVerse, VerseAway, VerseHead, verseName } from "./VerseHead";

export interface TranslationsPaneProps {
  /** The place to follow: the chapter being read, and the verse being read in it, if any. */
  place: Place;
  /** Goes to a passage. */
  onGo: (target: Place) => void;
  /** The books of the translation being read, to name the verse with. */
  books?: readonly Book[] | undefined;
  /** The translation being read, whose numbers `place` is in; it comes first. */
  translation: string;
  /** Every translation there is, to name them with. */
  modules: readonly ModuleInfo[];
}

type Loaded<T> =
  { key: string; status: "ready"; found: T } | { key: string; status: "failed"; problem: string };

/** What `load` answers for `key`, while that is still what is asked for. */
function useLoaded<T>(key: string, load: () => Promise<T>): Loaded<T> | null {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for what `load` asks
  useEffect(() => {
    let current = true;
    load().then(
      (found) => current && setLoaded({ key, status: "ready", found }),
      (error: unknown) =>
        current && setLoaded({ key, status: "failed", problem: errorMessage(error) }),
    );
    return () => {
      current = false;
    };
  }, [key]);
  return loaded?.key === key ? loaded : null;
}

/** One verse in every translation, the one being read first, each under its own number. */
export function TranslationsPane({
  place,
  onGo,
  books = [],
  translation,
  modules,
}: TranslationsPaneProps) {
  const studied = useStudiedVerse(place, onGo);
  const { at } = studied;
  const chapterKey = `${translation} ${at.book} ${at.chapter}`;
  const chapter = useLoaded(chapterKey, () => getChapter(at.book, at.chapter, translation));
  const verses = chapter?.status === "ready" ? chapter.found.verses.map((one) => one.number) : [];

  // Asked again when a Bible is added or removed.
  const key = `${chapterKey}:${at.verse} ${modules.map((module) => module.id).join(" ")}`;
  const ready = useLoaded(key, () =>
    verseInTranslations(at.book, at.chapter, at.verse, translation),
  );
  const found = ready?.status === "ready" ? ready.found : [];
  const inOrder = [...found].sort(
    (one, other) => Number(other.module === translation) - Number(one.module === translation),
  );

  return (
    <section className="commentary" aria-label="Translations">
      {/* Each verse opens at its top. */}
      <div className="commentary-body" key={key}>
        <VerseAway studied={studied} books={books} />
        <p className="commentary-name">In every translation</p>
        <VerseHead studied={studied} verses={verses} books={books} />

        {ready === null ? (
          <p className="commentary-quiet quiet-loading">Loading…</p>
        ) : ready.status === "failed" ? (
          <p className="commentary-quiet">{ready.problem}</p>
        ) : inOrder.length === 0 ? (
          <p className="commentary-quiet">
            No translation has {chapterBook(books, at.book)} {at.chapter}.
          </p>
        ) : (
          inOrder.map((there) => {
            const module = modules.find((one) => one.id === there.module);
            const moved = there.chapter !== at.chapter || there.verse !== at.verse;
            return (
              <article key={there.module}>
                <h3 className="pane-heading">
                  {module?.name ?? there.module}
                  {moved ? (
                    <span className="translation-number">
                      {" "}
                      {there.chapter}:{there.verse}
                    </span>
                  ) : null}
                </h3>
                <Words there={there} language={module?.language} />
              </article>
            );
          })
        )}
        <span className="sr-only" aria-live="polite">
          {ready === null ? "" : verseName(at, books)}
        </span>
      </div>
    </section>
  );
}

/** The verse as one translation has it, or why there is nothing, or some doubt, to show. */
function Words({ there, language }: { there: VerseThere; language: string | undefined }) {
  if (there.text === null) {
    return <p className="commentary-quiet">Left out here, or part of the verse next to it.</p>;
  }
  return (
    <>
      <p className="verse-text" lang={language}>
        {there.text}
      </p>
      {there.sure ? null : (
        <p className="pane-hint translation-doubt">
          It counts the verses of this chapter differently, so this may be the one before or after.
        </p>
      )}
    </>
  );
}

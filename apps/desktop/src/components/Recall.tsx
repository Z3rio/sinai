import { useEffect, useRef, useState } from "react";
import { getChapter } from "../api";
import { bookName } from "../navigation";
import { initials, nextQuestion, type Question, type VersePlace } from "../quiz";
import type { Book, Favourite, ModuleInfo, ReadChapter } from "../types";
import { usePaneGoTo } from "./HomePage";

const placeName = (books: readonly Book[], place: VersePlace) =>
  `${bookName(books, place.book)} ${place.chapter}:${place.verse}${
    place.to === place.verse ? "" : `–${place.to}`
  }`;

/**
 * Recall, at home: one short question at a time on what the reader has read. Which book a verse
 * is from, or a favourite to say by heart from the first letters of its words. Nothing is
 * scored or kept; "Another" asks the next.
 */
export function RecallPanel({
  info,
  books,
  read,
  favourites,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  read: readonly ReadChapter[];
  favourites: readonly Favourite[];
}) {
  const goTo = usePaneGoTo();
  const [question, setQuestion] = useState<Question | null | undefined>(undefined);
  const [answer, setAnswer] = useState<string | null>(null);
  // What was read is taken as it stands when a question is asked, not followed as it changes.
  const material = useRef({ books, read, favourites });
  material.current = { books, read, favourites };
  const asking = useRef(0);

  const ask = () => {
    const asked = ++asking.current;
    const { books: shelf, read: done, favourites: starred } = material.current;
    nextQuestion(shelf, done, starred, getChapter).then(
      (next) => {
        if (asked !== asking.current) return;
        setAnswer(null);
        setQuestion(next);
      },
      () => asked === asking.current && setQuestion(null),
    );
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new question for a new translation
  useEffect(ask, [info.id]);

  if (question === null) return null;
  const place = question === undefined ? null : placeName(books, question.place);
  const go = () =>
    question !== undefined &&
    void goTo({
      book: question.place.book,
      chapter: question.place.chapter,
      verse: question.place.verse,
      to: question.place.to,
    });

  return (
    <section aria-labelledby="home-recall" className="home-panel home-recall">
      <h2 id="home-recall" className="home-heading">
        Recall
      </h2>
      {question === undefined ? (
        <p className="home-recall-ask">&nbsp;</p>
      ) : question.kind === "book" ? (
        <>
          <p className="home-recall-ask">Which book is this from?</p>
          <blockquote className="home-recall-verse" lang={info.language}>
            {question.text}
          </blockquote>
          {/* biome-ignore lint/a11y/useSemanticElements: a group of answers, not a form */}
          <div className="home-recall-choices" role="group" aria-label="Books">
            {question.choices.map((code) => {
              const right = code === question.place.book;
              const state =
                answer === null ? undefined : right ? "right" : answer === code ? "wrong" : "out";
              return (
                <button
                  key={code}
                  type="button"
                  className="home-recall-choice"
                  data-answer={state}
                  disabled={answer !== null}
                  onClick={() => setAnswer(code)}
                >
                  {bookName(books, code)}
                </button>
              );
            })}
          </div>
          <p className="home-recall-said" aria-live="polite">
            {answer === null ? null : (
              <>
                {answer === question.place.book ? "Yes: " : "It is "}
                <button type="button" className="home-recall-place" onClick={go}>
                  {place}
                </button>
                {answer === question.place.book ? "." : ", read in its place."}
              </>
            )}
          </p>
        </>
      ) : (
        <>
          <p className="home-recall-ask">
            Say it by heart:{" "}
            <button type="button" className="home-recall-place" onClick={go}>
              {place}
            </button>
          </p>
          <blockquote
            className="home-recall-verse"
            data-initials={answer === null ? "" : undefined}
            lang={info.language}
          >
            {answer === null ? initials(question.text) : question.text}
          </blockquote>
          <p className="home-recall-said" aria-live="polite">
            {answer === null ? (
              <>
                Each letter starts a word.{" "}
                <button
                  type="button"
                  className="home-recall-place"
                  onClick={() => setAnswer("shown")}
                >
                  Show the words
                </button>
              </>
            ) : null}
          </p>
        </>
      )}
      <button type="button" className="home-more" onClick={ask}>
        Another
      </button>
    </section>
  );
}

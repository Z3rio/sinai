import { useEffect, useRef, useState } from "react";
import { getChapter } from "../api";
import { isLearning } from "../byHeart";
import { bookName, chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { localDate } from "../progress";
import { initials, loadSpeakers, nextQuestion, type Question, type VersePlace } from "../quiz";
import type { Book, ByHeart, Favourite, ModuleInfo, ReadChapter } from "../types";
import { usePaneGoTo } from "./HomePage";

/** The answer to a question of choices: the verse's book, or who said it. */
const rightAnswer = (question: Extract<Question, { choices: string[] }>) =>
  question.kind === "book" ? question.place.book : question.speaker;

const placeName = (books: readonly Book[], place: VersePlace) =>
  `${chapterBook(books, place.book)} ${place.chapter}:${place.verse}${
    place.to === place.verse ? "" : `–${place.to}`
  }`;

/**
 * Recall, at home: one short question at a time on what the reader has read. Which book a verse
 * is from, who said it (in an English translation: the speakers' names are English), or a
 * favourite to say by heart from the first letters of its words. Nothing is scored or kept;
 * "Another" asks the next.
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
  const deck = useNotes((state) => state.progress.byHeart);
  const [question, setQuestion] = useState<Question | null | undefined>(undefined);
  const [answer, setAnswer] = useState<string | null>(null);
  // What was read is taken as it stands when a question is asked, not followed as it changes.
  const material = useRef({ books, read, favourites, english: info.language.startsWith("en") });
  material.current = { books, read, favourites, english: info.language.startsWith("en") };
  const asking = useRef(0);

  const ask = () => {
    const asked = ++asking.current;
    const { books: shelf, read: done, favourites: starred, english } = material.current;
    (english ? loadSpeakers() : Promise.resolve(null))
      .then((speakers) => nextQuestion(shelf, done, starred, getChapter, Math.random, speakers))
      .then(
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
      ) : question.kind !== "heart" ? (
        <>
          <p className="home-recall-ask">
            {question.kind === "book" ? "Which book is this from?" : "Who said this?"}
          </p>
          <blockquote className="home-recall-verse" lang={info.language}>
            {question.text}
          </blockquote>
          {/* biome-ignore lint/a11y/useSemanticElements: a group of answers, not a form */}
          <div
            className="home-recall-choices"
            role="group"
            aria-label={question.kind === "book" ? "Books" : "Speakers"}
          >
            {question.choices.map((choice) => {
              const right = choice === rightAnswer(question);
              const state =
                answer === null ? undefined : right ? "right" : answer === choice ? "wrong" : "out";
              return (
                <button
                  key={choice}
                  type="button"
                  className="home-recall-choice"
                  data-answer={state}
                  disabled={answer !== null}
                  onClick={() => setAnswer(choice)}
                >
                  {question.kind === "book" ? bookName(books, choice) : choice}
                </button>
              );
            })}
          </div>
          <p className="home-recall-said" aria-live="polite">
            {answer === null ? null : question.kind === "book" ? (
              <>
                {answer === question.place.book ? "Yes: " : "It is "}
                <button type="button" className="home-recall-place" onClick={go}>
                  {place}
                </button>
                {answer === question.place.book ? "." : ", read in its place."}
              </>
            ) : (
              <>
                {answer === question.speaker ? "Yes: " : "It was "}
                {question.speaker}, in{" "}
                <button type="button" className="home-recall-place" onClick={go}>
                  {place}
                </button>
                .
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
            ) : (
              <LearnIt deck={deck} place={question.place} />
            )}
          </p>
        </>
      )}
      <button type="button" className="home-more" onClick={ask}>
        Another
      </button>
    </section>
  );
}

/** Takes up a verse said by heart in Recall, to come back at widening gaps (`ByHeart.tsx`). */
function LearnIt({ deck, place }: { deck: readonly ByHeart[]; place: VersePlace }) {
  const passage = {
    book: place.book,
    chapter: place.chapter,
    verse: place.verse,
    end_chapter: place.chapter,
    end_verse: place.to,
  };
  if (isLearning(deck, passage)) return <>You are learning it by heart, on Explore.</>;
  return (
    <button
      type="button"
      className="home-recall-place"
      onClick={() => void useNotes.getState().addByHeart(passage, localDate(Date.now()))}
    >
      Learn it by heart
    </button>
  );
}

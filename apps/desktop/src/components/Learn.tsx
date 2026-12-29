import { ArrowRight, Check } from "lucide-react";
import { useMemo, useRef } from "react";
import { minutesOf, QUESTIONS, type Question, useLearn } from "../learn";
import { changePage } from "../motion";
import { useNotes } from "../notes";
import type { Book, ModuleInfo } from "../types";
import { PlaceHead } from "./HomePage";
import { QuestionPage } from "./QuestionPage";

/**
 * Learn: the questions people ask about Christianity (`src/learn`), numbered in the order they are
 * best read in, the ones read ticked. A press opens a question's page in the place of the list.
 */
export function Learn({ info, books }: { info: ModuleInfo; books: readonly Book[] }) {
  const question = useLearn((state) => state.question);
  const learned = useNotes((state) => state.progress.learned);
  const read = useMemo(() => new Set(learned.map((entry) => entry.question)), [learned]);
  const page = useRef<HTMLDivElement>(null);
  const show = (next: Question | null) =>
    void changePage(() => {
      useLearn.setState({ question: next, verse: null });
      const scroller = page.current?.closest(".scroller");
      if (scroller != null) scroller.scrollTop = 0;
    });
  const done = QUESTIONS.filter(({ id }) => read.has(id)).length;
  return (
    <div ref={page}>
      {question === null ? (
        <>
          <PlaceHead title="Learn" />
          <p className="learn-about">
            What Christians believe and why, where they disagree, and what to do with it.
          </p>
          <section className="home-panel learn-path" aria-labelledby="learn-begin">
            <h2 id="learn-begin" className="home-heading">
              Begin here
              <span className="home-count">
                {done === 0
                  ? `${QUESTIONS.length} questions`
                  : `${done} of ${QUESTIONS.length} read`}
              </span>
            </h2>
            <ol className="learn-list">
              {QUESTIONS.map((one, index) => (
                <li key={one.id}>
                  <button type="button" className="learn-row" onClick={() => show(one)}>
                    <span className="learn-number" data-read={read.has(one.id) ? "" : undefined}>
                      {read.has(one.id) ? (
                        <>
                          <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                          <span className="sr-only">Read</span>
                        </>
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="learn-asks">{one.asks}</span>
                    <span className="learn-line">
                      {one.line}&nbsp;·&nbsp;{minutesOf(one)}&nbsp;min
                    </span>
                    <ArrowRight
                      className="learn-arrow"
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </>
      ) : (
        <QuestionPage
          key={question.id}
          question={question}
          info={info}
          books={books}
          onOpen={show}
        />
      )}
    </div>
  );
}

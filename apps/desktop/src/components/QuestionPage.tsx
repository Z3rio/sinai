import { ArrowRight, ChevronLeft } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useMemo, useRef } from "react";
import { excerptKey, useExcerpts } from "../excerpts";
import { chapterBook } from "../navigation";
import {
  leftAt,
  minutesOf,
  type Piece,
  type Question,
  questionAfter,
  referenceOf,
  versesOf,
} from "../questions";
import { sectionOf } from "../sections";
import type { Book, ModuleInfo } from "../types";
import { placeOf, referenceName } from "./CommentaryPane";
import { sectionColour, usePaneGoTo } from "./HomePage";
import { excerptOf } from "./PassageList";

/**
 * A question and what Christians have made of it (`src/questions.ts`), in the place of Explore's
 * cards. The verses are quoted in the translation being read, and a press on one goes to it: the
 * page is found again as it was left.
 */
export function QuestionPage({
  question,
  info,
  books,
  onOpen,
}: {
  question: Question;
  info: ModuleInfo;
  books: readonly Book[];
  /** Opens another question, or with null the cards. */
  onOpen: (question: Question | null) => void;
}) {
  const goTo = usePaneGoTo();
  const page = useRef<HTMLElement>(null);
  const texts = useExcerpts(
    useMemo(() => versesOf(question).map((verse) => excerptOf(referenceOf(verse))), [question]),
    info.id,
  );
  const quoted = texts.size > 0;

  // Back from the text: at the verse that was pressed, once the words around it have their room.
  useEffect(() => {
    if (!quoted || leftAt.verse === null) return;
    const verse = page.current?.querySelector<HTMLElement>(`[data-verse="${leftAt.verse}"]`);
    leftAt.verse = null;
    verse?.scrollIntoView({ block: "center" });
    verse?.focus({ preventScroll: true });
  }, [quoted]);

  const go = (verse: string) => {
    leftAt.verse = verse;
    void goTo(placeOf(referenceOf(verse)));
  };

  // A Bible the reader added may be a part of one: what it lacks is left out.
  const has = (verse: string) => {
    const { book, chapter } = referenceOf(verse);
    return books.some(({ code, chapters }) => code === book && chapters.includes(chapter));
  };

  const verseOf = (verse: string): ReactNode => {
    if (!has(verse)) return null;
    const to = referenceOf(verse);
    return (
      <button
        type="button"
        className="passage question-verse tint"
        style={sectionColour(sectionOf({ code: to.book }))}
        data-verse={verse}
        onClick={() => go(verse)}
      >
        <span className="passage-name">{referenceName(to, books)}</span>{" "}
        <span className="passage-words" lang={info.language}>
          {texts.get(excerptKey(excerptOf(to)))}
        </span>
      </button>
    );
  };

  const pieceOf = (piece: Piece): ReactNode => {
    if ("heading" in piece) return <h2 className="question-heading">{piece.heading}</h2>;
    if ("text" in piece) return <p>{italics(piece.text)}</p>;
    if ("verse" in piece) return verseOf(piece.verse);
    if ("terms" in piece) {
      return (
        <dl className="question-terms">
          {piece.terms.map(([term, about]) => (
            <div key={term} className="question-term">
              <dt>{term}</dt>
              <dd>{italics(about)}</dd>
            </div>
          ))}
        </dl>
      );
    }
    return (
      <ol className="question-views">
        {piece.views.map((view) => (
          <li key={view.name}>
            <h3>{view.name}</h3>
            <p className="question-held">Held by {view.held}.</p>
            <p>{italics(view.because)}</p>
            {verseOf(view.verse)}
            <p>
              <strong>What others answer.</strong> {italics(view.against)}
            </p>
          </li>
        ))}
      </ol>
    );
  };

  const next = questionAfter(question);
  const read = referenceOf(question.read.verse);
  return (
    <article ref={page} className="question" aria-labelledby="question-title">
      <header className="place-head">
        <button
          type="button"
          className="home-date caps sitting-back"
          aria-label="Back to Explore"
          onClick={() => onOpen(null)}
        >
          <ChevronLeft size={13} strokeWidth={2.25} aria-hidden="true" />
          Explore
        </button>
        <h1 id="question-title" className="place-title">
          {question.asks}
        </h1>
      </header>
      <div className="question-words" lang="en">
        <p className="question-short">{italics(question.short)}</p>
        <p className="question-held">About {minutesOf(question)} minutes to read</p>
        {question.pieces.map((piece, index) => (
          // A question's page never changes in place, so a piece's position is its identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <Fragment key={index}>{pieceOf(piece)}</Fragment>
        ))}
        <section className="question-take" aria-labelledby="question-take">
          <h2 id="question-take" className="question-heading">
            Take this with you
          </h2>
          <ul>
            {question.take.map((line) => (
              <li key={line}>{italics(line)}</li>
            ))}
          </ul>
          <h3>Try it this week</h3>
          <p>{italics(question.attempt)}</p>
        </section>
        <div className="today-ways">
          {has(question.read.verse) ? (
            <button type="button" className="today-way" onClick={() => go(question.read.verse)}>
              Read {chapterBook(books, read.book)} {read.chapter}, {question.read.about}
              <Arrow />
            </button>
          ) : null}
          {next === null ? null : (
            <button type="button" className="today-way" onClick={() => onOpen(next)}>
              {next.asks}
              <Arrow />
            </button>
          )}
        </div>
        <section className="question-sources" aria-labelledby="question-sources">
          <h2 id="question-sources">Where these ideas come from</h2>
          <ul>
            {question.sources.map((source) => (
              <li key={source}>{italics(source)}</li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}

const Arrow = () => (
  <ArrowRight className="today-way-arrow" size={15} strokeWidth={1.75} aria-hidden="true" />
);

/** A run of words with what stands between asterisks in italics. */
const italics = (text: string): ReactNode =>
  text.split("*").map((run, index) =>
    // The runs never move.
    // biome-ignore lint/suspicious/noArrayIndexKey: see above
    index % 2 === 1 ? <em key={index}>{run}</em> : run,
  );

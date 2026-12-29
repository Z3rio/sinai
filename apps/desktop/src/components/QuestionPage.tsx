import { ArrowRight, Check, ChevronLeft, ExternalLink } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useMemo, useRef } from "react";
import { excerptKey, useExcerpts } from "../excerpts";
import {
  minutesOf,
  type Piece,
  type Question,
  questionAfter,
  questionBy,
  referenceOf,
  useLearn,
  versesOf,
} from "../learn";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { sectionOf } from "../sections";
import type { Book, ModuleInfo } from "../types";
import { placeOf, referenceName } from "./CommentaryPane";
import { sectionColour, usePaneGoTo } from "./HomePage";
import { excerptOf } from "./PassageList";

/**
 * A question and what Christians have made of it (`src/learn`), in the place of Learn's list. The
 * verses are quoted in the translation being read, and a press on one goes to it: the page is found
 * again as it was left.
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
  /** Opens another question, or with null the list. */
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
    const { verse: left } = useLearn.getState();
    if (!quoted || left === null) return;
    const verse = page.current?.querySelector<HTMLElement>(`[data-verse="${left}"]`);
    useLearn.setState({ verse: null });
    verse?.scrollIntoView({ block: "center" });
    verse?.focus({ preventScroll: true });
  }, [quoted]);

  const go = (verse: string) => {
    useLearn.setState({ verse });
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

  const words = (text: string) => wordsOf(text, onOpen);
  const pieceOf = (piece: Piece): ReactNode => {
    if ("heading" in piece) return <h2 className="question-heading">{piece.heading}</h2>;
    if ("text" in piece) return <p>{words(piece.text)}</p>;
    if ("verse" in piece) return verseOf(piece.verse);
    if ("terms" in piece) {
      return (
        <dl className="question-terms">
          {piece.terms.map(([term, about]) => (
            <div key={term} className="question-term">
              <dt>{term}</dt>
              <dd>{words(about)}</dd>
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
            <p>{words(view.because)}</p>
            {verseOf(view.verse)}
            <p>
              <strong>What others answer.</strong> {words(view.against)}
            </p>
          </li>
        ))}
      </ol>
    );
  };

  const learned = useNotes((state) => state.progress.learned);
  const read = useMemo(() => new Set(learned.map((entry) => entry.question)), [learned]);
  const done = read.has(question.id);
  const next = questionAfter(question, read);
  const readOn = referenceOf(question.read.verse);
  return (
    <article ref={page} className="question" aria-labelledby="question-title">
      <header className="place-head">
        <button
          type="button"
          className="home-date caps sitting-back"
          aria-label="Back to Learn"
          onClick={() => onOpen(null)}
        >
          <ChevronLeft size={13} strokeWidth={2.25} aria-hidden="true" />
          Learn
        </button>
        <h1 id="question-title" className="place-title">
          {question.asks}
        </h1>
      </header>
      <div className="question-words" lang="en">
        <p className="question-short">{words(question.short)}</p>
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
              <li key={line}>{words(line)}</li>
            ))}
          </ul>
          <h3>Try it this week</h3>
          <p>{words(question.attempt)}</p>
          <button
            type="button"
            className="mark-read"
            aria-pressed={done}
            onClick={() => void useNotes.getState().setLearned(question.id, !done)}
          >
            <span className="mark-read-box" aria-hidden="true">
              <Check size={13} strokeWidth={2.5} />
            </span>
            {done ? "Read" : "Mark as read"}
          </button>
        </section>
        <div className="today-ways">
          {has(question.read.verse) ? (
            <button type="button" className="today-way" onClick={() => go(question.read.verse)}>
              Read {chapterBook(books, readOn.book)} {readOn.chapter}, {question.read.about}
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
        {question.watch === undefined ? null : (
          <section className="question-watch" aria-labelledby="question-watch">
            <h3 id="question-watch">Hear it argued</h3>
            <p>
              Cliffe and Stuart Knechtle take questions from students on American campuses. This is
              one side of it: they argue for the Christian faith.
            </p>
            <a
              className="today-way"
              href={`https://www.youtube.com/watch?v=${question.watch.id}`}
              target="_blank"
              rel="noreferrer"
            >
              {question.watch.title}
              <span className="question-minutes">{question.watch.minutes} min on YouTube</span>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          </section>
        )}
        <section className="question-sources" aria-labelledby="question-sources">
          <h2 id="question-sources">Where these ideas come from</h2>
          <ul>
            {question.sources.map((source) => (
              <li key={source}>{words(source)}</li>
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

/** Words with `*…*` in italics, and `[…](id)` as the way to another question. */
const wordsOf = (text: string, onOpen: (question: Question) => void): ReactNode =>
  text.split(/(\*[^*]+\*|\[[^\]]+\]\([a-z-]+\))/).map((run, index) => {
    const [, asks, id = ""] = /^\[(.+)\]\((.+)\)$/.exec(run) ?? [];
    const question = questionBy(id);
    return asks !== undefined && question !== undefined ? (
      // The runs never move.
      // biome-ignore lint/suspicious/noArrayIndexKey: see above
      <button key={index} type="button" className="question-link" onClick={() => onOpen(question)}>
        {asks}
      </button>
    ) : run.startsWith("*") ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: see above
      <em key={index}>{run.slice(1, -1)}</em>
    ) : (
      run
    );
  });

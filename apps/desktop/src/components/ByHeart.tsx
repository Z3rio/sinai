import { BookHeart, Plus, X } from "lucide-react";
import { useState } from "react";
import {
  dueInWords,
  dueToday,
  gapped,
  type Help,
  helpFor,
  isLearning,
  LONGEST,
  learning,
  moreHelp,
  passageKey,
} from "../byHeart";
import { excerptKey, useExcerpts } from "../excerpts";
import { useNotes } from "../notes";
import { favouritePassages } from "../progress";
import { initials } from "../quiz";
import { sectionOf } from "../sections";
import type { Book, ByHeart, Favourite, HowItWent, ModuleInfo, Passage } from "../types";
import { favouriteName, sectionColour } from "./HomePage";
import { passageName } from "./NotesPanel";

/** How a passage is fetched for its words. */
const excerptOf = (passage: Passage) => ({
  book: passage.book,
  chapter: passage.chapter,
  from: passage.verse,
  to: passage.end_verse,
});

const RATINGS: { how: HowItWent; label: string }[] = [
  { how: "knew", label: "Knew it" },
  { how: "nearly", label: "Nearly" },
  { how: "not_yet", label: "Not yet" },
];

/** How many favourites are offered to take up at once. */
const OFFERED = 5;

/**
 * By heart, on Explore: verses the reader learns by heart, a few gone over each day, further
 * apart as they are known (`src/byHeart.ts`; the gaps are the core's). The reference comes
 * first, with help in steps, less as a verse is known better: its words, their first letters,
 * every other word, nothing. The reader says how it went; nothing is scored, and "Not yet"
 * only brings it back tomorrow.
 */
export function ByHeartPanel({
  info,
  books,
  today,
  favourites,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  /** The local date, as `2026-12-25`. */
  today: string;
  favourites: readonly Favourite[];
}) {
  const deck = useNotes((state) => state.progress.byHeart);
  const { goOver, addByHeart, removeByHeart } = useNotes.getState();
  const [open, setOpen] = useState<"verses" | "add" | null>(null);
  // The passage just gone over, to say when it comes back.
  const [gone, setGone] = useState<Passage | null>(null);
  const due = dueToday(deck, today);
  const current = due[0];
  const learnt = learning(deck).sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));
  const next = learnt[0];
  const offered = favouritePassages(favourites)
    .filter(
      (passage) =>
        passage.from !== null &&
        (passage.to ?? passage.from) - passage.from < LONGEST &&
        !isLearning(deck, toPassage(passage.book, passage.chapter, passage.from, passage.to)),
    )
    .slice(0, OFFERED);
  const back = gone === null ? undefined : deck.find((verse) => same(verse.passage, gone));

  return (
    <section
      className="home-panel explore-card by-heart"
      // First of all on a phone on a day verses are due, so that Today's row leads straight here.
      style={{ order: current === undefined ? 3 : -2 }}
      aria-labelledby="explore-by-heart"
    >
      <h2 id="explore-by-heart" className="home-heading">
        <BookHeart size={13} strokeWidth={1.75} aria-hidden="true" />
        By heart
        {due.length > 0 ? <span className="home-count">{due.length} today</span> : null}
      </h2>
      {current !== undefined ? (
        <GoOver
          key={passageKey(current.passage)}
          verse={current}
          info={info}
          books={books}
          onRate={(how) => {
            setGone(current.passage);
            void goOver(current.passage, how, today);
          }}
        />
      ) : next !== undefined ? (
        <p className="explore-about">
          {next.due !== null && next.due <= today
            ? "That is enough for today: the rest wait for tomorrow."
            : back?.due != null
              ? `All gone over for today. ${passageName(books, back.passage)} comes back ${dueInWords(back.due, today)}.`
              : `Nothing to go over today. ${passageName(books, next.passage)} comes back ${dueInWords(next.due ?? today, today)}.`}
        </p>
      ) : (
        <p className="explore-about">
          Learn a verse by heart: select it in the text and press By heart, or take up a favourite
          here. A few come back each day, further apart as you know them.
        </p>
      )}
      {current === undefined ? null : (
        <p className="by-heart-back" aria-live="polite">
          {back?.due == null || back.due <= today
            ? null
            : `${passageName(books, back.passage)} comes back ${dueInWords(back.due, today)}.`}
        </p>
      )}
      <div className="by-heart-ways">
        {learnt.length > 0 ? (
          <button
            type="button"
            className="home-more"
            aria-expanded={open === "verses"}
            onClick={() => setOpen(open === "verses" ? null : "verses")}
          >
            Your verses ({learnt.length})
          </button>
        ) : null}
        {offered.length > 0 ? (
          <button
            type="button"
            className="home-more"
            aria-expanded={open === "add"}
            onClick={() => setOpen(open === "add" ? null : "add")}
          >
            Take up a favourite
          </button>
        ) : null}
      </div>
      {open === "verses" && learnt.length > 0 ? (
        <ul className="home-list by-heart-list" aria-label="Your verses by heart">
          {learnt.map((verse) => {
            const name = passageName(books, verse.passage);
            return (
              <li key={passageKey(verse.passage)} className="by-heart-item">
                <span className="home-row-title">
                  {name}
                  <span className="home-row-meta">
                    {verse.due === null ? null : dueInWords(verse.due, today)}
                  </span>
                </span>
                <button
                  type="button"
                  className="by-heart-remove"
                  aria-label={`Stop learning ${name}`}
                  title="Stop learning it"
                  onClick={() => void removeByHeart(verse.passage)}
                >
                  <X size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {open === "add" && offered.length > 0 ? (
        <ul className="home-list by-heart-list" aria-label="Favourites to take up">
          {offered.map((passage) => {
            const name = favouriteName(books, passage);
            const book = books.find((candidate) => candidate.code === passage.book);
            return (
              <li key={excerptKey(passage)}>
                <button
                  type="button"
                  className="home-row tint by-heart-add"
                  style={book === undefined ? undefined : sectionColour(sectionOf(book))}
                  aria-label={`Learn ${name} by heart`}
                  onClick={() =>
                    void addByHeart(
                      toPassage(passage.book, passage.chapter, passage.from ?? 1, passage.to),
                      today,
                    )
                  }
                >
                  <span className="home-row-title">
                    {name}
                    <span className="home-row-meta">
                      <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

/** Going over one verse: its reference, the help asked for, and how it went. */
function GoOver({
  verse,
  info,
  books,
  onRate,
}: {
  verse: ByHeart;
  info: ModuleInfo;
  books: readonly Book[];
  onRate: (how: HowItWent) => void;
}) {
  const [help, setHelp] = useState<Help>(() => helpFor(verse.step));
  // Said once: the next verse takes its place when the notebook has it.
  const [rated, setRated] = useState(false);
  const excerpt = excerptOf(verse.passage);
  const text = useExcerpts([excerpt], info.id).get(excerptKey(excerpt));
  const book = books.find((candidate) => candidate.code === verse.passage.book);
  return (
    <div className="by-heart-verse tint" style={book && sectionColour(sectionOf(book))}>
      <p className="by-heart-place">{passageName(books, verse.passage)}</p>
      <blockquote
        className="home-recall-verse"
        data-initials={help === "letters" ? "" : undefined}
        lang={info.language}
      >
        {text === undefined ? (
          "\u00a0"
        ) : help === "words" ? (
          text
        ) : help === "letters" ? (
          initials(text)
        ) : help === "gaps" ? (
          gapped(text).map(({ word, hidden }, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the words of one verse, in order
            <span key={index}>
              {index === 0 ? null : " "}
              {hidden ? (
                <span className="by-heart-gap">
                  <span aria-hidden="true">{word}</span>
                  <span className="sr-only">blank</span>
                </span>
              ) : (
                word
              )}
            </span>
          ))
        ) : (
          <span className="by-heart-say">Say it, then see how it went.</span>
        )}
      </blockquote>
      {help === "words" ? null : (
        <p className="home-recall-said">
          {help === "letters" ? "Each letter starts a word. " : null}
          {help === "none" || help === "gaps" ? (
            <>
              <button
                type="button"
                className="home-recall-place"
                onClick={() => setHelp(moreHelp(help))}
              >
                More help
              </button>{" "}
              or{" "}
            </>
          ) : null}
          <button type="button" className="home-recall-place" onClick={() => setHelp("words")}>
            {help === "letters" ? "Show the words" : "show the words"}
          </button>
        </p>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: a group of answers, not a form */}
      <div className="home-recall-choices" role="group" aria-label="How did it go?">
        {RATINGS.map(({ how, label }) => (
          <button
            key={how}
            type="button"
            className="home-recall-choice"
            disabled={rated}
            onClick={() => {
              setRated(true);
              onRate(how);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

const toPassage = (book: string, chapter: number, from: number, to: number | null): Passage => ({
  book,
  chapter,
  verse: from,
  end_chapter: chapter,
  end_verse: to ?? from,
});

const same = (a: Passage, b: Passage) => passageKey(a) === passageKey(b);

// Learn: questions people ask about Christianity, each answered on a page of its own. What the Bible
// says, how it has been understood, by whom and why, what the others answer, and at the end what to
// take with you and one thing to try. Written for Sinai by hand, a file each.
//
// The rules they are written by: where Christians disagree the page says so, gives each side its
// best reason and the objection to it, and takes no side; nor does it between those who believe and
// those who do not. What someone is said to have held is checked before it goes out, and the works
// the ideas come from stand at the foot. The verses quoted are shown in the translation being read,
// so the words around them must hold in every one; they are numbered as in the King James Version,
// and none is from a chapter another translation here numbers differently. A video is linked, never
// shown here: nothing is asked of the network until the reader presses it.

import { create } from "zustand";
import { showPlace } from "../places";
import { minutesFor } from "../today";
import type { Reference } from "../types";
import { bible } from "./bible";
import { churches } from "./churches";
import { cross } from "./cross";
import { death } from "./death";
import { god } from "./god";
import { hell } from "./hell";
import { howToLive } from "./howToLive";
import { jesus } from "./jesus";
import { resurrection } from "./resurrection";
import { saved } from "./saved";
import { suffering } from "./suffering";
import type { Piece, Question } from "./types";

export type { Piece, Question } from "./types";

/** In the order they are best read in, each leading to the next. */
export const QUESTIONS: readonly Question[] = [
  god,
  jesus,
  cross,
  resurrection,
  saved,
  suffering,
  bible,
  churches,
  death,
  hell,
  howToLive,
];

/**
 * The question open on Learn, and the verse of it that was pressed: kept while the reader is in the
 * text or at another place, so the page is found again where it was left.
 */
export const useLearn = create<{ question: Question | null; verse: string | null }>(() => ({
  question: null,
  verse: null,
}));

/** Opens a question on Learn from anywhere in the app. */
export function openQuestion(question: Question, pane?: string): void {
  useLearn.setState({ question, verse: null });
  showPlace("learn", pane);
}

export const questionBy = (id: string): Question | undefined =>
  QUESTIONS.find((question) => question.id === id);

/** A verse reference as the pages write it: "MAT 25:46", or "EPH 2:8-10" within a chapter. */
export function referenceOf(verse: string): Reference {
  const found = /^([1-3A-Z]{3}) (\d+):(\d+)(?:-(\d+))?$/.exec(verse);
  if (found === null) throw new Error(`not a verse: ${verse}`);
  const [, book = "", chapter, from, to = from] = found;
  return {
    book,
    chapter: Number(chapter),
    verse: Number(from),
    end_chapter: Number(chapter),
    end_verse: Number(to),
  };
}

/** The verses a question's page quotes, in the order they stand. */
export const versesOf = (question: Question): string[] =>
  question.pieces.flatMap((piece) =>
    "verse" in piece
      ? [piece.verse]
      : "views" in piece
        ? piece.views.map((view) => view.verse)
        : [],
  );

/** The questions whose pages quote a chapter or send the reader to it. */
export const questionsOf = (book: string, chapter: number): Question[] =>
  QUESTIONS.filter((question) =>
    [...versesOf(question), question.read.verse].some((verse) =>
      verse.startsWith(`${book} ${chapter}:`),
    ),
  );

/** Words that say nothing of what is asked about. */
const SMALL = new Set(
  "a an and are be can did do does for how i in is it me my of on or our should so the there to was we what when who why will you your".split(
    " ",
  ),
);

/** The questions that what the reader typed may be asking: every word of it that says something. */
export function findQuestions(typed: string, limit = 2): Question[] {
  const wanted = (typed.toLowerCase().match(/\p{L}+/gu) ?? []).filter((word) => !SMALL.has(word));
  // A letter or two is the start of anything.
  if (!wanted.some((word) => word.length > 2)) return [];
  return QUESTIONS.filter(({ asks, words }) => {
    const has = `${asks} ${words}`.toLowerCase().match(/\p{L}+/gu) ?? [];
    return wanted.every((word) => has.some((one) => one.startsWith(word)));
  }).slice(0, limit);
}

/** About how many words a verse has, for the time a page takes. */
const WORDS_A_VERSE = 30;

/** About how many minutes a question's page takes to read, its verses with it. */
export function minutesOf(question: Question): number {
  const words = (piece: Piece): string[] =>
    "heading" in piece
      ? [piece.heading]
      : "text" in piece
        ? [piece.text]
        : "terms" in piece
          ? piece.terms.flat()
          : "views" in piece
            ? piece.views.flatMap(({ name, held, because, against }) => [
                name,
                held,
                because,
                against,
              ])
            : [];
  const own = [
    question.short,
    ...question.pieces.flatMap(words),
    ...question.take,
    question.attempt,
  ];
  return minutesFor(own.join(" ").split(/\s+/).length + versesOf(question).length * WORDS_A_VERSE);
}

/** The first question after one that is not read yet, going round; or simply the next. */
export function questionAfter(question: Question, read: ReadonlySet<string>): Question | null {
  const at = QUESTIONS.indexOf(question);
  const after = [...QUESTIONS.slice(at + 1), ...QUESTIONS.slice(0, at)];
  return after.find(({ id }) => !read.has(id)) ?? after[0] ?? null;
}

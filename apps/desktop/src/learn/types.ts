/**
 * A way of understanding something: who holds it (after "Held by"), why, a verse for it, and what is
 * said against it.
 */
export interface View {
  name: string;
  held: string;
  because: string;
  verse: string;
  against: string;
}

/** A piece of a question's page. In the words, `*…*` is in italics and `[…](id)` leads to a question. */
export type Piece =
  | { heading: string }
  | { text: string }
  /** Verses, as "MAT 25:46" or "EPH 2:8-10". */
  | { verse: string }
  /** Words or names, each with what it is about. */
  | { terms: readonly (readonly [string, string])[] }
  | { views: readonly View[] };

export interface Question {
  /** Kept in the reader's notebook and synced once the question is read: it never changes. */
  id: string;
  /** The question as it is asked. */
  asks: string;
  /** What the page holds, in a line under the question. */
  line: string;
  /** More words the search finds it by. */
  words: string;
  /** The whole of it in a few sentences. */
  short: string;
  pieces: readonly Piece[];
  /** What to take with you. */
  take: readonly string[];
  /** One thing to do this week. */
  attempt: string;
  /** Where to read on, and what is there. */
  read: { verse: string; about: string };
  /** Cliffe Knechtle on the same question, on their own channel: the video's id, title and minutes. */
  watch?: { id: string; title: string; minutes: number };
  /** The books and texts the ideas come from. */
  sources: readonly string[];
}

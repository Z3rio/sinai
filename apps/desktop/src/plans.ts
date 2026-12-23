import { useEffect, useState } from "react";
import * as api from "./api";
import { bookName, chapterBook } from "./navigation";
import type { Book, FollowedPlan, PlanChapter, ReadChapter, ReadingPlan } from "./types";

/**
 * The plans the app offers, as the reader sees them. Which chapters each day holds comes from
 * the core (crates/core/src/plans.rs), made for the translation being read; the ids match.
 */
export interface PlanInfo {
  id: string;
  name: string;
  /** What it reads, in a few words. */
  covers: string;
  /**
   * The order it reads in, where the same reading is offered in several. Each is a plan of its
   * own; those of one name stand together, the one to suggest first.
   */
  order?: string;
}

/** The plan offered to a reader who has read nothing yet. */
export const FIRST_STEPS = "first-steps-30";

export const PLAN_INFO: readonly PlanInfo[] = [
  {
    id: FIRST_STEPS,
    name: "First steps",
    covers: "Mark, then the chapters the whole story turns on",
  },
  {
    id: "bible-year-mixed",
    name: "The Bible in a year",
    order: "Side by side",
    covers: "Old Testament story, poetry and New Testament together",
  },
  {
    id: "bible-year-story",
    name: "The Bible in a year",
    order: "As it happened",
    covers: "David’s psalms in his life, prophets beside their kings",
  },
  {
    id: "bible-year",
    name: "The Bible in a year",
    order: "Cover to cover",
    covers: "All 66 books as printed, Genesis to Revelation",
  },
  {
    id: "new-testament-90-mixed",
    name: "The New Testament in 90 days",
    order: "Gospels apart",
    covers: "Luke, Mark, Matthew and John, each followed by Acts or letters",
  },
  {
    id: "new-testament-90",
    name: "The New Testament in 90 days",
    order: "Cover to cover",
    covers: "Matthew to Revelation, as printed",
  },
  { id: "gospels-30", name: "The Gospels in 30 days", covers: "Matthew, Mark, Luke and John" },
  {
    id: "psalms-proverbs-31",
    name: "Psalms and Proverbs in a month",
    covers: "A few psalms and a chapter of Proverbs a day",
  },
];

export function planInfo(id: string): PlanInfo | undefined {
  return PLAN_INFO.find((info) => info.id === id);
}

const DAY = 86_400_000;

/** Whole days from one local date to another, both written as `2026-12-20`. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / DAY);
}

/** The local date `days` days after `date` (before it, when negative). */
export function addDays(date: string, days: number): string {
  const moment = new Date(`${date}T00:00Z`);
  moment.setUTCDate(moment.getUTCDate() + days);
  return moment.toISOString().slice(0, 10);
}

/** A chapter of the day to read, and whether it is read. */
export interface PlanItem extends PlanChapter {
  read: boolean;
}

/**
 * Where the reader stands in a plan. Nothing of it is stored: a day is done when every one of
 * its chapters is marked read, whenever that was, so chapters read before the plan began count.
 * A plan read again counts only those marked read since (`countedIn`).
 */
export interface Standing {
  /** The first day not yet read, from 0; the plan's length once every day is read. */
  next: number;
  /** The day the calendar has reached, from 0: today's reading if the reader keeps to it. */
  today: number;
  /** The chapters of the next day. */
  reading: PlanItem[];
  /** Days whose chapters are all read. */
  done: number;
  /** Today's reading is read, and the next day is still to come. */
  todayDone: boolean;
  /** Days read beyond today's. */
  ahead: number;
  /**
   * The next day is one the calendar has passed. The app never counts how far: it offers to
   * move the plan instead, so the next day becomes today's.
   */
  behind: boolean;
  finished: boolean;
}

export function standingOf(
  plan: ReadingPlan,
  start: string,
  today: string,
  read: readonly PlanChapter[],
): Standing {
  const isRead = among(read);
  const dayDone = plan.days.map((day) => day.every(isRead));
  const found = dayDone.indexOf(false);
  const next = found === -1 ? plan.days.length : found;
  const calendar = Math.max(0, daysBetween(start, today));
  const finished = next === plan.days.length;
  return {
    next,
    today: calendar,
    reading: (plan.days[next] ?? []).map((chapter) => ({ ...chapter, read: isRead(chapter) })),
    done: dayDone.filter(Boolean).length,
    todayDone: !finished && next > calendar,
    ahead: finished ? 0 : Math.max(0, next - calendar - 1),
    behind: !finished && next < calendar,
    finished,
  };
}

const among = (read: readonly PlanChapter[]) => {
  const chapters = new Set(read.map((entry) => `${entry.book} ${entry.chapter}`));
  return (chapter: PlanChapter) => chapters.has(`${chapter.book} ${chapter.chapter}`);
};

/** Where a plan goes on from a chapter of its day. */
export interface PlanStep {
  /** The chapter's day, from 0. */
  day: number;
  dayRead: boolean;
  /** The next chapter of the plan not yet read, which need not be the next in the book. */
  next: PlanChapter | null;
}

/**
 * The way on in a plan from `here`, a chapter of the day the reader has come to or of the one just
 * finished. Null anywhere else: a chapter read for its own sake is not pulled back into the plan.
 */
export function stepFrom(
  plan: ReadingPlan,
  read: readonly PlanChapter[],
  here: PlanChapter,
): PlanStep | null {
  const isRead = among(read);
  const isHere = (chapter: PlanChapter) =>
    chapter.book === here.book && chapter.chapter === here.chapter;
  const unread = plan.days.findIndex((day) => !day.every(isRead));
  const current = unread === -1 ? plan.days.length : unread;
  const day = [current, current - 1].find((at) => plan.days[at]?.some(isHere));
  if (day === undefined) return null;
  const rest = plan.days.slice(day).flat();
  const next = rest.slice(rest.findIndex(isHere) + 1).find((chapter) => !isRead(chapter));
  return { day, dayRead: day < current, next: next ?? null };
}

/**
 * The chapters read that count in the plan followed: all of them, or once it is read again, those
 * marked read since.
 */
export function countedIn<T extends Pick<ReadChapter, "read">>(
  followed: Pick<FollowedPlan, "since">,
  read: readonly T[],
): readonly T[] {
  const since = followed.since;
  return since === null ? read : read.filter((entry) => entry.read >= since);
}

/** The start that makes the next day of a plan today's reading. */
export function startForToday(standing: Pick<Standing, "next">, today: string): string {
  return addDays(today, -standing.next);
}

/** A day's chapters grouped by book, in order, for showing as "Psalms 1–5, Proverbs 1". */
export function byBook<T extends PlanChapter>(
  chapters: readonly T[],
): { book: string; chapters: T[] }[] {
  const groups: { book: string; chapters: T[] }[] = [];
  for (const chapter of chapters) {
    const last = groups.at(-1);
    if (last?.book === chapter.book) last.chapters.push(chapter);
    else groups.push({ book: chapter.book, chapters: [chapter] });
  }
  return groups;
}

/** A day's reading in words: "Genesis 1–2, Psalm 1, Luke 1". */
export function dayInWords(books: readonly Book[], day: readonly PlanChapter[]): string {
  return byBook(day)
    .map(({ book, chapters }) => {
      const runs: [number, number][] = [];
      for (const { chapter } of chapters) {
        const run = runs.at(-1);
        if (run !== undefined && run[1] === chapter - 1) run[1] = chapter;
        else runs.push([chapter, chapter]);
      }
      const name = chapters.length === 1 ? chapterBook(books, book) : bookName(books, book);
      return `${name} ${runs.map(([from, to]) => (from === to ? from : `${from}–${to}`)).join(", ")}`;
    })
    .join(", ");
}

const made = new Map<string, Promise<ReadingPlan[]>>();

/** Forgets the plans made so far, as when the translations change. For tests. */
export function forgetPlans() {
  made.clear();
}

/**
 * The plans made for a translation, once it is the one being read. Made once per translation
 * and kept: they only change with the text. None are made for null.
 */
export function usePlans(translation: string | null): ReadingPlan[] | null {
  const [plans, setPlans] = useState<{ translation: string; plans: ReadingPlan[] } | null>(null);
  useEffect(() => {
    if (translation === null) return;
    let live = true;
    let making = made.get(translation);
    if (making === undefined) {
      making = api.readingPlans();
      made.set(translation, making);
      making.catch(() => made.delete(translation));
    }
    making.then(
      (found) => {
        if (live) setPlans({ translation, plans: found });
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [translation]);
  return plans?.translation === translation ? plans.plans : null;
}

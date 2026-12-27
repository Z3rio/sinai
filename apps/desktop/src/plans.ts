import { useEffect, useState } from "react";
import * as api from "./api";
import { bookName, chapterBook } from "./navigation";
import { useNotes } from "./notes";
import type { Book, FollowedPlan, PlanChapter, ReadChapter, ReadingPlan } from "./types";

/**
 * The plans the app offers, as the reader sees them. Which chapters each day holds comes from
 * the core (crates/core/src/plans.rs), made for the translation being read; the ids match.
 */
export interface PlanInfo {
  id: string;
  name: string;
  /**
   * Its name without its length, for a reader who has said how long a day may take: the plan
   * then runs as long as that makes it. Left out where the name says no length.
   */
  plain?: string;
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
    plain: "The whole Bible",
    order: "Side by side",
    covers: "Old Testament story, poetry and New Testament together",
  },
  {
    id: "bible-year-story",
    name: "The Bible in a year",
    plain: "The whole Bible",
    order: "As it happened",
    covers: "David’s psalms in his life, prophets beside their kings",
  },
  {
    id: "bible-year",
    name: "The Bible in a year",
    plain: "The whole Bible",
    order: "Cover to cover",
    covers: "All 66 books as printed, Genesis to Revelation",
  },
  {
    id: "new-testament-90-mixed",
    name: "The New Testament in 90 days",
    plain: "The New Testament",
    order: "Gospels apart",
    covers: "Luke, Mark, Matthew and John, each followed by Acts or letters",
  },
  {
    id: "new-testament-90",
    name: "The New Testament in 90 days",
    plain: "The New Testament",
    order: "Cover to cover",
    covers: "Matthew to Revelation, as printed",
  },
  {
    id: "gospels-30",
    name: "The Gospels in 30 days",
    plain: "The Gospels",
    covers: "Matthew, Mark, Luke and John",
  },
  {
    id: "psalms-proverbs-31",
    name: "Psalms and Proverbs in a month",
    plain: "Psalms and Proverbs",
    covers: "A few psalms and a chapter of Proverbs a day",
  },
];

export function planInfo(id: string): PlanInfo | undefined {
  return PLAN_INFO.find((info) => info.id === id);
}

/**
 * What a plan is called: by its own name, or without its length once the reader has said how
 * long a day may take (`minutes`), since the plan then runs as long as that makes it.
 */
export function planName(id: string, minutes: number | null): string {
  const info = planInfo(id);
  if (info === undefined) return "Reading plan";
  return minutes === null ? info.name : (info.plain ?? info.name);
}

/** The times a day may take, in minutes, to choose between. */
export const DAY_MINUTES: readonly number[] = [5, 10, 15, 20, 30];

/** How long so many days are, in the words a reader would use: "45 days", "about 16 months". */
export function lasting(days: number): string {
  if (days <= 60) return `${days} ${days === 1 ? "day" : "days"}`;
  const months = Math.round(days / 30.44);
  if (months === 12) return "about a year";
  if (months < 24) return `about ${months} months`;
  const halves = Math.round(months / 6);
  return `about ${Math.floor(halves / 2)}${halves % 2 === 1 ? "½" : ""} years`;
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

/**
 * The start that keeps the reader's place when a plan is made anew for another time a day:
 * `before` is where they stood in it as it was, `after` where the chapters read put them in it
 * as it will be. Its next day is today's, or tomorrow's and on where they were ahead; a reader
 * who was behind is brought to today, as the plan card offers.
 */
export function startKeepingPlace(
  before: Pick<Standing, "next" | "today">,
  after: Pick<Standing, "next">,
  today: string,
): string {
  return addDays(today, Math.max(0, before.next - before.today) - after.next);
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

/** The plans asked for and the plans made, by translation and time for a day. */
const asked = new Map<string, Promise<ReadingPlan[]>>();
const made = new Map<string, ReadingPlan[]>();
const keyOf = (translation: string, minutes: number | null) => `${translation} ${minutes ?? ""}`;

/** Forgets the plans made so far, as when the translations change. For tests. */
export function forgetPlans() {
  asked.clear();
  made.clear();
}

/**
 * The plans made for the translation being read, which the caller names, at their own length
 * or for a day of about `minutes`. Made once and kept: they only change with the text.
 */
export function plansFor(translation: string, minutes: number | null): Promise<ReadingPlan[]> {
  const key = keyOf(translation, minutes);
  let making = asked.get(key);
  if (making === undefined) {
    making = api.readingPlans(minutes).then((plans) => {
      made.set(key, plans);
      return plans;
    });
    asked.set(key, making);
    making.catch(() => asked.delete(key));
  }
  return making;
}

/**
 * The plans made for a translation, once it is the one being read, for the time the reader has
 * said a day may take. None are made for null. Plans already made are there at once, so another
 * time a day that was made ready first (`changeDayMinutes`) shows without a gap.
 */
export function usePlans(translation: string | null, minutes: number | null): ReadingPlan[] | null {
  const [, arrived] = useState(0);
  const key = translation === null ? null : keyOf(translation, minutes);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the two
  useEffect(() => {
    if (translation === null || key === null || made.has(key)) return;
    let live = true;
    plansFor(translation, minutes).then(
      () => live && arrived((count) => count + 1),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [key]);
  return key === null ? null : (made.get(key) ?? null);
}

/**
 * Says how long a day may take from now on, or with null that it takes what it takes. The plan
 * followed is made anew for it, in the translation being read, and its first day moved so that
 * the reader keeps their place: the chapters read stay read, and the next day is today's.
 */
export async function changeDayMinutes(
  translation: string,
  minutes: number | null,
  today: string,
): Promise<void> {
  const { plan: followed, minutes: before, read } = useNotes.getState().progress;
  if (minutes === before) return;
  let start: string | null = null;
  try {
    // Made ready first, so what is on screen changes in one step with the time.
    const will = await plansFor(translation, minutes);
    if (followed !== null) {
      const was = await plansFor(translation, before);
      const find = (plans: ReadingPlan[]) => plans.find((plan) => plan.id === followed.plan);
      const [old, anew] = [find(was), find(will)];
      if (old !== undefined && anew !== undefined) {
        const counted = countedIn(followed, read);
        start = startKeepingPlace(
          standingOf(old, followed.start, today, counted),
          standingOf(anew, followed.start, today, counted),
          today,
        );
      }
    }
  } catch {
    // The plans could not be made: the time is still kept, and the plan's first day stays.
  }
  await useNotes.getState().setDayMinutes(minutes, start);
}

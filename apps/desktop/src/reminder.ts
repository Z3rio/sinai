// The reminder: one notice a day at an hour the reader chooses, with the day's verse and nothing
// about days missed or days in a row. Off until asked for, and kept on this device with the rest
// of how the app is set (`remember.ts`).
//
// The page says when and the phone shows it with the app closed: on Android, through
// `SinaiReminder` (`src-tauri/android`, `Reminder.kt`), which reads the day's verse when its hour
// comes; on an iPhone, through the shell (`src-tauri/src/notices.rs`), which wants each day's
// words up front. Nowhere else, and there the setting is not shown.
//
// Calm by construction: the coming fourteen days are set each time the app is opened, and no
// more, so a reader who stops opening Sinai stops being reminded. A day already read is left out.

import { create } from "zustand";
import { askReminder, type Notice, reminderAllowed, setReminder, verseInTranslations } from "./api";
import { chapterBook } from "./navigation";
import { useNotes } from "./notes";
import { localDate } from "./progress";
import { recall, remember } from "./remember";
import { useReader } from "./store";
import { readOn, verseFor } from "./today";
import type { Book } from "./types";

/** What the Android app gives the page. */
interface SinaiReminder {
  /** Whether the phone lets Sinai show notices. */
  allowed: () => boolean;
  /** Asks the phone's leave to show them, where it has to be asked; `reminderallowed` is the answer. */
  ask: () => void;
  /**
   * The times to show the day's verse at, as JSON of milliseconds, in place of those set before,
   * and the translation to show it in where the app carries the year's verses in it.
   */
  set: (times: string, translation: string) => void;
}

const android = () => (globalThis as { SinaiReminder?: SinaiReminder }).SinaiReminder;

/** The Sinai app on an iPhone or an iPad, whose web view may call itself a Mac. */
export const onIphone = (): boolean =>
  typeof window !== "undefined" &&
  "__TAURI_INTERNALS__" in window &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) > 1));

/** Whether a reminder can be set here. */
export const canRemind = (): boolean => android() !== undefined || onIphone();

/** How many days ahead are set. */
export const DAYS = 14;

/**
 * When the coming notices are due: one a day at `at` (`08:00`, by the phone's clock), from today
 * if its hour is still to come and nothing has been read today, otherwise from tomorrow.
 */
export function reminderTimes(now: number, at: string, read: boolean): number[] {
  const [hour = 8, minute = 0] = at.split(":").map(Number);
  const today = new Date(now);
  const times: number[] = [];
  for (let day = 0; times.length < DAYS; day += 1) {
    const time = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + day,
      hour,
      minute,
    ).getTime();
    if (time > now && !(day === 0 && read)) times.push(time);
  }
  return times;
}

interface Reminding {
  on: boolean;
  /** The hour and minute, as a time field writes them: `08:00`. */
  at: string;
}

interface ReminderState extends Reminding {
  /** Whether the phone lets Sinai show notices. */
  allowed: boolean;
  set: (change: Partial<Reminding>) => void;
  /** Asks the phone again: its leave is given and taken back in its own settings. */
  look: () => void;
}

function saved(): Reminding {
  const stored = recall<Partial<Reminding>>("reminder");
  const at = stored?.at;
  const sound = typeof at === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(at);
  return { on: stored?.on === true, at: sound ? at : "08:00" };
}

export const useReminder = create<ReminderState>()((set, get) => ({
  ...saved(),
  // An iPhone answers in a moment (`look`). Until then a reminder that is on is taken to be
  // allowed, as it was when it was turned on.
  allowed: android()?.allowed() ?? (onIphone() && saved().on),
  set(change) {
    set(change);
    const { on, at } = get();
    remember("reminder", { on, at });
    if (change.on !== true) return;
    android()?.ask();
    // An iPhone puts its question to the reader the first time, and answers by itself after.
    if (onIphone()) {
      askReminder().then(
        (allowed) => set({ allowed }),
        () => {},
      );
    }
  },
  look() {
    const phone = android();
    if (phone !== undefined) set({ allowed: phone.allowed() });
    else if (onIphone()) {
      reminderAllowed().then(
        (allowed) => set({ allowed }),
        () => {},
      );
    }
  },
}));

/**
 * The notices of the days at `times` for an iPhone: each day's verse under its reference, in the
 * translation being read. The list counts verses as the King James Version does, so each verse
 * is looked up where the translation has it; a day whose verse it leaves out has no notice.
 */
export async function noticesFor(
  times: readonly number[],
  translation: string,
  books: readonly Book[],
): Promise<Notice[]> {
  const notices = await Promise.all(
    times.map(async (at): Promise<Notice | null> => {
      const verse = verseFor(localDate(at));
      if (verse === null) return null;
      const numbers = Array.from({ length: verse.to - verse.from + 1 }, (_, at) => verse.from + at);
      const found = await Promise.all(
        numbers.map(async (number) => {
          const all = await verseInTranslations(verse.book, verse.chapter, number, "kjv");
          return all.find((one) => one.module === translation);
        }),
      );
      const [first] = found;
      const last = found.at(-1);
      const words = found.map((one) => one?.text ?? null);
      if (first === undefined || last === undefined || words.includes(null)) return null;
      const verses =
        first.verse === last.verse ? `${first.verse}` : `${first.verse}\u2013${last.verse}`;
      return {
        at,
        title: `${chapterBook(books, verse.book)} ${first.chapter}:${verses}`,
        body: words.join(" "),
      };
    }),
  );
  return notices.filter((notice) => notice !== null);
}

/**
 * Tells the phone the coming days' times: now, when the app comes back to the front, and when
 * the choice or what has been read changes. Returns how to stop.
 */
export function keepReminder(): () => void {
  const phone = android();
  if (phone === undefined && !onIphone()) return () => {};
  let told = "";
  let asked = false;
  /** The telling an iPhone is in the middle of: a later one takes its place. */
  let latest = 0;
  const tellIphone = async (times: readonly number[], translation: string, books: Book[]) => {
    latest += 1;
    const mine = latest;
    const notices = await noticesFor(times, translation, books);
    if (mine === latest) await setReminder(notices);
  };
  const tell = () => {
    const { at, allowed } = useReminder.getState();
    // An iPhone that does not let Sinai show notices is told of none.
    const on = useReminder.getState().on && (phone !== undefined || allowed);
    const { library } = useReader.getState();
    const { progress, loadProgress } = useNotes.getState();
    if (library.status !== "ready") return;
    // Not before the chapters read are known: a day already read would be reminded of.
    if (on && !progress.loaded) {
      if (!asked) void loadProgress();
      asked = true;
      return;
    }
    const now = Date.now();
    const read = on && readOn(progress.read, localDate(now)).length > 0;
    const times = JSON.stringify(on ? reminderTimes(now, at, read) : []);
    if (times + library.info.id === told) return;
    told = times + library.info.id;
    if (phone !== undefined) phone.set(times, library.info.id);
    else {
      tellIphone(JSON.parse(times) as number[], library.info.id, library.books).catch(() => {
        // Not told after all: the next change tells it again.
        told = "";
      });
    }
  };
  const front = () => {
    if (document.visibilityState !== "visible") return;
    useReminder.getState().look();
    tell();
  };
  // An iPhone says whether it still lets Sinai show notices: the reader may have taken that back.
  if (phone === undefined) useReminder.getState().look();
  tell();
  const stops = [
    useReminder.subscribe(tell),
    useReader.subscribe((now, before) => {
      if (now.library !== before.library) tell();
    }),
    useNotes.subscribe((now, before) => {
      if (now.progress !== before.progress) tell();
    }),
  ];
  const { look } = useReminder.getState();
  document.addEventListener("visibilitychange", front);
  window.addEventListener("reminderallowed", look);
  return () => {
    for (const stop of stops) stop();
    document.removeEventListener("visibilitychange", front);
    window.removeEventListener("reminderallowed", look);
  };
}

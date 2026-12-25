// The reminder: one notice a day at an hour the reader chooses, with the day's verse and nothing
// about days missed or days in a row. Off until asked for, and kept on this device with the rest
// of how the app is set (`remember.ts`).
//
// The page says when and the phone shows it with the app closed: on Android, through
// `SinaiReminder` (`src-tauri/android`, `Reminder.kt`). Nowhere else yet, and there the setting
// is not shown.
//
// Calm by construction: the coming fourteen days are set each time the app is opened, and no
// more, so a reader who stops opening Sinai stops being reminded. A day already read is left out.

import { create } from "zustand";
import { useNotes } from "./notes";
import { localDate } from "./progress";
import { recall, remember } from "./remember";
import { useReader } from "./store";
import { readOn } from "./today";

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

/** Whether a reminder can be set here. */
export const canRemind = (): boolean => android() !== undefined;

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
  allowed: android()?.allowed() ?? false,
  set(change) {
    set(change);
    const { on, at } = get();
    remember("reminder", { on, at });
    if (change.on === true) android()?.ask();
  },
  look: () => set({ allowed: android()?.allowed() ?? false }),
}));

/**
 * Tells the phone the coming days' times: now, when the app comes back to the front, and when
 * the choice or what has been read changes. Returns how to stop.
 */
export function keepReminder(): () => void {
  const phone = android();
  if (phone === undefined) return () => {};
  let told = "";
  let asked = false;
  const tell = () => {
    const { on, at } = useReminder.getState();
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
    phone.set(times, library.info.id);
  };
  const front = () => {
    if (document.visibilityState !== "visible") return;
    useReminder.getState().look();
    tell();
  };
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

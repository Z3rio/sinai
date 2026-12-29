// What is new in a version, said once on Today after the app has changed to it. The list is kept
// by hand, the newest first: a release adds its own at the top, two or three lines, each with a
// way to the thing where there is one (docs/release.md).

import { getVersion } from "@tauri-apps/api/app";
import { create } from "zustand";
import type { PlaceId } from "./places";
import { recall, remember } from "./remember";
import { canRemind } from "./reminder";
import type { SettingsPage } from "./settings";
import { firstOpening } from "./welcome";

export interface NewsLine {
  /** What is new, in a sentence. */
  text: string;
  /** What the way to it is called, and where it leads: a place, or a page of the settings. */
  way?: string;
  to?: { place: PlaceId } | { settings: SettingsPage };
}

export interface News {
  version: string;
  lines: readonly NewsLine[];
}

const watch = { way: "Watch", to: { place: "watch" } } as const;

export const NEWS: readonly News[] = [
  {
    version: "0.3.38",
    lines: [
      {
        text: "Learn is new: eleven questions about Christianity, such as what hell is and why God allows suffering, with what the Bible says and how Christians have understood it.",
        way: "Learn",
        to: { place: "learn" },
      },
    ],
  },
  {
    version: "0.3.37",
    lines: [
      {
        text: "Three new films: the road to Emmaus (Luke 24), Pentecost (Acts 2) and Saul on the road to Damascus (Acts 9). There are thirty-three now.",
        ...watch,
      },
    ],
  },
  {
    version: "0.3.36",
    lines: [
      {
        text: "A new film: the raising of Lazarus (John 11). There are thirty now.",
        ...watch,
      },
      {
        text: "Read aloud, what a prophet answers God is no longer said in God's voice, and John the Baptist has a voice of his own.",
      },
    ],
  },
  {
    version: "0.3.35",
    lines: [
      {
        text: "Four new films: the valley of dry bones (Ezekiel 37), the LORD's answer out of the whirlwind (Job 38), the suffering servant (Isaiah 53) and the walking on the sea (Matthew 14). There are twenty-nine now.",
        ...watch,
      },
    ],
  },
  {
    version: "0.3.34",
    lines: [
      {
        text: "Three new films: Jericho (Joshua 6), Elijah at Horeb (1 Kings 19) and the fiery furnace (Daniel 3). There are twenty-five now.",
        ...watch,
      },
      {
        text: "In a narrow window an update on offer is now a small arrow, so Stats and Yours stay in sight beside it.",
      },
    ],
  },
  {
    version: "0.3.33",
    lines: [
      {
        text: "Say how long a day may take, 5 to 30 minutes: every reading plan is spread for that time, and Today keeps to it.",
        way: "Plans",
        to: { place: "plans" },
      },
      {
        text: "Two new films: Joseph sold by his brothers (Genesis 37) and Joseph makes himself known (Genesis 45). There are twenty-two now.",
        ...watch,
      },
      {
        text: "A finished chapter offers to keep a line of it, as a favourite on Yours. Watch ticks the films you have watched to the end.",
        way: "Yours",
        to: { place: "yours" },
      },
    ],
  },
  {
    version: "0.3.32",
    lines: [
      {
        text: "Three new films: Cain and Abel (Genesis 4), Abraham and Isaac (Genesis 22) and David and Goliath (1 Samuel 17). There are twenty now.",
        ...watch,
      },
    ],
  },
  {
    version: "0.3.31",
    lines: [
      {
        text: "On an iPhone Sinai can now remind you once a day, with the day’s verse, at an hour you choose.",
        // The way is given only where it leads to the reminder.
        ...(canRemind() ? { way: "Settings", to: { settings: "today" } } : {}),
      },
      {
        text: "A row of days with a day of rest in it says so: “20 days in a row, 2 of rest”.",
        way: "Stats",
        to: { place: "stats" },
      },
    ],
  },
  {
    version: "0.3.30",
    lines: [
      { text: "Watch says which films are new since you last looked.", ...watch },
      {
        text: "Yours lists your highlights by colour. A prayer’s words can be changed, and taking one off can be undone.",
        way: "Yours",
        to: { place: "yours" },
      },
      {
        text: "On Android the verse widget can be in the translation you choose: hold it and press the pencil.",
      },
    ],
  },
  {
    version: "0.3.29",
    lines: [
      {
        text: "Sinai is smaller: three films come with it, and the others are fetched the first time you watch them.",
        ...watch,
      },
      {
        text: "Three new films: the cross (Mark 15), the empty tomb (John 20) and the new heaven and the new earth (Revelation 21).",
        ...watch,
      },
      {
        text: "Milestones are a ladder of twenty now, each with a print of its own. Today shows the next one and how far off it is.",
        way: "Stats",
        to: { place: "stats" },
      },
    ],
  },
  {
    version: "0.3.28",
    lines: [
      {
        text: "Learn verses by heart: take one up from the selection bar, and a few come back each day on Explore.",
        way: "Explore",
        to: { place: "explore" },
      },
      {
        text: "Yours keeps a prayer list, with the answered ones kept apart.",
        way: "Yours",
        to: { place: "yours" },
      },
    ],
  },
  {
    version: "0.3.27",
    lines: [{ text: "Jonah 1 and 2, the storm and the great fish, are two films.", ...watch }],
  },
  {
    version: "0.3.26",
    lines: [{ text: "Daniel in the den of lions, Daniel 6, is a film.", ...watch }],
  },
  {
    version: "0.3.25",
    lines: [
      {
        text: "The lost sheep, the piece of silver and the two sons, Luke 15, are a film.",
        ...watch,
      },
      {
        text: "On an Android phone Sinai can remind you once a day, with the day’s verse, at an hour you choose.",
        // The way is given only where it leads to the reminder.
        ...(canRemind() ? { way: "Settings", to: { settings: "today" } } : {}),
      },
      {
        text: "A press on the verse on a phone’s home screen opens Sinai at that verse, also when the phone had closed it.",
      },
    ],
  },
  {
    version: "0.3.24",
    lines: [
      {
        text: "Explore has five minutes on a theme: a few passages, one after another.",
        way: "Explore",
        to: { place: "explore" },
      },
      {
        text: "Stats keeps your milestones, and makes a month or a year a picture to keep or share.",
        way: "Stats",
        to: { place: "stats" },
      },
      {
        text: "Reading aloud can stop by itself, with a sleep timer beside the speed. The days in a row can be left out.",
        way: "Settings",
        to: { settings: "today" },
      },
    ],
  },
  {
    version: "0.3.23",
    lines: [{ text: "The crossing of the sea, Exodus 14, is a film.", ...watch }],
  },
  {
    version: "0.3.22",
    lines: [
      {
        text: "Two more chapters are films: the burning bush, Exodus 3, and the storm on the lake, Mark 4.",
        ...watch,
      },
    ],
  },
  {
    version: "0.3.21",
    lines: [
      {
        text: "Explore brings the study tools out, each with something for today.",
        way: "Explore",
        to: { place: "explore" },
      },
      {
        text: "Stats shows the year you have read, day by day.",
        way: "Stats",
        to: { place: "stats" },
      },
      { text: "The flood, Genesis 7 and 8, is two films.", ...watch },
    ],
  },
];

/** Whether version `a` is later than `b`: `0.3.10` is later than `0.3.9`. */
export function later(a: string, b: string): boolean {
  const [one, other] = [a, b].map((version) => version.split(".").map(Number));
  for (let at = 0; at < 3; at++) {
    const ahead = (one?.[at] ?? 0) - (other?.[at] ?? 0);
    if (ahead !== 0) return ahead > 0;
  }
  return false;
}

/**
 * What to say is new in `current` to a reader who last had `last`: the newest of the list that
 * came after `last` and is not ahead of `current`. Null when there is none, so a version with
 * nothing written for it says nothing.
 */
export function newsFor(
  last: string | null,
  current: string,
  list: readonly News[] = NEWS,
): News | null {
  return (
    list.find(
      ({ version }) => !later(version, current) && (last === null || later(version, last)),
    ) ?? null
  );
}

interface NewsState {
  /** What to say is new; null when there is nothing, or the reader has put it away. */
  news: News | null;
  /** The version of the app, once it has been asked. */
  current: string | null;
  /** Asks the app its version, once, and works out what is new since the one last seen here. */
  load: () => Promise<void>;
  /** It has been shown: it stays for this visit and is not said the next time the app opens. */
  shown: () => void;
  dismiss: () => void;
}

export const useNews = create<NewsState>()((set, get) => ({
  news: null,
  current: null,

  async load() {
    if (get().current !== null) return;
    // Without the version there is nothing to compare, and nothing is said.
    let current: unknown = null;
    try {
      current = await getVersion();
    } catch {
      return;
    }
    if (typeof current !== "string" || get().current !== null) return;
    const last = recall<string>("version");
    // A first opening is welcomed, not told what is new.
    const news = firstOpening && last === null ? null : newsFor(last, current);
    if (news === null) remember("version", current);
    set({ current, news });
  },

  shown() {
    const { current } = get();
    if (current !== null) remember("version", current);
  },

  dismiss() {
    get().shown();
    set({ news: null });
  },
}));

import { invoke } from "@tauri-apps/api/core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { useAppearance } from "./appearance";
import { COMPACT } from "./compact";
import { useDock } from "./components/Dock";
import { useFinished } from "./components/Finished";
import { useLearn } from "./learn";
import { useNaturalVoices } from "./naturalVoices";
import { useNews } from "./news";
import { notesInitialState, useNotes } from "./notes";
import { addDays, forgetPlans } from "./plans";
import { localDate } from "./progress";
import { useReminder } from "./reminder";
import { useSettings } from "./settings";
import { initialState, useReader } from "./store";
import { studyInitialState, useStudy } from "./study";
import { syncInitialState, useSync } from "./sync";
import { useOpened } from "./today";
import type {
  Book,
  ByHeart,
  Chapter,
  Colour,
  FollowedPlan,
  ModuleInfo,
  Note,
  NoteDraft,
  Passage,
  Prayer,
  ReadingPlan,
  SearchResults,
  Theme,
} from "./types";
import { updatesInitialState, useUpdates } from "./updates";
import { useWelcome } from "./welcome";
import { MAIN, useWorkspace, workspaceInitialState } from "./workspace/store";
import { tabsOf } from "./workspace/tree";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/app", () => ({ getVersion: async () => "0.3.23" }));
// The season of the church's year is the test's to say, not the day's the tests run on.
const season = vi.hoisted(() => ({ on: null as import("./seasons").SeasonDay | null }));
vi.mock("./seasons", async (original) => ({
  ...(await original<typeof import("./seasons")>()),
  seasonOn: () => season.on,
}));

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i);

const info: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};

const swedish: ModuleInfo = {
  id: "swe1917",
  name: "Svenska 1917",
  abbreviation: "SV1917",
  language: "sv",
  license: "Public Domain",
  source: null,
};

const swedishBooks: Book[] = [
  { code: "GEN", name: "Första Moseboken", group: "old_testament", chapters: range(1, 50) },
  { code: "JHN", name: "Johannes", group: "new_testament", chapters: range(1, 21) },
];

const swedishChapters: Record<string, Chapter> = {
  "JHN 1": {
    book: "JHN",
    chapter: 1,
    verses: [{ number: 1, nodes: [{ break: "paragraph" }, { text: "I begynnelsen var Ordet." }] }],
  },
  "JHN 2": {
    book: "JHN",
    chapter: 2,
    verses: [{ number: 1, nodes: [{ text: "Och på tredje dagen var ett bröllop." }] }],
  },
};

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: range(1, 50) },
  { code: "LUK", name: "Luke", group: "new_testament", chapters: range(1, 24) },
  { code: "JHN", name: "John", group: "new_testament", chapters: range(1, 21) },
  { code: "TOB", name: "Tobit", group: "deuterocanon", chapters: range(1, 14) },
];

const chapters: Record<string, Chapter> = {
  "JHN 1": {
    book: "JHN",
    chapter: 1,
    verses: [
      {
        number: 1,
        nodes: [
          { break: "paragraph" },
          { text: "In", strong: ["G1722"] },
          { text: " the beginning was the Word." },
        ],
      },
      {
        number: 2,
        nodes: [
          { text: "The same " },
          { text: "was", marks: ["added"] },
          { text: " in the beginning with God." },
          { note: "Or, from the first." },
        ],
      },
    ],
  },
  "JHN 2": {
    book: "JHN",
    chapter: 2,
    verses: [
      { number: 1, nodes: [{ text: "And the third day there was a marriage." }] },
      {
        number: 7,
        nodes: [
          { text: "Jesus saith unto them, " },
          { text: "Fill the waterpots with water.", marks: ["words_of_jesus"] },
        ],
      },
    ],
  },
};

/** What a search for "beginning" finds in the verses above. */
function beginning(offset: number, limit: number): SearchResults {
  const verses = [
    {
      book: "JHN",
      chapter: 1,
      verse: 1,
      segments: [{ text: "In the " }, { text: "beginning", hit: true }, { text: " was the Word." }],
    },
    {
      book: "JHN",
      chapter: 1,
      verse: 2,
      segments: [
        { text: "The same " },
        { text: "was", marks: ["added" as const] },
        { text: " in the " },
        { text: "beginning", hit: true },
        { text: " with God." },
      ],
    },
  ];
  return {
    total: 2,
    books: [{ book: "JHN", count: 2 }],
    verses: verses.slice(offset, offset + limit),
  };
}

const nothing: SearchResults = { total: 0, books: [], verses: [] };

/**
 * Plans as the core would make them, but small: the Gospels are John, two chapters a day, and
 * the Bible in a year is every chapter of the 66 books, four a day.
 */
function plansFor(shelf: readonly Book[], minutes: number | null = null): ReadingPlan[] {
  // For a day of so many minutes, a chapter to every five: the engine counts the words.
  const paced = minutes === null ? null : Math.max(1, Math.round(minutes / 5));
  const inDays = (codes: string[], own: number) => {
    const perDay = paced ?? own;
    const chapters = shelf
      .filter((book) => codes.includes(book.code))
      .flatMap((book) => book.chapters.map((chapter) => ({ book: book.code, chapter })));
    const days = [];
    for (let at = 0; at < chapters.length; at += perDay) {
      days.push(chapters.slice(at, at + perDay));
    }
    return days;
  };
  return [
    { id: "first-steps-30", days: inDays(["JHN"], 1).slice(0, 3) },
    { id: "bible-year-mixed", days: inDays(["GEN", "LUK", "JHN"], 3) },
    { id: "bible-year", days: inDays(["GEN", "LUK", "JHN"], 4) },
    { id: "gospels-30", days: inDays(["JHN"], 2) },
  ];
}

/** A notebook kept in memory, standing in for the one the app keeps in a file. */
let notebook: {
  notes: Note[];
  highlights: Map<string, Colour>;
  /** Chapters read, as `JHN 1`, with when. */
  read: Map<string, number>;
  /** Favourites, as `JHN 3:16`, or `PSA 23:0` for a whole chapter, with when. */
  favourites: Map<string, number>;
  clock: number;
  server: string | null;
  last: number | null;
  /** Notes another device wrote, waiting on the server. */
  elsewhere: Note[];
  /** The reading plan followed. */
  plan: FollowedPlan | null;
  /** The minutes a day may take, once said. */
  minutes: number | null;
  byHeart: ByHeart[];
  prayers: Prayer[];
  learned: { question: string; learned: number }[];
};

const samePassage = (a: Passage, b: Passage) =>
  a.book === b.book &&
  a.chapter === b.chapter &&
  a.verse === b.verse &&
  a.end_verse === b.end_verse;

/** The local date `days` after `date`. */
const daysAfter = (date: string, days: number) => {
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() + days);
  return localDate(day.getTime());
};

const KEY = "7K3Q-M2XD-0W3G-E1R7-0W3G-E1R7-0W3G-E1R7";
const syncStatus = () => ({ server: notebook.server, last: notebook.last, unsent: 0 });

function notebookCommand(
  command: string,
  args: Record<string, unknown>,
): { value: unknown } | undefined {
  switch (command) {
    case "chapter_notes": {
      const { book, chapter } = args as { book: string; chapter: number };
      const notes = notebook.notes.filter(
        (note) =>
          note.passage?.book === book &&
          note.passage.chapter <= chapter &&
          note.passage.end_chapter >= chapter,
      );
      const highlights = [...notebook.highlights]
        .filter(([key]) => key.startsWith(`${book} ${chapter}:`))
        .map(([key, colour]) => ({ verse: Number(key.split(":")[1]), colour }));
      const starred = [...notebook.favourites.keys()].filter((key) =>
        key.startsWith(`${book} ${chapter}:`),
      );
      const marks = {
        read: notebook.read.has(`${book} ${chapter}`),
        favourite: starred.includes(`${book} ${chapter}:0`),
        favourite_verses: starred
          .map((key) => Number(key.split(":")[1]))
          .filter((verse) => verse > 0)
          .sort((a, b) => a - b),
      };
      return { value: { notes, highlights, marks } };
    }
    case "set_read": {
      const { book, chapter, read } = args as { book: string; chapter: number; read: boolean };
      // A real time: the home screen counts days of reading by the date.
      if (read) notebook.read.set(`${book} ${chapter}`, Date.now());
      else notebook.read.delete(`${book} ${chapter}`);
      return { value: null };
    }
    case "watched_chapters":
      return { value: [] };
    case "set_learned": {
      const { question, learned } = args as { question: string; learned: boolean };
      notebook.learned = notebook.learned.filter((entry) => entry.question !== question);
      if (learned) notebook.learned.unshift({ question, learned: Date.now() });
      return { value: null };
    }
    case "learned_questions":
      return { value: notebook.learned };
    case "read_chapters":
      return {
        value: [...notebook.read]
          .map(([key, read]) => {
            const [book, chapter] = key.split(" ");
            return { book, chapter: Number(chapter), read };
          })
          .sort((a, b) => b.read - a.read),
      };
    case "set_favourite": {
      const { book, chapter, from, to, favourite } = args as {
        book: string;
        chapter: number;
        from: number | null;
        to: number | null;
        favourite: boolean;
      };
      const verses = from === null ? [0] : [];
      if (from !== null) for (let verse = from; verse <= (to ?? from); verse++) verses.push(verse);
      for (const verse of verses) {
        if (favourite) notebook.favourites.set(`${book} ${chapter}:${verse}`, ++notebook.clock);
        else notebook.favourites.delete(`${book} ${chapter}:${verse}`);
      }
      return { value: null };
    }
    case "favourites":
      return {
        value: [...notebook.favourites]
          .map(([key, added]) => {
            const [place = "", verse] = key.split(":");
            const [book, chapter] = place.split(" ");
            return {
              book,
              chapter: Number(chapter),
              verse: verse === "0" ? null : Number(verse),
              added,
            };
          })
          .sort((a, b) => b.added - a.added),
      };
    case "followed_plan":
      return { value: notebook.plan };
    case "start_plan": {
      const { plan, start } = args as { plan: string; start: string };
      const since = notebook.plan?.plan === plan ? notebook.plan.since : null;
      notebook.plan = { plan, start, updated: ++notebook.clock, since };
      return { value: null };
    }
    case "restart_plan": {
      const { plan, start } = args as { plan: string; start: string };
      // A real time, as chapters are marked read with one.
      notebook.plan = { plan, start, updated: ++notebook.clock, since: Date.now() };
      return { value: null };
    }
    case "stop_plan":
      notebook.plan = null;
      return { value: null };
    case "day_minutes":
      return { value: notebook.minutes };
    case "set_day_minutes": {
      const { minutes, start } = args as { minutes: number | null; start: string | null };
      notebook.minutes = minutes;
      if (notebook.plan !== null && start !== null) notebook.plan = { ...notebook.plan, start };
      return { value: null };
    }
    case "sync_status":
      return { value: syncStatus() };
    case "sync_key":
      return { value: notebook.server === null ? null : KEY };
    case "start_sync": {
      const { server } = args as { server: string };
      if (!server.includes(".")) throw "No Sinai sync server answered at that address.";
      notebook.server = `https://${server}`;
      return { value: syncStatus() };
    }
    case "stop_sync":
      notebook.server = null;
      return { value: syncStatus() };
    case "delete_synced":
      if (notebook.server === "https://down.example") throw "The sync server could not be reached.";
      notebook.server = null;
      return { value: syncStatus() };
    case "sync_now": {
      const changed = notebook.elsewhere.length;
      notebook.notes.push(...notebook.elsewhere);
      notebook.elsewhere = [];
      notebook.last = Date.now();
      return { value: { report: { received: changed, changed, sent: 0 }, status: syncStatus() } };
    }
    case "list_notes":
      return { value: [...notebook.notes].sort((a, b) => b.updated - a.updated) };
    case "save_note": {
      const { draft } = args as { draft: NoteDraft };
      const now = ++notebook.clock;
      const old = notebook.notes.find((note) => note.id === draft.id);
      const note: Note = {
        id: draft.id ?? `note-${now}`,
        title: draft.title,
        body: draft.body,
        passage: draft.passage,
        created: old?.created ?? now,
        updated: now,
      };
      notebook.notes = [...notebook.notes.filter((other) => other.id !== note.id), note];
      return { value: note };
    }
    case "delete_note":
      notebook.notes = notebook.notes.filter((note) => note.id !== args.id);
      return { value: null };
    case "set_highlight": {
      const { book, chapter, from, to, colour } = args as {
        book: string;
        chapter: number;
        from: number;
        to: number;
        colour: Colour | null;
      };
      for (let verse = from; verse <= to; verse++) {
        if (colour === null) notebook.highlights.delete(`${book} ${chapter}:${verse}`);
        else notebook.highlights.set(`${book} ${chapter}:${verse}`, colour);
      }
      return { value: null };
    }
    case "highlighted":
      return {
        value: [...notebook.highlights].map(([key, colour], index) => {
          const [place = "", verse] = key.split(":");
          const [book, chapter] = place.split(" ");
          // Made today, each a moment after the one before.
          return {
            book,
            chapter: Number(chapter),
            verse: Number(verse),
            colour,
            marked: Date.now() + index,
          };
        }),
      };
    case "by_heart":
      return { value: notebook.byHeart };
    case "add_by_heart": {
      const { passage, today } = args as { passage: Passage; today: string };
      const old = notebook.byHeart.find((verse) => samePassage(verse.passage, passage));
      if (old === undefined) {
        const now = ++notebook.clock;
        notebook.byHeart.push({
          passage,
          added: now,
          step: 0,
          due: today,
          gone_over: [],
          updated: now,
        });
      } else if (old.due === null) old.due = today;
      return { value: null };
    }
    case "go_over": {
      const { passage, how, today } = args as { passage: Passage; how: string; today: string };
      const verse = notebook.byHeart.find((found) => samePassage(found.passage, passage));
      if (verse === undefined) throw "not learnt by heart";
      // The core's gaps, cut short: knowing it goes a step on, a miss back to tomorrow.
      verse.step = how === "knew" ? verse.step + 1 : how === "nearly" ? verse.step : 0;
      verse.due = daysAfter(today, how === "knew" ? 2 : 1);
      verse.gone_over.push(Date.now());
      return { value: verse };
    }
    case "remove_by_heart": {
      const { passage } = args as { passage: Passage };
      const verse = notebook.byHeart.find((found) => samePassage(found.passage, passage));
      if (verse !== undefined) verse.due = null;
      return { value: null };
    }
    case "prayers":
      return { value: [...notebook.prayers].sort((a, b) => b.created - a.created) };
    case "add_prayer": {
      const { body, passage } = args as { body: string; passage: Passage | null };
      const now = ++notebook.clock;
      const prayer = {
        id: `prayer-${now}`,
        body,
        passage,
        created: now,
        answered: null,
        updated: now,
      };
      notebook.prayers.push(prayer);
      return { value: prayer };
    }
    case "set_answered": {
      const { id, answered } = args as { id: string; answered: boolean };
      const prayer = notebook.prayers.find((found) => found.id === id);
      if (prayer !== undefined) prayer.answered = answered ? ++notebook.clock : null;
      return { value: null };
    }
    case "change_prayer": {
      const { id, body, passage, answered } = args as Omit<Prayer, "created" | "updated">;
      const updated = ++notebook.clock;
      // One taken off is put back: its id says when it was added.
      const created = Number(id.slice("prayer-".length));
      notebook.prayers = [
        ...notebook.prayers.filter((prayer) => prayer.id !== id),
        { id, body, passage, created, answered, updated },
      ];
      return { value: null };
    }
    case "remove_prayer":
      notebook.prayers = notebook.prayers.filter((prayer) => prayer.id !== args.id);
      return { value: null };
    default:
      return undefined;
  }
}

const mockedInvoke = vi.mocked(invoke);

/** One of the places across the top of the window. */
const place = (name: string) =>
  within(screen.getByRole("navigation", { name: "Places" })).getByRole("button", { name });

/** A theme of the topical index, two of its passages in the chapters above. */
const marriage: Theme = {
  name: "Marriage",
  lines: [
    {
      heading: true,
      words: [{ text: "At Cana" }],
      passages: [{ book: "JHN", chapter: 2, verse: 1, end_chapter: 2, end_verse: 1 }],
    },
    {
      heading: false,
      words: [{ text: "Of the Word" }],
      passages: [{ book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 5 }],
    },
  ],
  best: [
    { book: "JHN", chapter: 2, verse: 1, end_chapter: 2, end_verse: 1 },
    { book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 5 },
  ],
};

/** A theme that is only a way to another. */
const wedlock: Theme = {
  name: "Wedlock",
  lines: [
    {
      heading: true,
      words: [{ text: "See " }, { text: "Marriage", topic: "Marriage" }],
      passages: [],
    },
  ],
  best: [],
};

function serveModule({
  translations = [info],
  themes = ["Marriage", "Wedlock"],
}: {
  translations?: ModuleInfo[];
  /** The names of the topical index. Any but Wedlock has Marriage's lines and passages. */
  themes?: string[];
} = {}) {
  let reading = translations[0] ?? info;
  mockedInvoke.mockImplementation(async (command, args) => {
    const inSwedish = reading.id === swedish.id;
    if (command === "list_modules") return translations;
    if (command === "module_info") return reading;
    if (command === "use_module") {
      const { id } = args as { id: string };
      const found = translations.find((translation) => translation.id === id);
      if (found === undefined) throw `There is no module ${id}.`;
      reading = found;
      return found;
    }
    // A pane of the workspace may name a translation other than the one being read.
    const named = (args as { module?: string } | undefined)?.module;
    const swedishHere = named === undefined ? inSwedish : named === swedish.id;
    if (command === "list_books") return swedishHere ? swedishBooks : books;
    if (command === "reading_plans") {
      const minutes = (args as { minutes?: number } | undefined)?.minutes ?? null;
      return plansFor(inSwedish ? swedishBooks : books, minutes);
    }
    if (command === "get_chapter") {
      const { book, chapter } = args as { book: string; chapter: number };
      const found = (swedishHere ? swedishChapters : chapters)[`${book} ${chapter}`];
      if (found === undefined) throw `${book} ${chapter} is not in this module`;
      return found;
    }
    if (command === "theme_names") {
      const nave = { ...info, id: "nave", name: "Nave's Topical Bible" };
      return { info: nave, names: themes, groups: [] };
    }
    if (command === "theme") {
      const { name } = args as { name: string };
      if (!themes.includes(name)) return null;
      return name === "Wedlock" ? wedlock : { ...marriage, name };
    }
    if (command === "chapter_themes") return [];
    if (command === "search") {
      const { query, offset, limit } = args as { query: string; offset: number; limit: number };
      if (query === "begining") return { ...nothing, suggestion: "beginning" };
      return query.toLowerCase().includes("beginning") ? beginning(offset, limit) : nothing;
    }
    const answer = notebookCommand(command, args as Record<string, unknown>);
    if (answer !== undefined) return answer.value;
    throw `unknown command ${command}`;
  });
}

describe("App", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
    season.on = null;
    useAppearance.getState().set({
      theme: "system",
      look: "inset",
      layout: "verses",
      width: "medium",
      wordsOfJesus: "red",
      headings: "shown",
      grain: "on",
      streak: "shown",
      moment: "on",
    });
    // Back to one pane with nothing remembered. A change of lead remembers its place, so the
    // storage is cleared after it too.
    localStorage.clear();
    useWorkspace.setState(workspaceInitialState());
    localStorage.clear();
    // Most tests start in the text; those about the home screen start there themselves.
    useReader.setState({ ...initialState, page: { kind: "text" } });
    useNotes.setState(notesInitialState);
    useOpened.setState({ opened: {} });
    useLearn.setState({ question: null, verse: null });
    // A reader who has been welcomed, with nothing new to be told.
    useWelcome.setState({ seen: true, newcomer: null, first: "read" });
    useNews.setState({ news: null, current: null });
    useStudy.setState(studyInitialState);
    useSync.setState(syncInitialState);
    useSettings.setState({ open: false, page: null });
    useUpdates.setState(updatesInitialState);
    useDock.setState({ sheet: null, folded: false, progress: 0 });
    forgetPlans();
    notebook = {
      notes: [],
      highlights: new Map(),
      read: new Map(),
      learned: [],
      favourites: new Map(),
      clock: 1000,
      server: null,
      last: null,
      elsewhere: [],
      plan: null,
      minutes: null,
      byHeart: [],
      prayers: [],
    };
  });

  it("opens on John 1 with the text, its marks and the book list", async () => {
    serveModule();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
    expect(screen.getByTitle("King James Version")).toHaveTextContent("KJV");
    // The heading is there before the chapter's words are.
    expect(await screen.findByText("In")).toHaveAttribute("data-strong", "G1722");
    expect(screen.getByText("was")).toHaveClass("mark-added");
    expect(screen.getByRole("button", { name: "Note: Or, from the first." })).toHaveClass(
      "footnote",
    );
    expect(mockedInvoke).toHaveBeenCalledWith("get_chapter", {
      book: "JHN",
      chapter: 1,
      module: "kjv",
    });

    const sidebar = screen.getByRole("navigation", { name: "Books" });
    expect(within(sidebar).getByText("Genesis")).toBeInTheDocument();
    // The Apocrypha starts collapsed.
    expect(within(sidebar).queryByText("Tobit")).not.toBeInTheDocument();
    expect(within(sidebar).getByRole("button", { name: "John 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("keeps the ready-made page's colour and place until the app shows the text", async () => {
    serveModule();
    const { style } = document.documentElement;
    style.setProperty("--accent-h", "305");
    const ahead = document.createElement("div");
    ahead.id = "ahead";
    document.body.append(ahead);
    ahead.scrollTop = 300;
    render(<App />);
    expect(ahead).toBeInTheDocument();
    expect(style.getPropertyValue("--accent-h")).toBe("305");
    // John's colour, once the page is gone.
    await waitFor(() => expect(ahead).not.toBeInTheDocument());
    await waitFor(() => expect(style.getPropertyValue("--accent-h")).toBe("258"));
    // The text was there by then, as far down as the reader had scrolled.
    const text = document.querySelector(".chapter-enter-late");
    expect(text).toHaveTextContent("In the beginning");
    expect(text?.closest(".scroller")?.scrollTop).toBe(300);
  });

  it("moves to the next chapter and offers the previous book's last chapter", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole("button", { name: "Previous chapter: Luke 24" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next chapter: John 2" }));

    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
    expect(await screen.findByText("And the third day there was a marriage.")).toBeInTheDocument();
  });

  it("jumps to a typed place from the palette and remembers it for next time", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "John 1" });

    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox", { name: "Place or words" }), "jn 2");
    expect(screen.getByRole("option", { name: /John 2/ })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await screen.findByText("And the third day there was a marriage.");
    expect(localStorage.getItem("bible.location")).toBe('{"book":"JHN","chapter":2}');
  });

  it("goes to a verse in the open chapter without loading it again, and marks it", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox", { name: "Place or words" }), "jn 1:2");
    expect(screen.getByRole("option", { name: /John 1:2/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.keyboard("{Enter}");

    const verse = screen.getByText("The same").closest(".verse");
    expect(verse).toHaveAttribute("data-focus");
    expect(screen.getByText("In").closest(".verse")).not.toHaveAttribute("data-focus");
    const loads = mockedInvoke.mock.calls.filter(([command]) => command === "get_chapter");
    expect(loads).toHaveLength(1);
    // Where the reader is stays a chapter: the verse is not remembered as part of it.
    expect(localStorage.getItem("bible.location")).toBe('{"book":"JHN","chapter":1}');
  });

  it("searches for words from the palette and lists what was found in the sidebar", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox", { name: "Place or words" }), "beginning");
    const row = screen.getByRole("option", { name: /Search for “beginning”/ });
    expect(row).toHaveAttribute("aria-selected", "true");
    expect(await within(row).findByText("2 verses")).toBeInTheDocument();
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search the Bible" })).toHaveValue("beginning");
    expect(await screen.findByText("2 verses in 1 book")).toBeInTheDocument();
    const found = screen.getByRole("button", { name: "John 1:2" });
    expect(within(found).getByText("beginning").closest("mark")).not.toBeNull();
    expect(within(found).getByText("was")).toHaveClass("mark-added");

    await user.click(found);
    expect(found).toHaveAttribute("aria-current", "true");
    const page = screen.getByRole("main");
    expect(within(page).getByText("The same").closest(".verse")).toHaveAttribute("data-focus");

    // Escape clears the search, then closes it and brings the books back.
    await user.click(screen.getByRole("searchbox", { name: "Search the Bible" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("searchbox", { name: "Search the Bible" })).toHaveValue("");
    expect(screen.getByText("Words that start with love")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("navigation", { name: "Books" })).toBeInTheDocument();
  });

  it("opens the search with its own shortcut and searches as the reader types", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    const field = screen.getByRole("searchbox", { name: "Search the Bible" });
    expect(field).toHaveFocus();
    await user.type(field, "nowhere");
    expect(await screen.findByText("No verses have “nowhere”.")).toBeInTheDocument();
    // Words no verse has and no theme is called by still lead somewhere: the themes.
    await user.click(await screen.findByRole("button", { name: "Open the themes" }));
    expect(await screen.findByLabelText("Find a theme")).toBeInTheDocument();
  });

  it("quotes the theme that the one asked about only points to", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    const field = screen.getByRole("searchbox", { name: "Search the Bible" });
    await user.type(field, "how should I treat wedlock");
    const answer = within(await screen.findByRole("region", { name: "The theme Wedlock" }));
    expect(answer.getByRole("button", { name: "John 2:1" })).toBeInTheDocument();
  });

  it("offers what may have been meant where a search finds nothing", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    const field = screen.getByRole("searchbox", { name: "Search the Bible" });
    await user.type(field, "begining");
    await user.click(await screen.findByRole("button", { name: "beginning" }));
    expect(field).toHaveValue("beginning");
    expect(await screen.findByRole("region", { name: "John" })).toBeInTheDocument();
  });

  it("does not leave the search box at a dead end", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}k{/Control}");
    const field = screen.getByRole("combobox");
    await user.type(field, "john 25");
    const near = await screen.findByRole("option", { name: /There is no John 25/ });

    await user.clear(field);
    await user.type(field, "begining");
    expect(near).not.toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: "Did you mean “beginning”?" }),
    ).toBeInTheDocument();

    // The words of a question that no verse has, with a theme among them.
    await user.clear(field);
    await user.type(field, "how do I handle marriage");
    await user.click(await screen.findByRole("option", { name: /Verses on this theme/ }));
    expect(await screen.findByRole("heading", { name: "Marriage" })).toBeInTheDocument();
  });

  it("answers a question with the verses of its theme, quoted, and opens the whole theme", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    await user.type(
      screen.getByRole("searchbox", { name: "Search the Bible" }),
      "What does the Bible say about marriages?",
    );
    const answer = within(await screen.findByRole("region", { name: "The theme Marriage" }));
    expect(await answer.findByText("And the third day there was a marriage.")).toBeInTheDocument();
    const cut = answer.getByRole("button", { name: "John 1:1\u20135" });
    await waitFor(() => expect(cut).toHaveTextContent(/In the beginning was the Word\..*…$/));

    await user.click(answer.getByRole("button", { name: "All of Marriage, in Themes" }));
    // The themes pane opens at it.
    expect(await screen.findByRole("heading", { name: "Marriage" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All themes" })).toBeInTheDocument();

    await user.click(answer.getByRole("button", { name: "John 2:1" }));
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("highlights the verses picked by their numbers, and takes the highlight away", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    const page = within(screen.getByRole("main"));

    await user.click(page.getByRole("button", { name: "Select verse 1" }));
    await user.keyboard("{Shift>}");
    await user.click(page.getByRole("button", { name: "Select verse 2" }));
    await user.keyboard("{/Shift}");
    const bar = screen.getByRole("toolbar", { name: "Verses 1\u20132" });
    await user.click(within(bar).getByRole("button", { name: "Highlight yellow" }));

    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    expect(page.getByText("In").closest(".verse")).toHaveAttribute("data-highlight", "yellow");
    expect(page.getByText("The same").closest(".verse")).toHaveAttribute(
      "data-highlight",
      "yellow",
    );
    expect(mockedInvoke).toHaveBeenCalledWith("set_highlight", {
      book: "JHN",
      chapter: 1,
      from: 1,
      to: 2,
      colour: "yellow",
    });

    await user.click(page.getByRole("button", { name: "Select verse 2" }));
    const again = screen.getByRole("toolbar", { name: "Verses 2" });
    expect(within(again).getByRole("button", { name: "Highlight yellow" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(within(again).getByRole("button", { name: "Remove highlight" }));
    expect(page.getByText("The same").closest(".verse")).not.toHaveAttribute("data-highlight");
    expect(page.getByText("In").closest(".verse")).toHaveAttribute("data-highlight", "yellow");
  });

  it("writes a note on a verse, marks the verse and lists the note", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    const page = within(screen.getByRole("main"));

    await user.click(page.getByRole("button", { name: "Select verse 2" }));
    await user.click(
      within(screen.getByRole("toolbar", { name: "Verses 2" })).getByRole("button", {
        name: "Note",
      }),
    );
    const panel = within(screen.getByRole("complementary", { name: "Notes" }));
    const field = panel.getByRole("textbox", { name: "Note" });
    expect(field).toHaveFocus();
    expect(panel.getByText("John 1:2")).toBeInTheDocument();
    await user.type(field, "With God from the start.");
    expect(await panel.findByText("Saved", {}, { timeout: 2000 })).toBeInTheDocument();
    await user.click(panel.getByRole("button", { name: "Done" }));

    expect(panel.getByRole("article", { name: "Note on John 1:2" })).toHaveTextContent(
      "With God from the start.",
    );
    expect(await page.findByRole("button", { name: "Your note on verse 2" })).toBeInTheDocument();

    await user.click(panel.getByRole("button", { name: "All notes" }));
    expect(await panel.findByRole("article", { name: "Note on John 1:2" })).toBeInTheDocument();

    // Removing it takes a second, deliberate press.
    await user.click(panel.getByRole("button", { name: "Edit note" }));
    await user.click(panel.getByRole("button", { name: "Delete" }));
    await user.click(panel.getByRole("button", { name: "Delete this note?" }));
    expect(panel.queryByRole("article", { name: "Note on John 1:2" })).not.toBeInTheDocument();
    expect(page.queryByRole("button", { name: "Your note on verse 2" })).not.toBeInTheDocument();
  });

  it("keeps a study note whose references lead to their verses", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.keyboard("{Control>}{Shift>}n{/Shift}{/Control}");
    const panel = within(screen.getByRole("complementary", { name: "Notes" }));
    await user.click(panel.getByRole("button", { name: "New study note" }));
    await user.type(panel.getByRole("textbox", { name: "Title" }), "The Word");
    await user.type(panel.getByRole("textbox", { name: "Note" }), "Compare jn 1:2 with Genesis.");
    await user.click(panel.getByRole("button", { name: "Done" }));

    const card = await panel.findByRole("article", { name: "The Word" });
    await user.click(within(card).getByRole("button", { name: "jn 1:2" }));
    const page = within(screen.getByRole("main"));
    expect(page.getByText("The same").closest(".verse")).toHaveAttribute("data-focus");
  });

  it("offers a newer version on start, and installs it at a press", async () => {
    serveModule();
    const served = mockedInvoke.getMockImplementation();
    mockedInvoke.mockImplementation(async (command, args) => {
      if (command === "updates_here") return true;
      if (command === "check_update") return { version: "0.2.0" };
      if (command === "install_update") return null;
      return served?.(command, args);
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "Update to 0.2.0" }));
    expect(mockedInvoke).toHaveBeenCalledWith("install_update");
  });

  it("sets up sync with a new key and shows the key to write down", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    await user.keyboard("{Control>}{Shift>}n{/Shift}{/Control}");
    const panel = within(screen.getByRole("complementary", { name: "Notes" }));
    expect(await panel.findByText("Only on this device")).toBeInTheDocument();

    await user.click(panel.getByRole("button", { name: /Set up sync/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Settings" }));
    expect(dialog.getByRole("heading", { name: "Sync" })).toBeInTheDocument();
    await user.type(dialog.getByRole("textbox", { name: "Server address" }), "nowhere");
    await user.click(dialog.getByRole("button", { name: "Start syncing" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("No Sinai sync server answered");

    await user.clear(dialog.getByRole("textbox", { name: "Server address" }));
    await user.type(dialog.getByRole("textbox", { name: "Server address" }), "sync.example");
    await user.click(dialog.getByRole("button", { name: "Start syncing" }));
    expect(await dialog.findByText(KEY)).toBeInTheDocument();
    expect(dialog.getByText(/Write this key down/)).toBeInTheDocument();
    expect(await dialog.findByText(/^Synced /)).toBeInTheDocument();

    await user.click(dialog.getByRole("button", { name: "Close settings" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(panel.getByText(/^Synced /)).toBeInTheDocument();
  });

  it("deletes what the sync server keeps, once it is asked twice", async () => {
    serveModule();
    notebook.server = "https://down.example";
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    act(() => useSettings.getState().show("sync"));
    const dialog = within(screen.getByRole("dialog", { name: "Settings" }));

    await user.click(await dialog.findByRole("button", { name: "Delete from the server" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Your notes stay on every device");
    expect(mockedInvoke).not.toHaveBeenCalledWith("delete_synced");

    // A server that cannot be reached has deleted nothing: sync stays on, and says why.
    await user.click(dialog.getByRole("button", { name: "Delete it for good?" }));
    expect(await dialog.findByText("The sync server could not be reached.")).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Turn off sync" })).toBeInTheDocument();

    notebook.server = "https://sync.example";
    await user.click(dialog.getByRole("button", { name: "Delete from the server" }));
    await user.click(dialog.getByRole("button", { name: "Delete it for good?" }));
    expect(await dialog.findByRole("button", { name: "Start syncing" })).toBeInTheDocument();
  });

  it("shows notes that arrive from another device", async () => {
    serveModule();
    notebook.server = "https://sync.example";
    notebook.elsewhere = [
      {
        id: "from-phone",
        title: null,
        body: "Written on the phone",
        passage: { book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 1 },
        created: 5,
        updated: 5,
      },
    ];
    render(<App />);
    await screen.findByText("In");
    const page = within(screen.getByRole("main"));
    expect(await page.findByRole("button", { name: "Your note on verse 1" })).toBeInTheDocument();
  });

  it("opens where the reader stopped last time", async () => {
    localStorage.setItem("bible.location", '{"book":"JHN","chapter":2}');
    serveModule();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("shows a footnote when its marker is pressed", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "Note: Or, from the first." }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Or, from the first.");
  });

  it("lets the reader choose how the text is laid out and how wide it runs", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const word = await screen.findByText("In");
    expect(word.closest(".scripture")).toHaveAttribute("data-layout", "verses");
    expect(word.closest(".verse")?.querySelector(".verse-label")).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "View" }));
    await user.click(screen.getByRole("button", { name: "Paragraphs" }));
    expect(screen.getByText("In").closest(".scripture")).toHaveAttribute(
      "data-layout",
      "paragraphs",
    );

    await user.click(screen.getByRole("button", { name: "Wide" }));
    expect(document.documentElement).toHaveAttribute("data-width", "wide");
    expect(localStorage.getItem("bible.appearance")).toContain('"layout":"paragraphs"');

    // The menu has the few choices made while reading, and leads to the rest.
    await user.click(screen.getByRole("button", { name: /All settings/ }));
    const settings = within(screen.getByRole("dialog", { name: "Settings" }));
    await user.click(settings.getByRole("button", { name: "Appearance" }));
    expect(document.documentElement).toHaveAttribute("data-grain", "on");
    await user.click(settings.getByRole("switch", { name: "Paper grain" }));
    expect(document.documentElement).toHaveAttribute("data-grain", "off");
  });

  it("says what the red means where Jesus speaks, and can set his words like the rest", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText("In");
    expect(screen.queryByText(/are in red/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next chapter: John 2" }));
    const words = await screen.findByText("Fill the waterpots with water.");
    expect(words).toHaveClass("mark-words-of-jesus");
    expect(screen.getByText(/are in red/)).toHaveTextContent("The words of Jesus are in red.");

    await user.keyboard("{Control>},{/Control}");
    await user.click(screen.getByRole("switch", { name: "Words of Jesus in red" }));
    expect(document.documentElement).toHaveAttribute("data-words-of-jesus", "plain");
    expect(screen.queryByText(/are in red/)).not.toBeInTheDocument();
    expect(localStorage.getItem("bible.appearance")).toContain('"wordsOfJesus":"plain"');
  });

  it("switches to another translation at the same place, and keeps it for next time", async () => {
    serveModule({ translations: [info, swedish] });
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { level: 1, name: "John 1" });
    await user.click(screen.getByRole("button", { name: "Translation: King James Version" }));
    await user.click(screen.getByRole("button", { name: /Svenska 1917/ }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Johannes 1" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("I begynnelsen var Ordet.")).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveAttribute("lang", "sv");
    expect(localStorage.getItem("bible.translation")).toBe('"swe1917"');
  });

  it("opens in the translation chosen last time", async () => {
    localStorage.setItem("bible.translation", '"swe1917"');
    serveModule({ translations: [info, swedish] });
    render(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Johannes 1" }),
    ).toBeInTheDocument();
    expect(mockedInvoke).toHaveBeenCalledWith("use_module", { id: "swe1917" });
  });

  it("opens on the home screen, with the way back to where the reader stopped", async () => {
    useReader.setState({ page: { kind: "home" } });
    localStorage.setItem("bible.location", JSON.stringify({ book: "JHN", chapter: 2 }));
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const row = await screen.findByRole("button", { name: "Read: John 2" });
    expect(screen.getByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
    // Nothing is done yet, and nothing is said of it but what keeps the day: no row of days.
    expect(
      screen.getByText(
        "A chapter read, heard or watched keeps the day, and so do verses gone over by heart.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "0 of the last 7 days read" })).toBeInTheDocument();
    expect(screen.queryByText(/in a row|Longest/)).not.toBeInTheDocument();

    await user.click(row);
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("goes between the places across the top, which the pane's tabs do not repeat", async () => {
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("heading", { level: 1, name: "Today" });
    expect(place("Today")).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("tab", { name: "Today" })).not.toBeInTheDocument();

    await user.click(place("Watch"));
    expect(await screen.findByRole("heading", { level: 1, name: "Watch" })).toBeInTheDocument();
    expect(place("Watch")).toHaveAttribute("aria-current", "page");
    // No natural voice can be had here, as on the web: there is no film, and no way to the
    // voices that would lead nowhere. A chapter can still be heard.
    expect(screen.getByText(/as a film in the Sinai app/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Voices" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Listen: John 1" })).toBeInTheDocument();
    // Where one is offered and not here yet, what is missing has a way to it: the voices are
    // among the settings.
    const voice = { id: "en", language: "en", name: "Natural", size: 1 };
    act(() =>
      useNaturalVoices.setState({
        packs: [{ ...voice, installed: false, usable: true, downloading: false }],
      }),
    );
    expect(screen.getByText(/once one of Sinai’s natural voices is here/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Voices" }));
    const settings = within(screen.getByRole("dialog", { name: "Settings" }));
    expect(settings.getByRole("heading", { name: "Read aloud" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    act(() => useNaturalVoices.setState({ packs: [] }));

    await user.click(place("Plans"));
    expect(await screen.findByRole("region", { name: "Reading plans" })).toBeInTheDocument();
    // Nothing is read: Stats asks the reader in, with no page of noughts.
    await user.click(place("Stats"));
    expect(await screen.findByRole("heading", { level: 1, name: "Stats" })).toBeInTheDocument();
    expect(screen.getByText("Nothing to count yet.")).toBeInTheDocument();
    expect(screen.queryByText(/chapters read$/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Read John 1" }));
    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
    await user.click(place("Yours"));
    expect(await screen.findByRole("heading", { level: 1, name: "Yours" })).toBeInTheDocument();

    // The palette knows them too.
    await user.keyboard("{Control>}k{/Control}");
    await user.click(await screen.findByRole("option", { name: "Plans" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Plans" })).toBeInTheDocument();

    await user.click(place("Read"));
    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
    expect(place("Read")).toHaveAttribute("aria-current", "page");
  });

  it("asks a reader in who has made nothing, with a way to what fills each place", async () => {
    useReader.setState({ page: { kind: "home", place: "yours" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    // Nothing starred: the way is to the text, where a star is given.
    const favourites = within(await screen.findByRole("region", { name: "Favourites" }));
    expect(favourites.getByText(/you star while reading is kept here/)).toBeInTheDocument();
    expect(favourites.getByRole("button", { name: "Read John 1" })).toBeInTheDocument();

    // Nothing highlighted: the way is to the text as well.
    const highlights = within(await screen.findByRole("region", { name: "Highlights" }));
    expect(highlights.getByText(/you highlight while reading is kept here/)).toBeInTheDocument();
    expect(highlights.getByRole("button", { name: "Read John 1" })).toBeInTheDocument();

    // Nothing written: one press starts a note.
    const notes = within(screen.getByRole("region", { name: "Recent notes" }));
    await user.click(notes.getByRole("button", { name: "Write a note" }));
    const panel = within(await screen.findByRole("complementary", { name: "Notes" }));
    expect(panel.getByRole("textbox", { name: "Note" })).toBeInTheDocument();

    // Nothing read: Recall says what will stand there, and where to begin.
    await user.click(place("Explore"));
    const recall = within(await screen.findByRole("region", { name: "Recall" }));
    await user.click(recall.getByRole("button", { name: "Read John 1" }));
    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
  });

  it("ticks the verse for today once it is opened, though only a chapter keeps the day", async () => {
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const verse = await screen.findByRole("button", { name: /^Verse for today: / });
    expect(verse).toHaveAttribute("aria-expanded", "false");
    await user.click(verse);
    expect(verse).toHaveAttribute("aria-expanded", "true");
    expect(verse).toHaveAccessibleName(/, done$/);
    expect(screen.getByRole("button", { name: "Picture" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "1 of 2 done. A chapter read, heard or watched keeps the day, and so do verses gone over by heart.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "0 of the last 7 days read" })).toBeInTheDocument();
    // It is kept on this device, for the day.
    expect(localStorage.getItem("bible.today")).toContain(localDate(Date.now()));
  });

  it("brings back a favourite from an earlier day, and goes to it", async () => {
    useReader.setState({ page: { kind: "home" } });
    notebook.favourites.set("JHN 1:1", Date.now() - 3 * 24 * 60 * 60 * 1000);
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const own = await screen.findByRole("button", { name: "Your favourite: John 1:1" });
    expect(own).toHaveTextContent(/^Starred .+ · 1 min/);
    expect(await within(own).findByText("In the beginning was the Word.")).toBeInTheDocument();
    await user.click(own);
    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();

    await user.click(place("Today"));
    expect(
      await screen.findByRole("button", { name: "Your favourite: John 1:1, done" }),
    ).toBeInTheDocument();
  });

  it("marks a chapter read at its end, and counts it at home", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    expect(
      screen.getByRole("button", { name: "John 1 is read. Mark it as not read" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(mockedInvoke).toHaveBeenCalledWith("set_read", { book: "JHN", chapter: 1, read: true });

    await user.click(place("Today"));
    // The reading is done for today, and the row leads on to the next chapter.
    const row = await screen.findByRole("button", { name: "Read: John 1, done" });
    expect(row).toHaveTextContent("Read today. John 2 is next.");
    // The day is kept: a row of days has begun.
    expect(screen.getByRole("img", { name: "1 of the last 7 days read" })).toBeInTheDocument();
    expect((await screen.findByText("day")).previousSibling).toHaveTextContent("1");
    await user.click(row);
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();

    await user.click(place("Stats"));
    expect((await screen.findByText("of 109 chapters read")).previousSibling).toHaveTextContent(
      "1",
    );
    expect(screen.getByText("day in a row").previousSibling).toHaveTextContent("1");
  });

  it("lets the moment wait for a key when the chapter was marked from the keyboard", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    // Enter on the mark: the card comes, takes no focus, and is told to wait.
    const mark = screen.getByRole("button", { name: "Mark John 1 as read" });
    mark.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByText("John 1 read")).toBeInTheDocument();
    expect(useFinished.getState().given?.keys).toBe(true);
    expect(mark).toHaveFocus();
    // Tab goes on towards it, and Escape sends it away.
    await user.tab();
    expect(screen.getByText("John 1 read")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("John 1 read")).toBeNull());

    // A pointer's press is as it was.
    await user.click(screen.getByRole("button", { name: "John 1 is read. Mark it as not read" }));
    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    expect(screen.getByText("John 1 read")).toBeInTheDocument();
    expect(useFinished.getState().given?.keys).toBe(false);
  });

  it("gives a chapter marked read its moment, and none to one unmarked or with it turned off", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    expect(screen.getByText("John 1 read")).toBeInTheDocument();
    expect(screen.getByText(/of 21 in John/)).toBeInTheDocument();
    expect(screen.getByText("Day one")).toBeInTheDocument();
    // Its milestone, with the print pressed in beside it, and the next one named.
    expect(screen.getByText("The first chapter")).toBeInTheDocument();
    expect(screen.getByText("Every reading starts with one.")).toBeInTheDocument();
    expect(screen.getByText(/^Next milestone: /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next: John 2" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "John 1 is read. Mark it as not read" }));
    expect(screen.queryByText(/of 21 in John/)).toBeNull();
    expect(await screen.findByText("0 of 21 read in John")).toBeInTheDocument();

    act(() => useAppearance.getState().set({ moment: "off" }));
    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    expect(screen.queryByText("Every reading starts with one.")).toBeNull();
    expect(await screen.findByText("1 of 21 read in John")).toBeInTheDocument();
  });

  it("offers to keep a line of a finished chapter, as a favourite that Yours lists", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    const kept = () =>
      mockedInvoke.mock.calls
        .filter(([command]) => command === "set_favourite")
        .map(([, to]) => to);

    // The moment offers it, and gives way to the chapter's verses.
    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    await user.click(screen.getByRole("button", { name: "Keep a line" }));
    expect(screen.queryByText("John 1 read")).toBeNull();
    const lines = within(await screen.findByRole("dialog", { name: "A line to keep" }));
    expect(lines.getByRole("heading", { name: "Keep a line from John 1" })).toBeInTheDocument();
    // As it is written, whatever stands between its words on the page.
    await user.click(
      await lines.findByRole("button", { name: "1 In the beginning was the Word." }),
    );
    expect(screen.queryByRole("dialog", { name: "A line to keep" })).toBeNull();
    const verse = { book: "JHN", chapter: 1, from: 1, to: 1 };
    expect(kept()).toEqual([{ ...verse, favourite: true }]);

    // It is said, and can be taken back.
    expect(screen.getByText("John 1:1 kept among your favourites")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(kept().at(-1)).toEqual({ ...verse, favourite: false });
    expect(screen.queryByText("John 1:1 kept among your favourites")).toBeNull();

    // Passed over, nothing is kept and nothing is asked again; one kept before is left as it is.
    await user.click(screen.getByRole("button", { name: "John 1 is read. Mark it as not read" }));
    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    await user.click(screen.getByRole("button", { name: "Keep a line" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "A line to keep" })).toBeNull();
    expect(kept()).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "John 1 is read. Mark it as not read" }));
    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    await user.click(screen.getByRole("button", { name: "Keep a line" }));
    await user.click(await screen.findByRole("button", { name: /^1 In the beginning/ }));
    await user.click(place("Yours"));
    const favourites = within(await screen.findByRole("region", { name: "Favourites" }));
    expect(favourites.getByText("John 1:1")).toBeInTheDocument();

    // A favourite already says so in the list, and a press on it changes nothing.
    await user.click(place("Read"));
    await user.click(
      await screen.findByRole("button", { name: "John 1 is read. Mark it as not read" }),
    );
    await user.click(screen.getByRole("button", { name: "Mark John 1 as read" }));
    await user.click(screen.getByRole("button", { name: "Keep a line" }));
    await user.click(
      await screen.findByRole("button", { name: /^1 In the beginning.*A favourite already$/ }),
    );
    expect(screen.queryByRole("dialog", { name: "A line to keep" })).toBeNull();
    expect(kept()).toHaveLength(3);
  });

  it("brings the study tools out on Explore, with what each has for today", async () => {
    useReader.setState({ page: { kind: "home", place: "explore" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Explore" })).toBeInTheDocument();
    expect(place("Explore")).toHaveAttribute("aria-current", "page");
    for (const tool of ["Themes", "People and places", "Map", "Recall", "Hebrew and Greek"]) {
      expect(screen.getByRole("heading", { level: 2, name: tool })).toBeInTheDocument();
    }
    // Nothing is read yet, so Recall says what will stand there.
    expect(screen.getByText(/^A question at a time on what you have read/)).toBeInTheDocument();

    // The day's theme is one of the themes there are, and opens in the themes themselves.
    // The picks are looked up one after another, so they are given time when the tests are many.
    const slow = { timeout: 5000 };
    await user.click(
      await screen.findByRole("button", { name: /(Marriage|Wedlock).*Today’s theme/ }, slow),
    );
    // The themes open beside the page and read their index first, so its field is waited for.
    await screen.findByLabelText("Find a theme", {}, slow);
    // On some days the theme is one that only leads to another, and that one is drawn anew: the
    // way back is asked for again each time, since the one found first may be gone by then.
    await waitFor(
      () => expect(screen.getByRole("button", { name: "All themes" })).toBeInTheDocument(),
      slow,
    );
    // A tool with nothing for today still opens.
    await user.click(screen.getByRole("button", { name: "Open people and places" }));
    expect(
      await screen.findByRole("region", { name: "People and places in this chapter" }, slow),
    ).toBeInTheDocument();
  });

  it("answers a question on a page of its own on Learn, and remembers that it was read", async () => {
    useReader.setState({ page: { kind: "home", place: "learn" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const list = within(await screen.findByRole("region", { name: /^Begin here/ }));
    await user.click(list.getByRole("button", { name: /What is hell\?.*\smin$/ }));
    // The page stands in the place of the list, each way of understanding it with its verse.
    const title = { level: 1, name: "What is hell?" };
    expect(await screen.findByRole("heading", title)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /^Begin here/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Being cut off from God" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Genesis 37:35/ })).toBeInTheDocument();
    // This Bible has no Matthew, so nothing leads there.
    expect(screen.queryByRole("button", { name: /25:46/ })).toBeNull();
    // A video is a link out, and nothing of it is loaded here.
    expect(screen.getByRole("link", { name: /on YouTube/ })).toHaveAttribute("target", "_blank");

    // From another place of the window the page is found as it was left.
    await user.click(place("Yours"));
    await user.click(place("Learn"));
    expect(await screen.findByRole("heading", title)).toBeInTheDocument();

    // Read, on to the next question, and back to the list, which has it ticked.
    await user.click(screen.getByRole("button", { name: "Mark as read" }));
    expect(invoke).toHaveBeenCalledWith("set_learned", { question: "hell", learned: true });
    await user.click(screen.getByRole("button", { name: "How should you live your life?" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "How should you live your life?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to Learn" }));
    const again = within(await screen.findByRole("region", { name: /^Begin here/ }));
    expect(again.getByText(/^1 of \d+ read$/)).toBeInTheDocument();
    expect(again.getByRole("button", { name: /^Read ?What is hell/ })).toBeInTheDocument();
  });

  it("leads from a chapter and from the search to the questions they are about", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "John 1" });
    const about = await screen.findByRole("region", { name: "Questions about this chapter" });
    await user.click(within(about).getByRole("button", { name: "Who was Jesus?" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Who was Jesus?" }),
    ).toBeInTheDocument();

    // Put as a question it stands before the search of the text; as a word, after it.
    await user.keyboard("{Control>}k{/Control}");
    const box = await screen.findByRole("combobox", { name: "Place or words" });
    await user.type(box, "what is hell");
    const names = () => screen.getAllByRole("option").map((row) => row.textContent ?? "");
    expect(names()[0]).toMatch(/^What is hell\?/);
    await user.clear(box);
    await user.type(box, "hell");
    expect(names()[0]).toMatch(/^Search for/);
    await user.click(screen.getByRole("option", { name: /^What is hell\?/ }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "What is hell?" }),
    ).toBeInTheDocument();
  });

  it("gives five minutes on a theme for how the reader is, and a way on", async () => {
    useReader.setState({ page: { kind: "home", place: "explore" } });
    serveModule({ themes: ["Joy", "Sorrow"] });
    const user = userEvent.setup();
    render(<App />);

    // Only the words whose theme the index has.
    const words = within(await screen.findByRole("list", { name: "How you are" }));
    expect(words.getAllByRole("button").map((word) => word.textContent)).toEqual([
      "grieving",
      "glad",
    ]);
    await user.click(words.getByRole("button", { name: "glad" }));

    // The sitting stands in the place of the cards: the theme's best passages, in full.
    expect(
      await screen.findByRole("heading", { level: 1, name: "When you are glad" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Themes" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: "John 2:1" })).toBeInTheDocument();
    expect(screen.getByText("And the third day there was a marriage.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "John 1:1–5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to Today" })).toBeInTheDocument();

    // The way back, and the way on: the chapter the last passage is from.
    await user.click(screen.getByRole("button", { name: "Back to Explore" }));
    await user.click(await screen.findByRole("button", { name: "glad" }));
    await user.click(await screen.findByRole("button", { name: "Read John 1" }));
    await waitFor(() =>
      expect(useReader.getState().reading.location).toEqual({ book: "JHN", chapter: 1 }),
    );
    expect(useReader.getState().page.kind).toBe("text");
  });

  it("counts the reading on Stats, and says the day a square stands for", async () => {
    useReader.setState({ page: { kind: "home", place: "stats" } });
    const day = 24 * 60 * 60 * 1000;
    notebook.read.set("JHN 1", Date.now() - day);
    notebook.read.set("JHN 2", Date.now() - day);
    notebook.read.set("JHN 3", Date.now());
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    // What the charts show is also there in words.
    expect(
      await screen.findByText(/^3 chapters on 2 days\. The most in a day: 2, on /),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^3 chapters, about one every 10 days\. The best day was /),
    ).toBeVisible();
    expect(screen.getByText("days in a row").previousSibling).toHaveTextContent("2");
    expect(screen.getByText("This is your longest row. Today is kept.")).toBeInTheDocument();
    // Too little is read to say anything of the reader's habits.
    expect(screen.getByText(/^After a week or two of reading/)).toBeInTheDocument();
    // What the reading has come to is kept at the foot; no book is finished, so there is no shelf.
    expect(screen.getByRole("heading", { level: 2, name: /^Milestones/ })).toBeInTheDocument();
    expect(screen.getByText("The first chapter")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Books read" })).toBeNull();

    // The arrow keys go from day to day, and the line under the year says each.
    screen.getByRole("group", { name: /^The last year/ }).focus();
    await user.keyboard("{End}");
    expect(screen.getByText(/: 1 chapter$/)).toBeInTheDocument();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByText(/: 2 chapters$/)).toBeInTheDocument();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByText(/: none$/)).toBeInTheDocument();
  });

  it("names the day of rest in a row on Stats, beside the days of reading", async () => {
    useReader.setState({ page: { kind: "home", place: "stats" } });
    const day = 24 * 60 * 60 * 1000;
    // Three days read and the day between rested on: four days in a row.
    [3, 2, 0].forEach((ago, at) => {
      notebook.read.set(`JHN ${at + 1}`, Date.now() - ago * day);
    });
    serveModule();
    render(<App />);

    expect((await screen.findByText("days in a row, 1 of rest")).previousSibling).toHaveTextContent(
      "4",
    );
    expect(screen.getByText("days of reading").previousSibling).toHaveTextContent("3");
  });

  it("shows the days in a row beside the week, and the longest row when it was longer", async () => {
    useReader.setState({ page: { kind: "home" } });
    const day = 24 * 60 * 60 * 1000;
    // Three days in a row a while ago, then yesterday and the day before: today is still open.
    [12, 11, 10, 2, 1].forEach((ago, at) => {
      notebook.read.set(`JHN ${at + 1}`, Date.now() - ago * day);
    });
    serveModule();
    render(<App />);

    expect((await screen.findByText("days in a row")).previousSibling).toHaveTextContent("2");
    expect(screen.getByText("Longest: 3 days")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 of the last 7 days read" })).toBeInTheDocument();
    // Nothing is said of the day not read yet.
    expect(
      screen.getByText(
        "A chapter read, heard or watched keeps the day, and so do verses gone over by heart.",
      ),
    ).toBeInTheDocument();
  });

  it("names the season of the church's year on Today, with the chapter for its day", async () => {
    season.on = {
      id: "christmas",
      name: "Christmas",
      day: 2,
      said: "The second day of Christmas",
      reading: { book: "JHN", chapter: 2 },
    };
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    // One row for the season, beside the reader's own next reading.
    const row = await screen.findByRole("button", { name: "Christmas: John 2" });
    expect(within(row).getByText("The second day of Christmas")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Read: John 1" })).toBeInTheDocument();
    await user.click(row);
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();

    // Reading it counts like any reading, and ticks the row.
    await user.click(screen.getByRole("button", { name: "Mark John 2 as read" }));
    await user.click(place("Today"));
    expect(
      await screen.findByRole("button", { name: "Christmas: John 2, done" }),
    ).toBeInTheDocument();
  });

  it("says the season and the next reading in one row when they are the same chapter", async () => {
    season.on = {
      id: "easter",
      name: "Easter",
      day: 1,
      said: "Easter Day",
      reading: { book: "JHN", chapter: 1 },
    };
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    render(<App />);

    expect(await screen.findByRole("button", { name: "Easter: John 1" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Read: John 1" })).not.toBeInTheDocument();
  });

  it("welcomes a first-time reader on Today with two questions, and never again", async () => {
    useWelcome.setState({ seen: false });
    // The version has changed too: a reader who is welcomed is not also told what is new.
    localStorage.setItem("bible.version", JSON.stringify("0.3.22"));
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Have you read the Bible before?" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "Today" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "I have read it" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "How do you like to take it in?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Listening" }));

    // Then Today, with the chapter to hear first and no way in for a newcomer.
    expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Listen: John 1" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Where to start" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /^New in/ })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("bible.welcome") ?? "{}")).toEqual({
      seen: true,
      newcomer: false,
      first: "listen",
    });
  });

  it("asks a third question on a phone that can remind, and turns the reminder on", async () => {
    const ask = vi.fn();
    Object.assign(globalThis, { SinaiReminder: { allowed: () => false, ask, set: vi.fn() } });
    useReminder.setState({ on: false, at: "08:00" });
    try {
      useWelcome.setState({ seen: false });
      useReader.setState({ page: { kind: "home" } });
      serveModule();
      const user = userEvent.setup();
      render(<App />);

      await user.click(await screen.findByRole("button", { name: "I have read it" }));
      expect(screen.getByText("Welcome to Sinai · 2 of 3")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Reading" }));
      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Would you like a reminder each day?",
        }),
      ).toBeInTheDocument();
      // Nothing is asked of the phone until the reader says yes.
      expect(ask).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Yes, remind me" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
      expect(ask).toHaveBeenCalledTimes(1);
      expect(JSON.parse(localStorage.getItem("bible.reminder") ?? "{}")).toEqual({
        on: true,
        at: "08:00",
      });
      expect(useWelcome.getState()).toMatchObject({ seen: true, first: "read" });
    } finally {
      Reflect.deleteProperty(globalThis, "SinaiReminder");
      useReminder.setState({ on: false, at: "08:00" });
    }
  });

  it("leaves the reminder off for a reader who says no, and does not ask again", async () => {
    const ask = vi.fn();
    Object.assign(globalThis, { SinaiReminder: { allowed: () => false, ask, set: vi.fn() } });
    useReminder.setState({ on: false, at: "08:00" });
    try {
      useWelcome.setState({ seen: false });
      useReader.setState({ page: { kind: "home" } });
      serveModule();
      const user = userEvent.setup();
      render(<App />);

      await user.click(await screen.findByRole("button", { name: "Skip" }));
      await user.click(await screen.findByRole("button", { name: "Skip" }));
      await user.click(await screen.findByRole("button", { name: "No reminder" }));

      expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
      expect(ask).not.toHaveBeenCalled();
      expect(useReminder.getState().on).toBe(false);
      expect(useWelcome.getState().seen).toBe(true);
    } finally {
      Reflect.deleteProperty(globalThis, "SinaiReminder");
    }
  });

  it("begins a reader new to the Bible with Mark 1, on Today and in Read alike", async () => {
    useWelcome.setState({ seen: false });
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const served = mockedInvoke.getMockImplementation();
    const mark: Book = {
      code: "MRK",
      name: "Mark",
      group: "new_testament",
      chapters: range(1, 16),
    };
    mockedInvoke.mockImplementation(async (command, args) => {
      if (command === "list_books") return [...books, mark];
      if (command === "get_chapter" && (args as { book: string }).book === "MRK") {
        return {
          book: "MRK",
          chapter: 1,
          verses: [{ number: 1, nodes: [{ text: "The gospel." }] }],
        };
      }
      return served?.(command, args);
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "It is new to me" }));
    await user.click(await screen.findByRole("button", { name: "Reading" }));

    // Today's reading and the text behind it are the same chapter.
    expect(await screen.findByRole("button", { name: "Read: Mark 1" })).toBeInTheDocument();
    expect(useReader.getState().reading.location).toEqual({ book: "MRK", chapter: 1 });
  });

  it("leaves a newcomer where the text stands in a translation without Mark", async () => {
    useWelcome.setState({ seen: false });
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "It is new to me" }));
    await user.click(await screen.findByRole("button", { name: "Reading" }));

    expect(await screen.findByRole("button", { name: "Read: John 1" })).toBeInTheDocument();
    expect(useReader.getState().reading.location).toEqual({ book: "JHN", chapter: 1 });
  });

  it("lets each step of the welcome be skipped", async () => {
    useWelcome.setState({ seen: false });
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "Skip" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "How do you like to take it in?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Skip" }));

    // Today as it is for anyone who has not said: the chapter to read, and the way in by Mark.
    expect(await screen.findByRole("button", { name: "Read: John 1" })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Where to start" })).toBeInTheDocument();
    expect(useWelcome.getState()).toMatchObject({ seen: true, newcomer: null, first: "read" });
    // A computer has no reminder to ask about.
    expect(screen.queryByText(/of 3$/)).not.toBeInTheDocument();
  });

  it("does not welcome a reader who has read or written anything", async () => {
    useWelcome.setState({ seen: false });
    notebook.read.set("JHN 1", Date.now() - 3 * 24 * 60 * 60 * 1000);
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
    await waitFor(() => expect(useWelcome.getState().seen).toBe(true));
  });

  it("keeps the welcome for Today: a reader who opens at a chapter reads it", async () => {
    useWelcome.setState({ seen: false });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
    expect(screen.queryByText(/Welcome to Sinai/)).not.toBeInTheDocument();
    await user.click(place("Today"));
    expect(await screen.findByText(/Welcome to Sinai/)).toBeInTheDocument();
  });

  it("says what is new once after the version has changed, with a way to it", async () => {
    localStorage.setItem("bible.version", JSON.stringify("0.3.22"));
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const card = await screen.findByRole("region", { name: "New in 0.3.23" });
    expect(within(card).getByText(/Exodus 14, is a film/)).toBeInTheDocument();
    // Shown is seen: the next time the app opens it has nothing to say.
    expect(localStorage.getItem("bible.version")).toBe('"0.3.23"');
    await user.click(within(card).getByRole("button", { name: "Watch" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Watch" })).toBeInTheDocument();

    // It stays for the visit, until it is put away.
    await user.click(place("Today"));
    const again = await screen.findByRole("region", { name: "New in 0.3.23" });
    await user.click(within(again).getByRole("button", { name: "Put away" }));
    expect(screen.queryByRole("region", { name: "New in 0.3.23" })).not.toBeInTheDocument();
  });

  it("has nothing new to say on a first opening, or when the version is the same", async () => {
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    render(<App />);

    expect(await screen.findByRole("button", { name: "Read: John 1" })).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem("bible.version")).toBe('"0.3.23"'));
    expect(screen.queryByRole("region", { name: /^New in/ })).not.toBeInTheDocument();
  });

  it("leaves the days in a row out where the reader has turned them off", async () => {
    useReader.setState({ page: { kind: "home" } });
    const day = 24 * 60 * 60 * 1000;
    [12, 11, 10, 2, 1].forEach((ago, at) => {
      notebook.read.set(`JHN ${at + 1}`, Date.now() - ago * day);
    });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText("days in a row")).toBeInTheDocument();
    await user.keyboard("{Control>},{/Control}");
    const settings = within(screen.getByRole("dialog", { name: "Settings" }));
    await user.click(settings.getByRole("button", { name: "Today" }));
    await user.click(settings.getByRole("switch", { name: "Days in a row" }));
    expect(localStorage.getItem("bible.appearance")).toContain('"streak":"hidden"');
    await user.keyboard("{Escape}");

    // No count, no longest row and nothing about keeping a day: the days read stay.
    expect(screen.queryByText(/in a row|Longest|keeps the day/)).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 of the last 7 days read" })).toBeInTheDocument();

    await user.click(place("Stats"));
    expect(await screen.findByRole("heading", { name: "The last year" })).toBeInTheDocument();
    expect(screen.queryByText(/in a row|longest row/i)).not.toBeInTheDocument();
    expect(screen.getByText("days of reading")).toBeInTheDocument();
  });

  it("suggests where to start to a reader who has read nothing, and starts First steps", async () => {
    useReader.setState({ page: { kind: "home" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("button", { name: "Read: John 1" })).toBeVisible();
    const start = within(await screen.findByRole("region", { name: "Where to start" }));
    expect(start.getByRole("heading", { name: "Start with Mark" })).toBeInTheDocument();
    await user.click(start.getByRole("button", { name: "Start First steps" }));
    expect(mockedInvoke).toHaveBeenCalledWith("start_plan", {
      plan: "first-steps-30",
      start: localDate(Date.now()),
    });

    // Today's reading is the plan's from then on, and the plan has its card among the plans.
    expect(await screen.findByText("First steps, day 1 of 3")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Where to start" })).not.toBeInTheDocument();
    await user.click(place("Plans"));
    const card = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(card.getByText("First steps")).toBeInTheDocument();
  });

  it("asks at home which book a verse read is from, and goes to it", async () => {
    useReader.setState({ page: { kind: "home" } });
    notebook.read.set("JHN 1", Date.now());
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const recall = within(await screen.findByRole("region", { name: "Recall" }));
    expect(await recall.findByText("Which book is this from?")).toBeInTheDocument();
    // The one verse of John 1 here long enough to tell its book by.
    expect(recall.getByText("The same was in the beginning with God.")).toBeInTheDocument();
    const choices = within(recall.getByRole("group", { name: "Books" }));
    expect(choices.getAllByRole("button")).toHaveLength(4);

    await user.click(choices.getByRole("button", { name: "Genesis" }));
    expect(recall.getByText(/^It is/)).toHaveTextContent("It is John 1:2, read in its place.");
    expect(choices.getByRole("button", { name: "John" })).toHaveAttribute("data-answer", "right");
    expect(choices.getByRole("button", { name: "Genesis" })).toBeDisabled();

    await user.click(recall.getByRole("button", { name: "John 1:2" }));
    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
  });

  it("does not suggest where to start once a chapter is read", async () => {
    useReader.setState({ page: { kind: "home" } });
    notebook.read.set("JHN 1", Date.now());
    serveModule();
    render(<App />);

    await screen.findByRole("button", { name: "Read: John 1, done" });
    expect(screen.queryByRole("region", { name: "Where to start" })).not.toBeInTheDocument();
  });

  it("starts a reading plan among the plans and opens the next unread chapter of today's reading", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    notebook.read.set("JHN 1", Date.now());
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const plans = within(await screen.findByRole("region", { name: "Reading plans" }));
    expect(plans.getByText("The Gospels in 30 days")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Reading plan" })).not.toBeInTheDocument();
    await user.click(plans.getByRole("button", { name: "Start the Gospels in 30 days" }));
    expect(mockedInvoke).toHaveBeenCalledWith("start_plan", {
      plan: "gospels-30",
      start: localDate(Date.now()),
    });

    const card = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(card.getByRole("heading", { name: "Day 1 · 2 chapters today" })).toBeInTheDocument();
    // A chapter read before the plan began counts.
    expect(card.getByRole("button", { name: "John 1, read" })).toBeInTheDocument();
    expect(card.getByText("0 of 11 days read")).toBeInTheDocument();
    expect(plans.getByText(/^Following since/)).toBeInTheDocument();

    await user.click(card.getByRole("button", { name: "Read John 2" }));
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("offers a plan in several orders, and starts the one chosen", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    notebook.read.set("JHN 1", Date.now());
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const plans = within(await screen.findByRole("region", { name: "Reading plans" }));
    // One row for the year, on the order to suggest first.
    expect(plans.getAllByText("The Bible in a year")).toHaveLength(1);
    expect(plans.getByRole("button", { name: "Side by side", pressed: true })).toBeInTheDocument();
    await user.click(plans.getByRole("button", { name: "Cover to cover" }));
    await user.click(
      plans.getByRole("button", { name: "Start the Bible in a year, cover to cover" }),
    );
    expect(mockedInvoke).toHaveBeenCalledWith("start_plan", {
      plan: "bible-year",
      start: localDate(Date.now()),
    });
    expect(await plans.findByText(/^Following since/)).toBeInTheDocument();

    // Its days can be looked over, and a day opens its first chapter not yet read.
    const year = within(plans.getByText("The Bible in a year").closest("li") as HTMLElement);
    await user.click(year.getByText("See the days"));
    const first = await year.findByText("Genesis 1–4");
    expect(first.closest("li")).toHaveAttribute("aria-current", "step");

    // Another order is another plan: looked at, it can be started in its place.
    await user.click(plans.getByRole("button", { name: "Side by side" }));
    expect(plans.queryByText(/^Following since/)).not.toBeInTheDocument();
    expect(
      plans.getByRole("button", { name: "Start the Bible in a year, side by side" }),
    ).toBeInTheDocument();
  });

  it("says how far ahead a reader is, and when behind offers to move the plan", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    const today = localDate(Date.now());
    notebook.plan = { plan: "gospels-30", start: today, updated: 1, since: null };
    for (const chapter of [1, 2, 3, 4, 5, 6]) notebook.read.set(`JHN ${chapter}`, Date.now());
    serveModule();
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    const ahead = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(ahead.getByRole("heading", { name: "Day 4 · 2 chapters" })).toBeInTheDocument();
    expect(ahead.getByText("You are 2 days ahead.")).toBeInTheDocument();
    unmount();

    // Ten days on, with only the first day read: no count of what was missed.
    notebook.plan = { plan: "gospels-30", start: addDays(today, -10), updated: 1, since: null };
    notebook.read = new Map([
      ["JHN 1", 1],
      ["JHN 2", 1],
    ]);
    useNotes.setState(notesInitialState);
    render(<App />);
    const behind = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(behind.getByRole("heading", { name: "Day 2 · 2 chapters" })).toBeInTheDocument();
    expect(behind.getByText(/Pick up where you left off/)).toBeInTheDocument();
    expect(behind.queryByText(/behind|missed/)).not.toBeInTheDocument();

    await user.click(behind.getByRole("button", { name: "Make today day 2" }));
    expect(mockedInvoke).toHaveBeenCalledWith("start_plan", {
      plan: "gospels-30",
      start: addDays(today, -1),
    });
    expect(
      await behind.findByRole("heading", { name: "Day 2 · 2 chapters today" }),
    ).toBeInTheDocument();
  });

  it("begins a plan with the time for a day, and says how long each then runs", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const plans = within(await screen.findByRole("region", { name: "Reading plans" }));
    const time = within(plans.getByRole("group", { name: "Time for a day" }));
    // No time said: every plan runs its own length, as before.
    expect(time.getByRole("button", { name: "Any" })).toHaveAttribute("aria-pressed", "true");
    expect(plans.getByText("The Gospels in 30 days")).toBeInTheDocument();
    expect(
      plans.getByText("Matthew, Mark, Luke and John · about 2 chapters a day"),
    ).toBeInTheDocument();

    // Five minutes: a chapter a day here, and the plan is named without a length of its own.
    await user.click(time.getByRole("button", { name: "5 min" }));
    expect(mockedInvoke).toHaveBeenCalledWith("set_day_minutes", { minutes: 5, start: null });
    expect(await plans.findByText("Matthew, Mark, Luke and John · 21 days")).toBeInTheDocument();
    expect(plans.queryByText("The Gospels in 30 days")).not.toBeInTheDocument();
    expect(time.getByRole("button", { name: "5 min" })).toHaveAttribute("aria-pressed", "true");
    expect(plans.getByText(/about 5 minutes a day, and Today keeps to them/)).toBeInTheDocument();

    await user.click(plans.getByRole("button", { name: "Start the Gospels" }));
    const card = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(card.getByText("The Gospels")).toBeInTheDocument();
    expect(card.getByRole("heading", { name: "Day 1 · 1 chapter today" })).toBeInTheDocument();
    expect(card.getByText("0 of 21 days read")).toBeInTheDocument();
  });

  it("keeps the reader's place in a plan when the time for a day changes", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    const today = localDate(Date.now());
    // Five minutes a day, a chapter each: two days read, the third is today's.
    notebook.minutes = 5;
    notebook.plan = { plan: "gospels-30", start: addDays(today, -2), updated: 1, since: null };
    const before = Date.now() - 2 * 24 * 60 * 60 * 1000;
    notebook.read.set("JHN 1", before);
    notebook.read.set("JHN 2", before);
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const card = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(card.getByRole("heading", { name: "Day 3 · 1 chapter today" })).toBeInTheDocument();

    // Ten minutes, two chapters a day: the two read are its first day, and its second is today's.
    const plans = within(screen.getByRole("region", { name: "Reading plans" }));
    await user.click(plans.getByRole("button", { name: "10 min" }));
    expect(mockedInvoke).toHaveBeenCalledWith("set_day_minutes", {
      minutes: 10,
      start: addDays(today, -1),
    });
    expect(
      await card.findByRole("heading", { name: "Day 2 · 2 chapters today" }),
    ).toBeInTheDocument();
    expect(card.queryByText(/Pick up where you left off|ahead/)).not.toBeInTheDocument();
    expect(card.getByText("1 of 11 days read")).toBeInTheDocument();
    // The region never left the page while the plan was made anew.
    expect(plans.getByRole("button", { name: "10 min" })).toHaveAttribute("aria-pressed", "true");

    // No time at all again: the plan at its own length, and the place still kept.
    await user.click(plans.getByRole("button", { name: "Any" }));
    expect(mockedInvoke).toHaveBeenCalledWith("set_day_minutes", {
      minutes: null,
      start: addDays(today, -1),
    });
    expect(await card.findByText("The Gospels in 30 days")).toBeInTheDocument();
    expect(card.getByRole("heading", { name: "Day 2 · 2 chapters today" })).toBeInTheDocument();
  });

  it("keeps Today to the time for a day, and sets what does not fit apart below", async () => {
    useReader.setState({ page: { kind: "home" } });
    // Two minutes, which no one would choose but another device may have said.
    notebook.minutes = 2;
    notebook.favourites.set("JHN 1:1", Date.now() - 3 * 24 * 60 * 60 * 1000);
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    // A minute each: the reading and the verse are the two minutes, and the favourite waits.
    const day = within(await screen.findByRole("list", { name: "For today" }));
    const verse = await day.findByRole("button", { name: /^Verse for today: / });
    expect(day.getByRole("button", { name: "Read: John 1" })).toBeInTheDocument();
    const more = within(screen.getByRole("list", { name: "If you have more time" }));
    expect(more.getByRole("button", { name: "Your favourite: John 1:1" })).toBeInTheDocument();
    expect(day.queryByRole("button", { name: /Your favourite/ })).not.toBeInTheDocument();

    // What waits below is never held against the day.
    await user.click(verse);
    expect(screen.getByText(/^1 of 2 done\./)).toBeInTheDocument();

    // The time is also in Settings, under Today.
    await user.click(screen.getByRole("button", { name: "Settings" }));
    const settings = within(await screen.findByRole("dialog", { name: "Settings" }));
    await user.click(settings.getByRole("button", { name: "Today" }));
    await user.click(settings.getByRole("button", { name: "30 min" }));
    expect(mockedInvoke).toHaveBeenCalledWith("set_day_minutes", { minutes: 30, start: null });
    await waitFor(() =>
      expect(screen.queryByRole("list", { name: "If you have more time" })).not.toBeInTheDocument(),
    );
    expect(day.getByRole("button", { name: "Your favourite: John 1:1" })).toBeInTheDocument();
  });

  it("stops a plan and keeps the chapters read", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    notebook.plan = { plan: "gospels-30", start: localDate(Date.now()), updated: 1, since: null };
    notebook.read.set("JHN 1", Date.now());
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole("region", { name: "Reading plan" });
    const plans = within(screen.getByRole("region", { name: "Reading plans" }));
    // Stopping takes a second, deliberate press.
    await user.click(plans.getByRole("button", { name: "Stop" }));
    await user.click(plans.getByRole("button", { name: "Stop this plan?" }));
    expect(mockedInvoke).toHaveBeenCalledWith("stop_plan");
    expect(screen.queryByRole("region", { name: "Reading plan" })).not.toBeInTheDocument();
    expect(
      await plans.findByRole("button", { name: "Start the Gospels in 30 days" }),
    ).toBeVisible();
    await user.click(place("Stats"));
    expect((await screen.findByText("of 109 chapters read")).previousSibling).toHaveTextContent(
      "1",
    );
  });

  it("reads a finished plan again, counting only the chapters read since", async () => {
    useReader.setState({ page: { kind: "home", place: "plans" } });
    const today = localDate(Date.now());
    notebook.plan = { plan: "gospels-30", start: addDays(today, -20), updated: 1, since: null };
    const before = Date.now() - 1000;
    for (let chapter = 1; chapter <= 21; chapter++) notebook.read.set(`JHN ${chapter}`, before);
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const done = within(await screen.findByRole("region", { name: "Reading plan" }));
    expect(done.getByRole("heading", { name: "Every day is read" })).toBeInTheDocument();
    await user.click(done.getByRole("button", { name: "Read it again" }));
    expect(mockedInvoke).toHaveBeenCalledWith("restart_plan", { plan: "gospels-30", start: today });
    const again = within(screen.getByRole("region", { name: "Reading plan" }));
    expect(
      await again.findByRole("heading", { name: "Day 1 · 2 chapters today" }),
    ).toBeInTheDocument();
    // The chapters read stay read.
    await user.click(place("Stats"));
    expect((await screen.findByText("of 109 chapters read")).previousSibling).toHaveTextContent(
      "21",
    );
    await user.click(place("Plans"));

    await user.click(await screen.findByRole("button", { name: "Read John 1" }));
    const end = await screen.findByRole("button", {
      name: "John 1 was read before. Mark it as read again",
    });
    expect(end).toHaveTextContent("Read again");
    expect(end).toHaveAttribute("aria-pressed", "false");
    await user.click(end);
    expect(mockedInvoke).toHaveBeenCalledWith("set_read", { book: "JHN", chapter: 1, read: true });
    expect(
      await screen.findByRole("button", { name: "John 1 is read. Mark it as not read" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("goes on at the end of a chapter where the plan goes, and says when its day is read", async () => {
    notebook.plan = { plan: "bible-year", start: localDate(Date.now()), updated: 1, since: null };
    // All before John is read, and of the day John 1 is on, all but John 1; John 2 to 4 follow.
    const days = plansFor(books).find((plan) => plan.id === "bible-year")?.days ?? [];
    const flat = days.flat();
    const here = flat.findIndex((entry) => entry.book === "JHN" && entry.chapter === 1);
    for (const entry of [...flat.slice(0, here), { book: "JHN", chapter: 2 }]) {
      notebook.read.set(`${entry.book} ${entry.chapter}`, 1);
    }
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    // John 2 is read already: the plan goes on to John 3.
    const on = await screen.findByRole("button", {
      name: "Continue to John 3, next in The Bible in a year",
    });
    expect(on).toHaveTextContent("Next · The Bible in a year");
    await user.click(on);
    expect(await screen.findByRole("heading", { level: 1, name: "John 3" })).toBeInTheDocument();
  });

  it("stars verses and whole chapters, and gathers them in Yours", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    const page = within(screen.getByRole("main"));

    await user.click(page.getByRole("button", { name: "Select verse 1" }));
    const bar = screen.getByRole("toolbar", { name: "Verses 1" });
    await user.click(within(bar).getByRole("button", { name: "Add to favourites" }));
    expect(page.getByText("In").closest(".verse")).toHaveAttribute("data-favourite", "");
    expect(mockedInvoke).toHaveBeenCalledWith("set_favourite", {
      book: "JHN",
      chapter: 1,
      from: 1,
      to: 1,
      favourite: true,
    });

    await user.click(page.getByRole("button", { name: "Add John 1 to favourites" }));
    expect(page.getByRole("button", { name: "Remove John 1 from favourites" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(place("Yours"));
    const favourites = within(await screen.findByRole("region", { name: "Favourites" }));
    expect(favourites.getByText("John 1:1")).toBeInTheDocument();
    expect(favourites.getByText("Whole chapter")).toBeInTheDocument();
    // The verse, and the chapter by its opening verse.
    expect(await favourites.findAllByText("In the beginning was the Word.")).toHaveLength(2);

    await user.click(favourites.getByText("John 1:1"));
    expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
  });

  it("lists the highlights on Yours by their colour, each opening its verse", async () => {
    useReader.setState({ page: { kind: "home", place: "yours" } });
    notebook.highlights.set("JHN 1:1", "green");
    notebook.highlights.set("JHN 1:2", "green");
    notebook.highlights.set("JHN 2:1", "yellow");
    notebook.highlights.set("JHN 2:7", "green");
    serveModule();
    const user = userEvent.setup();
    render(<App />);

    const highlights = within(await screen.findByRole("region", { name: "Highlights" }));
    // In the order the colours are offered, and none for a colour that was not used.
    const colours = highlights.getAllByRole("region").map((one) => one.getAttribute("aria-label"));
    expect(colours).toEqual(["Yellow", "Green"]);
    const yellow = within(highlights.getByRole("region", { name: "Yellow" }));
    expect(yellow.getByText("John 2:1")).toBeInTheDocument();
    expect(await yellow.findByText("And the third day there was a marriage.")).toBeInTheDocument();
    // Verses next to each other are one passage; the latest highlighted comes first.
    const green = within(highlights.getByRole("region", { name: "Green" }));
    expect(green.getAllByRole("button").map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^John 2:7/),
      expect.stringMatching(/^John 1:1\u20132/),
    ]);

    await user.click(yellow.getByText("John 2:1"));
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("learns verses by heart from the bar, goes over them on Explore, and keeps the day", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    const page = within(screen.getByRole("main"));

    await user.click(page.getByRole("button", { name: "Select verse 1" }));
    const bar = screen.getByRole("toolbar", { name: "Verses 1" });
    await user.click(within(bar).getByRole("button", { name: "Learn by heart" }));
    const today = localDate(Date.now());
    expect(mockedInvoke).toHaveBeenCalledWith("add_by_heart", {
      passage: { book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 1 },
      today,
    });

    // Today has a row for it, which leads to Explore.
    await user.click(place("Today"));
    const row = await screen.findByRole("button", { name: "By heart: 1 verse to go over" });
    expect(row).toHaveTextContent("John 1:1");
    await user.click(row);
    const panel = within(await screen.findByRole("region", { name: /By heart/ }));
    // A new verse starts with its words, then less help may be asked for.
    expect(await panel.findByText("In the beginning was the Word.")).toBeInTheDocument();
    await user.click(panel.getByRole("button", { name: "Knew it" }));
    expect(mockedInvoke).toHaveBeenCalledWith("go_over", {
      passage: { book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 1 },
      how: "knew",
      today,
    });
    expect(
      await panel.findByText(/All gone over for today\. John 1:1 comes back in 2 days\./),
    ).toBeInTheDocument();

    // Gone over, the day is kept as a chapter read keeps it.
    await user.click(place("Today"));
    expect(
      await screen.findByRole("button", { name: "By heart: 1 verse gone over, done" }),
    ).toBeInTheDocument();
    // Nothing more is said of keeping the day: it is kept.
    expect(screen.getByText(/^1 of \d done\.$/)).toBeInTheDocument();

    await user.click(place("Explore"));
    const again = within(await screen.findByRole("region", { name: /By heart/ }));
    await user.click(again.getByRole("button", { name: "Your verses (1)" }));
    await user.click(again.getByRole("button", { name: "Stop learning John 1:1" }));
    expect(mockedInvoke).toHaveBeenCalledWith("remove_by_heart", {
      passage: { book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 1 },
    });
  });

  it("keeps a prayer list under Yours, with the answered kept apart", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    await user.click(place("Yours"));
    const prayers = within(await screen.findByRole("region", { name: "Prayers" }));
    expect(prayers.getByText(/Keep a line for each person/)).toBeInTheDocument();

    await user.type(prayers.getByRole("textbox", { name: "A prayer" }), "For Anna's new work");
    await user.type(prayers.getByRole("textbox", { name: "On a verse, if you like" }), "nowhere 9");
    await user.click(prayers.getByRole("button", { name: "Add" }));
    expect(prayers.getByRole("alert")).toHaveTextContent("That is not a verse Sinai knows.");

    const verse = prayers.getByRole("textbox", { name: "On a verse, if you like" });
    await user.clear(verse);
    await user.type(verse, "jn 1:1");
    await user.click(prayers.getByRole("button", { name: "Add" }));
    expect(mockedInvoke).toHaveBeenCalledWith("add_prayer", {
      body: "For Anna's new work",
      passage: { book: "JHN", chapter: 1, verse: 1, end_chapter: 1, end_verse: 1 },
    });
    const list = within(await prayers.findByRole("list", { name: "Still praying for" }));
    expect(list.getByText("For Anna's new work")).toBeInTheDocument();
    expect(list.getByRole("button", { name: "John 1:1" })).toBeInTheDocument();

    await user.click(list.getByRole("button", { name: "Mark answered" }));
    const answered = await prayers.findByRole("button", { name: "Answered (1)" });
    expect(prayers.queryByRole("list", { name: "Still praying for" })).not.toBeInTheDocument();
    await user.click(answered);
    const kept = within(prayers.getByRole("list", { name: "Answered" }));
    expect(kept.getByText(/^Answered /)).toBeInTheDocument();
    await user.click(kept.getByRole("button", { name: "Still praying for it" }));
    expect(await prayers.findByRole("list", { name: "Still praying for" })).toBeInTheDocument();
  });

  it("changes a prayer's words where it stands, and puts back one taken off", async () => {
    notebook.prayers.push({
      id: "prayer-5",
      body: "Rain",
      passage: null,
      created: 5,
      answered: null,
      updated: 5,
    });
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");
    await user.click(place("Yours"));
    // With one on the list, the heading says how many.
    const prayers = within(await screen.findByRole("region", { name: /^Prayers/ }));
    const list = () => within(prayers.getByRole("list", { name: "Still praying for" }));
    await prayers.findByText("Rain");

    await user.click(list().getByRole("button", { name: "Change the words" }));
    const words = list().getByRole("textbox", { name: "The prayer’s words" });
    expect(words).toHaveValue("Rain");
    expect(words).toHaveFocus();
    await user.type(words, " for the farm{Enter}");
    expect(mockedInvoke).toHaveBeenCalledWith("change_prayer", {
      id: "prayer-5",
      body: "Rain for the farm",
      passage: null,
      answered: null,
    });
    expect(await prayers.findByText("Rain for the farm")).toBeInTheDocument();

    // A press on the words changes them too; Escape leaves them as they were, and so does
    // emptying them.
    await user.click(prayers.getByText("Rain for the farm"));
    await user.type(list().getByRole("textbox"), " and more{Escape}");
    expect(prayers.getByText("Rain for the farm")).toBeInTheDocument();
    await user.click(prayers.getByText("Rain for the farm"));
    await user.clear(list().getByRole("textbox"));
    await user.keyboard("{Enter}");
    expect(prayers.getByText("Rain for the farm")).toBeInTheDocument();
    expect(mockedInvoke.mock.calls.filter(([command]) => command === "change_prayer")).toHaveLength(
      1,
    );

    // Taken off, a word says so over the foot of the window, with the way back.
    await user.click(list().getByRole("button", { name: "Take it off the list" }));
    await waitFor(() => expect(prayers.queryByText("Rain for the farm")).not.toBeInTheDocument());
    const said = screen.getByText("Taken off the list");
    expect(said.closest('[role="status"]')).not.toBeNull();
    await user.click(
      within(said.parentElement as HTMLElement).getByRole("button", { name: "Undo" }),
    );
    expect(await prayers.findByText("Rain for the farm")).toBeInTheDocument();
    expect(prayers.getByText(/^Added /)).toBeInTheDocument();
    expect(screen.queryByText("Taken off the list")).not.toBeInTheDocument();
    expect(mockedInvoke).toHaveBeenCalledWith("remove_prayer", { id: "prayer-5" });
  });

  it("gives each book a page of its own that leads into its chapters", async () => {
    serveModule();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("In");

    const sidebar = within(screen.getByRole("navigation", { name: "Books" }));
    await user.click(sidebar.getByText("John"));
    expect(await screen.findByRole("heading", { level: 1, name: "John" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "About the book" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Well-known passages" })).toBeInTheDocument();

    const main = within(screen.getByRole("main"));
    await user.click(main.getByRole("button", { name: "John 2" }));
    expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
  });

  it("on a phone, goes between home, the text, the books and Study by the dock", async () => {
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query === COMPACT,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    try {
      serveModule();
      const user = userEvent.setup();
      const { container } = render(<App />);
      await screen.findByText("In");
      const shell = container.querySelector(".shell");
      const dock = within(screen.getByRole("navigation", { name: "Places" }));
      expect(shell).toHaveAttribute("data-sidebar", "closed");
      expect(
        dock.getByRole("button", { name: "Choose a chapter. Now reading John 1" }),
      ).toHaveAttribute("aria-current", "page");

      await user.click(dock.getByRole("button", { name: "Books" }));
      expect(shell).toHaveAttribute("data-sidebar", "open");
      expect(dock.getByRole("button", { name: "Books" })).toHaveAttribute("aria-current", "page");
      const books = within(screen.getByRole("navigation", { name: "Books" }));
      await user.click(books.getByRole("button", { name: "John 2" }));
      expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();
      expect(shell).toHaveAttribute("data-sidebar", "closed");

      await user.click(dock.getByRole("button", { name: "Home" }));
      expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
      // Home's other places are a row at its head; the dock's home leads back to Today.
      const home = within(screen.getByRole("navigation", { name: "Home" }));
      expect(home.queryByRole("button", { name: "Read" })).not.toBeInTheDocument();
      await user.click(home.getByRole("button", { name: "Yours" }));
      expect(await screen.findByRole("heading", { level: 1, name: "Yours" })).toBeInTheDocument();
      await user.click(dock.getByRole("button", { name: "Home" }));
      expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
      await user.click(dock.getByRole("button", { name: "Read John 2" }));
      expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();

      // The place in the dock opens the chapters of the book.
      await user.click(dock.getByRole("button", { name: "Choose a chapter. Now reading John 2" }));
      const sheet = within(screen.getByRole("dialog", { name: "Choose a chapter" }));
      await user.click(sheet.getByRole("button", { name: "John 1" }));
      expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
      expect(screen.queryByRole("dialog", { name: "Choose a chapter" })).not.toBeInTheDocument();
    } finally {
      matchMedia.mockRestore();
    }
  });

  it("shows the page when the window turns narrow, and what stood beside it when wide again", async () => {
    let narrow = false;
    const told = new Set<() => void>();
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("max-width") && narrow,
          media: query,
          addEventListener: (_: string, tell: () => void) => told.add(tell),
          removeEventListener: (_: string, tell: () => void) => told.delete(tell),
        }) as unknown as MediaQueryList,
    );
    const turn = (to: boolean) =>
      act(() => {
        narrow = to;
        for (const tell of [...told]) tell();
      });
    try {
      serveModule();
      useReader.setState({ sidebarOpen: true });
      useNotes.setState({ panelOpen: true });
      render(<App />);
      await screen.findByText("In");

      turn(true);
      expect(useReader.getState().sidebarOpen).toBe(false);
      expect(useNotes.getState().panelOpen).toBe(false);

      turn(false);
      expect(useReader.getState().sidebarOpen).toBe(true);
      expect(useNotes.getState().panelOpen).toBe(true);
    } finally {
      matchMedia.mockRestore();
    }
  });

  it("on a touch screen, keeps the selection bar at the foot, clear of the system's menu", async () => {
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query === "(pointer: coarse)",
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    try {
      serveModule();
      const user = userEvent.setup();
      render(<App />);
      await screen.findByText("In");
      const page = within(screen.getByRole("main"));

      await user.click(page.getByRole("button", { name: "Select verse 1" }));
      const bar = screen.getByRole("toolbar", { name: "Verses 1" });
      expect(bar).toHaveAttribute("data-docked");
      expect(bar.style.top).toBe("");

      // The system sends the verse on, with a link to it on the web.
      await user.click(within(bar).getByRole("button", { name: "Share verses" }));
      expect(share).toHaveBeenCalledWith({
        title: "John 1:1",
        text: "John 1:1\nIn the beginning was the Word.",
        url: "https://www.sinaibible.com/read/kjv/john/1#v1",
      });
      expect(screen.queryByRole("toolbar", { name: "Verses 1" })).not.toBeInTheDocument();
    } finally {
      Reflect.deleteProperty(navigator, "share");
      matchMedia.mockRestore();
    }
  });

  describe("swipes on a phone", () => {
    let matchMedia: { mockRestore: () => void };
    beforeEach(() => {
      matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
        matches: query === COMPACT,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }));
      useReader.setState({ sidebarOpen: false });
    });
    afterEach(() => matchMedia.mockRestore());

    /** A finger (or `pointerType`) from `from` across to `to`, in a few steps, on `target`. */
    function swipe(
      target: Element,
      from: [number, number],
      to: [number, number],
      pointerType = "touch",
    ) {
      const point = (step: number) => ({
        pointerId: 7,
        pointerType,
        isPrimary: true,
        clientX: from[0] + ((to[0] - from[0]) * step) / 4,
        clientY: from[1] + ((to[1] - from[1]) * step) / 4,
      });
      fireEvent.pointerDown(target, point(0));
      for (const step of [1, 2, 3, 4]) fireEvent.pointerMove(document, point(step));
      fireEvent.pointerUp(document, point(4));
    }

    it("turns the chapter across the text, but leaves scrolling alone", async () => {
      serveModule();
      render(<App />);
      const text = await screen.findByText("In");

      // Up and down is scrolling.
      swipe(text, [400, 500], [380, 100]);
      // A short twitch sideways springs back.
      swipe(text, [400, 300], [380, 302]);
      expect(screen.getByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();

      swipe(text, [600, 300], [200, 310]);
      expect(await screen.findByRole("heading", { level: 1, name: "John 2" })).toBeInTheDocument();

      swipe(await screen.findByText(/the third day/), [200, 300], [600, 300]);
      expect(await screen.findByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
    });

    it("does not swipe while text is selected", async () => {
      serveModule();
      render(<App />);
      const text = await screen.findByText("In");
      const selection = window.getSelection();
      selection?.selectAllChildren(text);
      try {
        swipe(text, [600, 300], [200, 300]);
        expect(screen.getByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();
        expect(mockedInvoke).not.toHaveBeenCalledWith(
          "get_chapter",
          expect.objectContaining({ book: "JHN", chapter: 2 }),
        );
      } finally {
        selection?.removeAllRanges();
      }
    });
  });

  describe("Study on a phone", () => {
    let matchMedia: { mockRestore: () => void };
    beforeEach(() => {
      matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
        matches: query === COMPACT,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }));
      useReader.setState({ sidebarOpen: false });
    });
    afterEach(() => matchMedia.mockRestore());

    it("holds the notes, commentary, people and places and map, and opens at the one used last", async () => {
      serveModule();
      const user = userEvent.setup();
      const { container } = render(<App />);
      await screen.findByText("In");
      const shell = container.querySelector(".shell");

      const dock = within(screen.getByRole("navigation", { name: "Places" }));
      await user.click(dock.getByRole("button", { name: "Study" }));
      expect(shell).toHaveAttribute("data-notes", "open");
      const drawer = within(screen.getByRole("complementary", { name: "Study" }));
      expect(drawer.getByRole("tab", { name: "Notes" })).toHaveAttribute("aria-selected", "true");
      expect(drawer.getByRole("region", { name: "Notes" })).toBeInTheDocument();

      await user.click(drawer.getByRole("tab", { name: "Map" }));
      expect(drawer.getByRole("tab", { name: "Map" })).toHaveAttribute("aria-selected", "true");
      expect(drawer.getByRole("group", { name: "Map of the Bible lands" })).toBeInTheDocument();
      expect(drawer.queryByRole("region", { name: "Notes" })).not.toBeInTheDocument();
      expect(localStorage.getItem("bible.study-tool")).toBe(JSON.stringify("map"));

      // The arrow keys move along the tabs.
      await user.keyboard("{ArrowLeft}");
      expect(drawer.getByRole("tab", { name: "People and places" })).toHaveFocus();
      expect(drawer.getByRole("tab", { name: "People and places" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await user.keyboard("{ArrowRight}");

      // The place in the dock goes back to the text; Study opens again at the map.
      await user.click(dock.getByRole("button", { name: "Read John 1" }));
      expect(shell).toHaveAttribute("data-notes", "closed");
      await user.click(dock.getByRole("button", { name: "Study" }));
      expect(shell).toHaveAttribute("data-notes", "open");
      expect(drawer.getByRole("tab", { name: "Map" })).toHaveAttribute("aria-selected", "true");
    });

    it("sets up sync from the settings on home", async () => {
      serveModule();
      const user = userEvent.setup();
      render(<App />);
      await screen.findByText("In");

      const dock = within(screen.getByRole("navigation", { name: "Places" }));
      await user.click(dock.getByRole("button", { name: "Home" }));
      await user.click(await screen.findByRole("button", { name: "Settings" }));
      const settings = within(screen.getByRole("dialog", { name: "Settings" }));
      await user.click(settings.getByRole("button", { name: /^Sync/ }));
      const page = within(screen.getByRole("dialog", { name: "Settings" }));
      expect(page.getByRole("textbox", { name: "Server address" })).toBeInTheDocument();
      await user.click(page.getByRole("button", { name: "Settings" }));
      expect(screen.getByRole("button", { name: "About Sinai" })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Done" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("turns to the notes when a note is started", async () => {
      serveModule();
      useStudy.setState({ tool: "commentary" });
      const user = userEvent.setup();
      const { container } = render(<App />);
      await screen.findByText("In");
      const page = within(screen.getByRole("main"));

      await user.click(page.getByRole("button", { name: "Select verse 2" }));
      await user.click(
        within(screen.getByRole("toolbar", { name: "Verses 2" })).getByRole("button", {
          name: "Note",
        }),
      );
      expect(container.querySelector(".shell")).toHaveAttribute("data-notes", "open");
      const drawer = within(screen.getByRole("complementary", { name: "Study" }));
      expect(drawer.getByRole("tab", { name: "Notes" })).toHaveAttribute("aria-selected", "true");
      expect(drawer.getByRole("textbox", { name: "Note" })).toHaveFocus();
    });
  });

  describe("the workspace of panes", () => {
    /** The text pane that is not the first. */
    const second = () =>
      tabsOf(useWorkspace.getState().root).find(
        (id) => id !== MAIN && useWorkspace.getState().tabs[id]?.kind === "text",
      ) ?? "";

    it("opens the text beside, in a translation of its own that follows the text being read", async () => {
      serveModule({ translations: [info, swedish] });
      const user = userEvent.setup();
      render(<App />);
      await screen.findByRole("heading", { level: 1, name: "John 1" });

      await user.keyboard("{Control>}\\{/Control}");
      expect(await screen.findAllByRole("heading", { level: 1, name: "John 1" })).toHaveLength(2);
      // Each pane has its own translation menu; the second is the new pane's.
      const menus = screen.getAllByRole("button", { name: "Translation: King James Version" });
      expect(menus).toHaveLength(2);
      await user.click(menus[1] as HTMLElement);
      await user.click(screen.getByRole("button", { name: /Svenska 1917/ }));
      expect(await screen.findByText("I begynnelsen var Ordet.")).toBeInTheDocument();
      // The pane used is the one being read; the first stays in its own translation.
      expect(useWorkspace.getState().lead).toBe(second());
      expect(screen.getByRole("heading", { level: 1, name: "John 1" })).toBeInTheDocument();

      await user.click(
        screen.getAllByRole("button", { name: "Next chapter: John 2" })[0] as HTMLElement,
      );
      expect(
        await screen.findByText("And the third day there was a marriage."),
      ).toBeInTheDocument();
      expect(await screen.findByText("Och på tredje dagen var ett bröllop.")).toBeInTheDocument();
      expect(mockedInvoke).toHaveBeenCalledWith("get_chapter", {
        book: "JHN",
        chapter: 2,
        module: "swe1917",
      });
    });

    it("lets a pane go its own way when it is unlinked, and makes the pane read in the lead", async () => {
      serveModule({ translations: [info, swedish] });
      const user = userEvent.setup();
      render(<App />);
      await screen.findByRole("heading", { level: 1, name: "John 1" });
      act(() => {
        useWorkspace.getState().openBeside("text");
      });
      await act(() => useReader.getState().chooseTranslation("swe1917", second()));
      await screen.findByText("I begynnelsen var Ordet.");

      await user.click(screen.getByRole("button", { name: "Unlink Johannes 1" }));
      // Back in the English pane, which leads again.
      fireEvent.pointerDown(screen.getByText("In"));
      expect(useWorkspace.getState().lead).toBe(MAIN);
      await act(() => useReader.getState().goTo({ book: "JHN", chapter: 2 }));
      // In the text itself: the end of a chapter also starts on the next one's first words.
      await screen.findByText("And the third day there was a marriage.", {
        selector: ".scripture *",
      });
      expect(
        screen.queryByText("Och på tredje dagen var ett bröllop.", { selector: ".scripture *" }),
      ).not.toBeInTheDocument();
      expect(screen.getByText("I begynnelsen var Ordet.")).toBeInTheDocument();

      // Pressing in the Swedish pane makes it the one being read.
      fireEvent.pointerDown(screen.getByText("I begynnelsen var Ordet."));
      expect(useWorkspace.getState().lead).toBe(second());
      expect(
        await screen.findByRole("button", { name: "Go to another place. Now reading Johannes 1" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("main")).toHaveTextContent("I begynnelsen var Ordet.");
    });

    it("arranges the panes for study and remembers the arrangement", async () => {
      serveModule({ translations: [info, swedish] });
      const user = userEvent.setup();
      render(<App />);
      await screen.findByRole("heading", { level: 1, name: "John 1" });

      // From the palette, by name.
      await user.keyboard("{Control>}k{/Control}");
      await user.type(screen.getByRole("combobox", { name: "Place or words" }), "compare");
      expect(screen.getByRole("option", { name: /Compare two translations/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await user.keyboard("{Enter}");
      expect(await screen.findByText("I begynnelsen var Ordet.")).toBeInTheDocument();
      expect(screen.queryByRole("complementary", { name: "Notes" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "View" }));
      await user.click(screen.getByRole("button", { name: "With notes" }));
      expect(await screen.findByRole("complementary", { name: "Notes" })).toBeInTheDocument();
      const saved = JSON.parse(localStorage.getItem("bible.workspace") ?? "{}");
      expect(Object.values(saved.tabs).map((tab) => (tab as { kind: string }).kind)).toEqual([
        "text",
        "text",
        "notes",
      ]);
    });

    it("opens and closes the study tools from the menu in the window's bar", async () => {
      serveModule();
      const user = userEvent.setup();
      render(<App />);
      await screen.findByRole("heading", { level: 1, name: "John 1" });
      const row = async (name: RegExp) => {
        await user.click(screen.getByRole("button", { name: "Study" }));
        return screen.getByRole("button", { name });
      };
      const commentaryRow = /^Commentary: /;

      await user.click(await row(commentaryRow));
      expect(await screen.findByRole("tab", { name: /^Commentary/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      // A choice puts the menu away.
      expect(screen.queryByRole("button", { name: commentaryRow })).not.toBeInTheDocument();
      const commentary = await row(commentaryRow);
      expect(commentary).toHaveAttribute("aria-pressed", "true");
      await user.click(commentary);
      expect(screen.queryByRole("tab", { name: /^Commentary/ })).not.toBeInTheDocument();
      expect(await row(commentaryRow)).toHaveAttribute("aria-pressed", "false");
      await user.keyboard("{Escape}");

      // With the notes open, the map joins their pane as a tab, in front of them.
      await user.click(await row(/^Notes: /));
      await user.click(await row(/^Map: /));
      expect(screen.getByRole("tab", { name: /^Map/ })).toHaveAttribute("aria-selected", "true");
      // The notes are behind it: still open, and a press brings them to the front, not away.
      const notes = await row(/^Notes: /);
      expect(notes).toHaveAttribute("aria-pressed", "true");
      await user.click(notes);
      expect(screen.getByRole("tab", { name: /^Notes/ })).toHaveAttribute("aria-selected", "true");
      expect(useNotes.getState().panelOpen).toBe(true);

      await user.click(await row(/^Notes: /));
      expect(useNotes.getState().panelOpen).toBe(false);
      expect(screen.getByRole("tab", { name: /^Map/ })).toHaveAttribute("aria-selected", "true");
    });

    it("keeps the window's bar to what is of use", async () => {
      serveModule();
      const user = userEvent.setup();
      render(<App />);
      await screen.findByRole("heading", { level: 1, name: "John 1" });
      const bar = within(document.querySelector<HTMLElement>(".windowbar") as HTMLElement);

      // Search has its field over the book list, and a button only while that is away.
      expect(bar.queryByRole("button", { name: "Search" })).not.toBeInTheDocument();
      await user.click(bar.getByRole("button", { name: "Hide the book list" }));
      expect(bar.getByRole("button", { name: "Search" })).toBeInTheDocument();

      // Sync is not there while it works, and says so when it does not.
      expect(bar.queryByRole("button", { name: "Not synced" })).not.toBeInTheDocument();
      act(() =>
        useSync.setState({
          status: { server: "https://sync.example", last_sync: null } as never,
          problem: "The server did not answer.",
        }),
      );
      expect(bar.getByRole("button", { name: "Not synced" })).toBeInTheDocument();
      act(() => useSync.setState({ status: null, problem: null }));

      // A text's own options are for telling two apart; one alone is laid out under View.
      expect(screen.queryByRole("button", { name: "Text options" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Open beside" }));
      expect(await screen.findAllByRole("button", { name: "Text options" })).toHaveLength(2);
    });

    it("closes a pane from its tab, but never the last text", async () => {
      serveModule();
      const user = userEvent.setup();
      render(<App />);
      await screen.findByRole("heading", { level: 1, name: "John 1" });
      await user.keyboard("{Control>}{Shift>}n{/Shift}{/Control}");
      expect(await screen.findByRole("complementary", { name: "Notes" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Close Notes" }));
      expect(screen.queryByRole("complementary", { name: "Notes" })).not.toBeInTheDocument();
      expect(useNotes.getState().panelOpen).toBe(false);
      expect(screen.queryByRole("button", { name: "Close John 1" })).not.toBeInTheDocument();
    });
  });

  it("explains how to build the module when it is missing", async () => {
    mockedInvoke.mockRejectedValue("No Bible module was found in C:\\app\\modules.");
    render(<App />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No Bible module was found");
    expect(alert).toHaveTextContent("pnpm modules");
  });
});

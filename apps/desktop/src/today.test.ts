import { describe, expect, it } from "vitest";
import DAILY from "./data/daily.json";
import type { Showing } from "./film";
import { sectionOf } from "./sections";
import {
  filmFor,
  fitted,
  minutesFor,
  nextReading,
  ownFor,
  parseVerse,
  readOn,
  verseFor,
  wasOpened,
  withOpened,
  wordsIn,
} from "./today";
import type { Book, Note, ReadingPlan } from "./types";

const books: Book[] = [
  { code: "GEN", name: "Genesis", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [1, 2] },
];

const at = (date: string, hour = 12) =>
  new Date(`${date}T${String(hour).padStart(2, "0")}:00`).getTime();

describe("minutes", () => {
  it("counts the words of the text, not of its headings, and never says no minutes", () => {
    const chapter = {
      verses: [
        {
          number: 1,
          nodes: [
            { heading: "section" as const, text: "The beginning" },
            { text: "In the  beginning" },
          ],
        },
        { number: 2, nodes: [{ text: "God created" }] },
      ],
    };
    expect(wordsIn(chapter)).toBe(5);
    expect(minutesFor(5)).toBe(1);
    expect(minutesFor(0)).toBe(1);
    expect(minutesFor(221)).toBe(2);
  });

  // The same pieces, counted the same, as `words` is tested with in `crates/core/src/content.rs`:
  // a change to one list is a change to the other.
  it("takes a word to have a letter or a digit in it", () => {
    const counted = (...texts: string[]) =>
      wordsIn({ verses: [{ number: 1, nodes: texts.map((text) => ({ text })) }] });
    for (const [text, count] of [
      ["In the  beginning", 3],
      ["created", 1],
      [".", 0],
      [" , ", 0],
      ["; and", 1],
      ["heaven — and the earth .", 4],
      ["(and", 1],
      ["LORD’s", 1],
      ["“ ” … ¶", 0],
      ["40 days", 2],
      ["3:16", 1],
      ["på jorden är öde", 4],
      ["ἐν ἀρχῇ", 2],
      ["בְּרֵאשִׁית", 1],
      ["", 0],
    ] as const) {
      expect(counted(text), JSON.stringify(text)).toBe(count);
    }
    // A tagged word and the full stop after it, as the King James Version is stored.
    expect(counted("In", " the beginning ", "was")).toBe(4);
    expect(counted("earth", ".")).toBe(1);
  });
});

describe("nextReading", () => {
  it("is the chapter stopped in, and the one after it once that is read", () => {
    const stopped = { book: "GEN", chapter: 3 };
    expect(nextReading(books, stopped, [], null, "2026-12-24")).toEqual({
      target: stopped,
      chapters: [stopped],
      plan: null,
    });
    const read = [{ ...stopped, read: at("2026-12-23") }];
    // On into the next book, by the books' own lists of chapters.
    expect(nextReading(books, stopped, read, null, "2026-12-24")?.target).toEqual({
      book: "JHN",
      chapter: 1,
    });
  });

  it("is what is left of the plan's day, while a plan is followed", () => {
    const plan: ReadingPlan = {
      id: "first-steps-30",
      days: [
        [{ book: "GEN", chapter: 1 }],
        [
          { book: "GEN", chapter: 2 },
          { book: "JHN", chapter: 1 },
        ],
      ],
    };
    const followed = { plan: plan.id, start: "2026-12-20", updated: 0, since: null };
    const read = [
      { book: "GEN", chapter: 1, read: at("2026-12-20") },
      { book: "GEN", chapter: 2, read: at("2026-12-21") },
    ];
    expect(
      nextReading(books, { book: "JHN", chapter: 2 }, read, { plan, followed }, "2026-12-24"),
    ).toEqual({
      target: { book: "JHN", chapter: 1 },
      chapters: [{ book: "JHN", chapter: 1 }],
      plan: { id: plan.id, day: 2, days: 2 },
    });
    // A plan read to its end gives way to where the reader is.
    const all = [...read, { book: "JHN", chapter: 1, read: at("2026-12-22") }];
    expect(
      nextReading(books, { book: "JHN", chapter: 2 }, all, { plan, followed }, "2026-12-24"),
    ).toEqual({
      target: { book: "JHN", chapter: 2 },
      chapters: [{ book: "JHN", chapter: 2 }],
      plan: null,
    });
  });

  it("is nothing where the translation has no such chapter", () => {
    expect(nextReading(books, { book: "TOB", chapter: 1 }, [], null, "2026-12-24")).toBeNull();
  });
});

describe("the verse for the day", () => {
  it("has a verse for every day of the year, the 29th of February too", () => {
    const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].flatMap((length, month) =>
      Array.from(
        { length },
        (_, day) => `${String(month + 1).padStart(2, "0")}-${String(day + 1).padStart(2, "0")}`,
      ),
    );
    expect(Object.keys(DAILY)).toEqual(days);
    const all = Object.values(DAILY);
    expect(all.every((reference) => parseVerse(reference) !== null)).toBe(true);
    expect(new Set(all).size).toBe(all.length);
  });

  it("keeps to verses every bundled Bible has under the same number", () => {
    const verses = Object.values(DAILY).map(parseVerse);
    expect(
      verses.filter((verse) => sectionOf({ code: verse?.book ?? "" }).id === "apocrypha"),
    ).toEqual([]);
    // The Swedish Bible counts the title of these psalms as their first verse.
    const titled = new Set([
      3, 4, 5, 6, 7, 8, 9, 12, 18, 19, 20, 21, 22, 30, 31, 34, 36, 38, 39, 40, 41, 42, 44, 45, 46,
      47, 48, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 67, 68, 69, 70, 75, 76,
      77, 80, 81, 83, 84, 85, 88, 89, 92, 102, 108, 140, 142,
    ]);
    expect(verses.filter((verse) => verse?.book === "PSA" && titled.has(verse.chapter))).toEqual(
      [],
    );
  });

  it("is the same for a date in any year", () => {
    expect(verseFor("2026-12-24")).toEqual({ book: "LUK", chapter: 2, from: 10, to: 10 });
    expect(verseFor("2026-12-25")).toEqual({ book: "LUK", chapter: 2, from: 11, to: 11 });
    expect(verseFor("2031-12-24")).toEqual(verseFor("2026-12-24"));
    expect(verseFor("2028-02-29")).toEqual({ book: "PSA", chapter: 118, from: 24, to: 24 });
    expect(verseFor("2026-01-01")).toEqual({ book: "LAM", chapter: 3, from: 22, to: 23 });
    expect(verseFor("nonsense")).toBeNull();
  });

  it("reads a verse and a run of verses, and nothing else", () => {
    expect(parseVerse("1JN 4:19")).toEqual({ book: "1JN", chapter: 4, from: 19, to: 19 });
    expect(parseVerse("PSA 23:1-3")).toEqual({ book: "PSA", chapter: 23, from: 1, to: 3 });
    expect(parseVerse("John 3:16")).toBeNull();
  });
});

describe("ownFor", () => {
  const note = (id: string, created: number, body = "A thought"): Note => ({
    id,
    title: null,
    body,
    passage: null,
    created,
    updated: created,
  });
  const mine = {
    highlights: [
      { book: "JHN", chapter: 1, verse: 1, colour: "yellow" as const, marked: at("2026-11-01") },
      { book: "JHN", chapter: 1, verse: 2, colour: "yellow" as const, marked: at("2026-11-01") },
    ],
    favourites: [{ book: "GEN", chapter: 1, verse: 1, added: at("2026-10-01") }],
    notes: [note("a", at("2026-09-01")), note("empty", at("2026-09-02"), " ")],
  };

  it("is nothing when the reader has made nothing", () => {
    expect(ownFor("2026-12-24", { highlights: [], favourites: [], notes: [] })).toBeNull();
  });

  it("is the same all day and comes round to everything, verses side by side as one", () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 9; day++) {
      const date = `2026-12-${String(day).padStart(2, "0")}`;
      const own = ownFor(date, mine);
      expect(own).toEqual(ownFor(date, mine));
      if (own === null) throw new Error("something of the reader's own was expected");
      seen.add(
        own.kind === "note" ? own.note.id : `${own.kind} ${own.passage.from}-${own.passage.to}`,
      );
    }
    expect([...seen].sort()).toEqual(["a", "favourite 1-1", "highlight 1-2"]);
  });

  it("leaves what was made on the day itself for another day", () => {
    const today = { highlights: [], favourites: [], notes: [note("new", at("2026-12-24", 8))] };
    expect(ownFor("2026-12-24", today)).toBeNull();
    expect(ownFor("2026-12-25", today)).toMatchObject({ kind: "note" });
  });
});

describe("filmFor", () => {
  const film = (chapter: number): Showing => ({
    book: "GEN",
    chapter,
    folder: `genesis-${chapter}`,
    minutes: 6,
    cover: "",
    tone: { paper: [], ink: [], ember: [] } as unknown as Showing["tone"],
  });
  const films = [film(1), film(2)];

  it("offers the first film not watched yet", () => {
    expect(filmFor(films, [], "2026-12-24")).toEqual({ film: films[0], done: false });
    const watched = [{ book: "GEN", chapter: 1, watched: at("2026-12-20") }];
    expect(filmFor(films, watched, "2026-12-24")).toEqual({ film: films[1], done: false });
  });

  it("keeps the one watched today on the list, done, and offers none once all are watched", () => {
    const watched = [
      { book: "GEN", chapter: 2, watched: at("2026-12-24") },
      { book: "GEN", chapter: 1, watched: at("2026-12-20") },
    ];
    expect(filmFor(films, watched, "2026-12-24")).toEqual({ film: films[1], done: true });
    expect(filmFor(films, watched, "2026-12-25")).toBeNull();
  });
});

describe("what was opened", () => {
  it("remembers what was opened for a week, each row once", () => {
    let opened = withOpened({}, "2026-12-17", "verse");
    opened = withOpened(opened, "2026-12-18", "own");
    opened = withOpened(opened, "2026-12-24", "verse");
    opened = withOpened(opened, "2026-12-24", "verse");
    expect(opened).toEqual({ "2026-12-18": ["own"], "2026-12-24": ["verse"] });
    expect(wasOpened(opened, "2026-12-24", "verse")).toBe(true);
    expect(wasOpened(opened, "2026-12-24", "own")).toBe(false);
  });

  it("finds the chapters read on a day", () => {
    const read = [
      { book: "GEN", chapter: 2, read: at("2026-12-24", 7) },
      { book: "GEN", chapter: 1, read: at("2026-12-23", 23) },
    ];
    expect(readOn(read, "2026-12-24").map((entry) => entry.chapter)).toEqual([2]);
  });
});

describe("a day of so many minutes", () => {
  const row = (id: string, minutes: number | null) => ({ id, minutes });
  const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
  const day = [row("read", 9), row("season", 4), row("verse", 1), row("own", 1), row("film", 5)];

  it("counts the rows that fit, in their order, and sets the rest apart", () => {
    const [counted, more] = fitted(day, 15);
    expect(ids(counted)).toEqual(["read", "season", "verse", "own"]);
    expect(ids(more)).toEqual(["film"]);
    // A short row counts where a longer one before it does not.
    const [short, rest] = fitted(day, 10);
    expect(ids(short)).toEqual(["read", "verse"]);
    expect(ids(rest)).toEqual(["season", "own", "film"]);
    expect(fitted(day, 30)).toEqual([day, []]);
  });

  it("counts the reading whatever it takes, wherever it stands", () => {
    const [counted, more] = fitted(day, 5);
    expect(ids(counted)).toEqual(["read"]);
    expect(more).toHaveLength(4);
    // A reader who likes to watch has the film first: the reading still counts before it.
    const watching = [row("film", 5), row("read", 9), row("verse", 1)];
    expect(ids(fitted(watching, 10)[0])).toEqual(["read", "verse"]);
    expect(ids(fitted(watching, 15)[0])).toEqual(["film", "read", "verse"]);
    // With no reading, the first row is the day's.
    expect(ids(fitted([row("season", 7), row("verse", 1)], 5)[0])).toEqual(["season"]);
    expect(fitted([], 5)).toEqual([[], []]);
  });

  it("places no row before it is counted, nor the rows after it", () => {
    expect(fitted([row("read", null), row("verse", 1)], 10)).toEqual([[row("read", null)], []]);
    // What the season's chapter takes decides whether the verse still fits.
    const day = (season: number | null) => [
      row("read", 8),
      row("season", season),
      row("verse", 1),
      row("film", 6),
    ];
    expect(fitted(day(null), 10)).toEqual([[row("read", 8)], []]);
    const [counted, more] = fitted(day(2), 10);
    expect(ids(counted)).toEqual(["read", "season"]);
    expect(ids(more)).toEqual(["verse", "film"]);
  });
});

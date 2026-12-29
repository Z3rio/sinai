import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  addressOf,
  askedBy,
  askedByApp,
  askedNow,
  placeAsked,
  placeBy,
  placeOpened,
  questionAt,
  type Showing,
  showAddress,
  slugOf,
  titleOf,
  verseLink,
} from "./address";
import * as api from "./api";
import { QUESTIONS, questionBy } from "./learn";
import type { Book, ModuleInfo } from "./types";

vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  listBooks: vi.fn(),
  verseInTranslations: vi.fn(),
}));

const kjv: ModuleInfo = {
  id: "kjv",
  name: "King James Version",
  abbreviation: "KJV",
  language: "en",
  license: "Public Domain",
  source: null,
};
const books: Book[] = [
  { code: "1SA", name: "1 Samuel", group: "old_testament", chapters: [1, 2, 3] },
  { code: "JHN", name: "John", group: "new_testament", chapters: [1, 2, 3] },
  { code: "ESG", name: "Esther (Greek)", group: "deuterocanon", chapters: [10, 11] },
];
const showing = (page: Showing["page"], book = "JHN", chapter = 3): Showing => ({
  info: kjv,
  books,
  page,
  location: { book, chapter },
});

describe("a book's name in an address", () => {
  // The same names and spellings as crates/cli/src/pages.rs tests: the two must agree.
  it.each([
    ["John", "john"],
    ["1 Samuel", "1-samuel"],
    ["Song of Solomon", "song-of-solomon"],
    ["Esther (Greek)", "esther-greek"],
    ["Första Moseboken", "forsta-moseboken"],
    ["Höga visan", "hoga-visan"],
    ["Asarjas bön och de tre männens lovsång", "asarjas-bon-och-de-tre-mannens-lovsang"],
    ["Tillägg till Ester", "tillagg-till-ester"],
  ])("spells %s as %s", (name, slug) => {
    expect(slugOf(name)).toBe(slug);
  });
});

describe("reading an address", () => {
  it("asks for nothing at the top, or outside the folder", () => {
    expect(askedBy("/read/", "/read/", "")).toBeNull();
    expect(askedBy("/read/", "/privacy", "")).toBeNull();
    expect(askedBy("/read/", "/read/kjv/john/3/more", "")).toBeNull();
  });

  it("reads home's places, which ask for no book", () => {
    expect(placeBy("/read/", "/read/")).toBe("today");
    expect(placeBy("/read/", "/read/watch")).toBe("watch");
    expect(placeBy("/read/", "/read/stats")).toBe("stats");
    expect(placeBy("/read/", "/read/explore")).toBe("explore");
    expect(placeBy("/read/", "/read/yours/")).toBe("yours");
    expect(placeBy("/read/", "/read/kjv")).toBeNull();
    expect(placeBy("/read/", "/watch")).toBeNull();
    expect(askedBy("/read/", "/read/plans", "")).toBeNull();
  });

  it("reads a question on Learn, each at an address that must not change", () => {
    // The pages are found by these (crates/cli/src/pages/learn.rs): a question asked in other
    // words would leave the old address with nothing at it.
    expect(QUESTIONS.map((question) => slugOf(question.asks))).toEqual([
      "does-god-exist",
      "who-was-jesus",
      "why-did-jesus-have-to-die",
      "did-jesus-really-rise-from-the-dead",
      "what-does-it-mean-to-be-saved",
      "why-does-god-allow-suffering",
      "can-you-trust-the-bible",
      "why-are-there-so-many-churches",
      "what-happens-when-you-die",
      "what-is-hell",
      "how-should-you-live-your-life",
    ]);
    expect(questionAt("/read/", "/read/learn/what-is-hell")?.id).toBe("hell");
    expect(placeBy("/read/", "/read/learn/what-is-hell")).toBe("learn");
    expect(askedBy("/read/", "/read/learn/what-is-hell", "")).toBeNull();
    expect(questionAt("/read/", "/read/learn")).toBeNull();
    expect(questionAt("/read/", "/read/learn/what-is-love")).toBeNull();
  });

  it("reads a chapter, a verse and a book's page", () => {
    expect(askedBy("/read/", "/read/kjv/john/3", "#v16")).toEqual({
      translation: "kjv",
      book: "john",
      chapter: 3,
      verse: 16,
    });
    expect(askedBy("/read/", "/read/kjv/john/", "")).toEqual({
      translation: "kjv",
      book: "john",
      chapter: null,
      verse: null,
    });
    expect(askedBy("/read/", "/read/kjv/john/three", "#top")?.chapter).toBeNull();
  });

  it("finds the place among the books, and drops a chapter the book lacks", () => {
    const ask = (path: string, hash = "") => {
      const address = askedBy("/read/", path, hash);
      return address === null ? null : placeAsked(books, address);
    };
    expect(ask("/read/kjv/1-samuel/2", "#v5")).toEqual({ book: "1SA", chapter: 2, verse: 5 });
    expect(ask("/read/kjv/esther-greek/1", "#v5")).toEqual({
      book: "ESG",
      chapter: null,
      verse: null,
    });
    expect(ask("/read/kjv/enoch/1")).toBeNull();
    expect(ask("/read/kjv")).toBeNull();
  });
});

describe("an address in the app's own scheme", () => {
  it("is the web's address under another name, and nothing else", () => {
    expect(askedByApp("sinai://read/kjv/john/3#v16")).toEqual({
      translation: "kjv",
      book: "john",
      chapter: 3,
      verse: 16,
    });
    expect(askedByApp("sinai://read/kjv/john/3")?.verse).toBeNull();
    expect(askedByApp("sinai://read/")).toBeNull();
    expect(askedByApp("https://www.sinaibible.com/read/kjv/john/3")).toBeNull();
  });

  // The plugin is told of the scheme in one file and the iPhone in another (docs/apple.md).
  it("is a scheme the iPhone app names", () => {
    // From apps/desktop, where the tests are run.
    const file = (name: string) => readFileSync(`src-tauri/${name}`, "utf8");
    const config = JSON.parse(file("tauri.conf.json")) as {
      identifier: string;
      plugins: { "deep-link": { mobile: { scheme: string[] }[] } };
    };
    const schemes = config.plugins["deep-link"].mobile.flatMap((link) => link.scheme);
    expect(schemes).toEqual(["sinai"]);
    const named =
      /<key>CFBundleURLTypes<\/key>\s*<array>([\s\S]*?)<\/array>\s*<\/dict>\s*<\/array>/.exec(
        file("Info.ios.plist"),
      )?.[1];
    for (const scheme of schemes) {
      expect(named).toContain(`<string>${config.identifier}.${scheme}</string>`);
      expect(named).toMatch(
        new RegExp(`<key>CFBundleURLSchemes</key>\\s*<array>\\s*<string>${scheme}</string>`),
      );
    }
  });

  it("leads to the verse in the translation being read, without asking when it is the same", async () => {
    expect(await placeOpened("sinai://read/kjv/john/3#v16", "kjv", books)).toEqual({
      book: "JHN",
      chapter: 3,
      verse: 16,
    });
    expect(await placeOpened("sinai://read/kjv/john/9#v1", "kjv", books)).toBeNull();
    expect(api.listBooks).not.toHaveBeenCalled();
  });

  it("finds the book and the verse as the address's translation names and counts them", async () => {
    vi.mocked(api.listBooks).mockResolvedValue([{ ...books[1], name: "Johannes" } as Book]);
    vi.mocked(api.verseInTranslations).mockResolvedValue([
      { module: "swe1917", chapter: 3, verse: 16, text: "", sure: true },
      { module: "kjv", chapter: 2, verse: 1, text: "", sure: true },
    ]);
    expect(await placeOpened("sinai://read/swe1917/johannes/3#v16", "kjv", books)).toEqual({
      book: "JHN",
      chapter: 2,
      verse: 1,
    });
    expect(api.listBooks).toHaveBeenCalledWith("swe1917");
    expect(api.verseInTranslations).toHaveBeenCalledWith("JHN", 3, 16, "swe1917");

    // A translation the app does not have names no book.
    vi.mocked(api.listBooks).mockRejectedValue(new Error("no such translation"));
    expect(await placeOpened("sinai://read/other/john/3#v16", "kjv", books)).toBeNull();
  });
});

describe("the address of what is shown", () => {
  it("is the folder at home, the book for its page and the chapter for the text", () => {
    expect(addressOf("/read/", showing({ kind: "home" }))).toBe("/read/");
    expect(addressOf("/read/", showing({ kind: "home", place: "plans" }))).toBe("/read/plans");
    const question = questionBy("hell") ?? null;
    const learn = { ...showing({ kind: "home", place: "learn" }), question };
    expect(addressOf("/read/", learn)).toBe("/read/learn/what-is-hell");
    // It stays open while the reader is elsewhere, which has an address of its own.
    expect(addressOf("/read/", { ...showing({ kind: "home" }), question })).toBe("/read/");
    expect(addressOf("/read/", { ...showing({ kind: "text" }), question })).toBe(
      "/read/kjv/john/3",
    );
    expect(addressOf("/read/", showing({ kind: "book", book: "1SA" }))).toBe("/read/kjv/1-samuel");
    expect(addressOf("/read/", showing({ kind: "text" }))).toBe("/read/kjv/john/3");
  });

  it("is read back as the same place", () => {
    const address = askedBy(
      "/read/",
      addressOf("/read/", showing({ kind: "text" }, "ESG", 11)),
      "",
    );
    expect(address === null ? null : placeAsked(books, address)).toEqual({
      book: "ESG",
      chapter: 11,
      verse: null,
    });
  });

  it("titles the tab as the ready-made page is titled", () => {
    expect(titleOf(showing({ kind: "home" }))).toBe("Read the Bible online · Sinai");
    expect(titleOf(showing({ kind: "home", place: "watch" }))).toBe("Watch · Sinai");
    const learn = showing({ kind: "home", place: "learn" });
    expect(titleOf(learn)).toBe("Questions about Christianity · Sinai");
    expect(titleOf({ ...learn, question: questionBy("hell") ?? null })).toBe(
      "What is hell? · Sinai",
    );
    expect(titleOf(showing({ kind: "book", book: "JHN" }))).toBe(
      "John · King James Version (KJV) · Sinai",
    );
    expect(titleOf(showing({ kind: "text" }))).toBe("John 3 · King James Version (KJV) · Sinai");
    // One of the Psalms is a Psalm, though its address keeps the book's name.
    const psalm = {
      ...showing({ kind: "text" }, "PSA", 23),
      books: [{ code: "PSA", name: "Psalms", group: "old_testament", chapters: [23] }] as Book[],
    };
    expect(titleOf(psalm)).toBe("Psalm 23 · King James Version (KJV) · Sinai");
    expect(addressOf("/read/", psalm)).toBe("/read/kjv/psalms/23");
  });

  it("links to a verse on the web, but not in a Bible only this reader has", () => {
    const at = { book: "JHN", chapter: 3 };
    expect(verseLink(kjv, books, at, 16)).toBe("https://www.sinaibible.com/read/kjv/john/3#v16");
    expect(verseLink({ ...kjv, id: "mine" }, books, at, 16)).toBeNull();
  });

  it("adds a step for Back at each new place, but not to put the first address right", () => {
    const steps = history.length;
    showAddress(showing({ kind: "text" }), true);
    expect(location.pathname).toBe("/kjv/john/3");
    expect(history.length).toBe(steps);
    showAddress(showing({ kind: "text" }), false);
    expect(history.length).toBe(steps);
    showAddress(showing({ kind: "text" }, "JHN", 2), false);
    expect(history.length).toBe(steps + 1);
    expect(askedNow()).toEqual({ translation: "kjv", book: "john", chapter: 2, verse: null });
  });
});

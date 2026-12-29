// Sinai on the web gives every place an address of its own under the folder it is served from:
// /read/ is Today, /read/learn, /read/watch, /read/explore, /read/plans, /read/stats and
// /read/yours home's other places, /read/kjv/john a book's page and /read/kjv/john/3 a chapter, with #v16 for a
// verse; /read/learn/what-is-hell is a question on Learn. The app opens where the
// address says and keeps the address at what is being read, so a chapter can be shared as a link.
// The server has a ready-made page at each book and chapter, at Learn and at each of its questions
// (crates/cli/src/pages.rs), which spells the books and the titles the same way: change them
// together. Home's other places are all served the first page (the routes in
// .github/workflows/ci.yml).

import { listBooks, verseInTranslations } from "./api";
import { QUESTIONS } from "./learn/questions";
import type { Question } from "./learn/types";
import { chapterBook } from "./navigation";
import type { HomePlace, Page } from "./store";
import type { Book, Location, ModuleInfo } from "./types";

/** A book's name as an address spells it: "1 Samuel" is 1-samuel, "Höga visan" hoga-visan. */
export function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** What an address asks for. */
export interface Asked {
  translation: string;
  /** The book, as the address spells it. */
  book: string | null;
  chapter: number | null;
  verse: number | null;
}

/** Home's places that have an address of their own; Today is the top. */
const PLACES: readonly HomePlace[] = ["learn", "watch", "explore", "plans", "stats", "yours"];

/** The question on Learn an address names, spelled as it is asked: /read/learn/what-is-hell. */
export function questionAt(base: string, path: string): Question | null {
  const learn = `${base}learn/`;
  if (!path.startsWith(learn)) return null;
  const asks = path.slice(learn.length).replace(/\/$/, "");
  return QUESTIONS.find((question) => slugOf(question.asks) === asks) ?? null;
}

/** The place of home an address names: Today at the top, null anywhere else. */
export function placeBy(base: string, path: string): HomePlace | null {
  if (!path.startsWith(base)) return null;
  if (questionAt(base, path) !== null) return "learn";
  const rest = path.slice(base.length).replace(/\/$/, "");
  return rest === "" ? "today" : (PLACES.find((place) => place === rest) ?? null);
}

/** Reads an address: its path under `base` and the part after `#`. Null at one of home's places. */
export function askedBy(base: string, path: string, hash: string): Asked | null {
  if (!path.startsWith(base) || placeBy(base, path) !== null) return null;
  const [translation, book, chapter, ...more] = path
    .slice(base.length)
    .split("/")
    .filter((part) => part !== "");
  if (translation === undefined || more.length > 0) return null;
  const number = (text: string | undefined) =>
    text !== undefined && /^[1-9]\d*$/.test(text) ? Number(text) : null;
  return {
    translation,
    book: book ?? null,
    chapter: number(chapter),
    verse: number(/^#v(\d+)$/.exec(hash)?.[1]),
  };
}

/** The address this page was opened at. Null at the top, and anywhere but on the web. */
export const asked: Asked | null =
  import.meta.env.MODE === "web" && typeof location !== "undefined"
    ? askedBy(import.meta.env.BASE_URL, location.pathname, location.hash)
    : null;

/** The place of home this page was opened at. Null at a book or a chapter, and off the web. */
export const askedPlace: HomePlace | null =
  import.meta.env.MODE === "web" && typeof location !== "undefined"
    ? placeBy(import.meta.env.BASE_URL, location.pathname)
    : null;

/** The question on Learn this page was opened at. */
export const askedQuestion: Question | null =
  import.meta.env.MODE === "web" && typeof location !== "undefined"
    ? questionAt(import.meta.env.BASE_URL, location.pathname)
    : null;

/**
 * The place an address asks for among a translation's books: a book, and a chapter of it if
 * the address names one the book has. Null when the translation has no such book.
 */
export function placeAsked(
  books: readonly Book[],
  address: Asked,
): { book: string; chapter: number | null; verse: number | null } | null {
  const book = books.find((candidate) => slugOf(candidate.name) === address.book);
  if (book === undefined) return null;
  const chapter =
    address.chapter !== null && book.chapters.includes(address.chapter) ? address.chapter : null;
  return { book: book.code, chapter, verse: chapter === null ? null : address.verse };
}

/** What a press on the day's reminder opens the app with (`reminder.ts`): Today. */
export const TODAY = "sinai://today";

/** The app's own scheme, which a widget's verse is at: the web's address under another name. */
const APP = "sinai://read/";

/** Reads an address in the app's own scheme, `sinai://read/kjv/john/3#v16`: null for any other. */
export function askedByApp(url: string): Asked | null {
  if (!url.startsWith(APP)) return null;
  const [path = "", verse] = url.slice(APP.length).split("#");
  return askedBy("/", `/${path}`, verse === undefined ? "" : `#${verse}`);
}

/**
 * Where an address in the app's own scheme leads for a reader of the translation `mine`, whose
 * books are `books`: the same verse in that translation, since a press on a widget changes no
 * setting. The address names the book and counts the verses as its own translation does, so both
 * are looked up there. Null when it names no chapter the reader's translation has.
 */
export async function placeOpened(
  url: string,
  mine: string,
  books: readonly Book[],
): Promise<{ book: string; chapter: number; verse?: number } | null> {
  const asked = askedByApp(url);
  if (asked === null) return null;
  const same = asked.translation === mine;
  const theirs = same ? books : await listBooks(asked.translation).catch(() => []);
  const place = placeAsked(theirs, asked);
  if (place === null || place.chapter === null) return null;
  let { chapter, verse } = place;
  if (!same && verse !== null) {
    const all = await verseInTranslations(place.book, chapter, verse, asked.translation).catch(
      () => [],
    );
    const here = all.find((entry) => entry.module === mine);
    if (here !== undefined) ({ chapter, verse } = here);
  }
  const book = books.find((candidate) => candidate.code === place.book);
  if (book === undefined || !book.chapters.includes(chapter)) return null;
  return { book: book.code, chapter, ...(verse === null ? {} : { verse }) };
}

/** What the leading pane shows, as its address and the tab's title say it. */
export interface Showing {
  info: ModuleInfo;
  books: readonly Book[];
  page: Page;
  location: Location;
  /** The question open on Learn. */
  question?: Question | null;
}

/** The question being shown: the one open on Learn, while Learn is. */
const questionOf = ({ page, question }: Showing): Question | null =>
  page.kind === "home" && page.place === "learn" ? (question ?? null) : null;

/** The book being shown: the one whose page it is, or the one being read. Null at home. */
function bookOf({ books, page, location }: Showing): Book | null {
  if (page.kind === "home") return null;
  const code = page.kind === "book" ? page.book : location.book;
  return books.find((candidate) => candidate.code === code) ?? null;
}

export function addressOf(base: string, showing: Showing): string {
  const question = questionOf(showing);
  if (question !== null) return `${base}learn/${slugOf(question.asks)}`;
  const book = bookOf(showing);
  if (book === null)
    return `${base}${showing.page.kind === "home" ? (showing.page.place ?? "") : ""}`;
  const chapter = showing.page.kind === "text" ? `/${showing.location.chapter}` : "";
  return `${base}${showing.info.id}/${slugOf(book.name)}${chapter}`;
}

/** The web version, which a link sent from any app leads to. */
const WEB = "https://www.sinaibible.com/read/";
/** The translations it has: the ones every app comes with (`pnpm modules`). */
const ON_THE_WEB = ["bsb", "kjv", "swe1917"];

/** A link to a verse that opens in any browser; none in a Bible the reader added. */
export function verseLink(
  info: ModuleInfo,
  books: readonly Book[],
  location: Location,
  verse: number,
): string | null {
  if (!ON_THE_WEB.includes(info.id)) return null;
  return `${addressOf(WEB, { info, books, page: { kind: "text" }, location })}#v${verse}`;
}

export function titleOf(showing: Showing): string {
  const question = questionOf(showing);
  if (question !== null) return `${question.asks} · Sinai`;
  const book = bookOf(showing);
  if (book === null) {
    const place = showing.page.kind === "home" ? showing.page.place : undefined;
    if (place === "learn") return "Questions about Christianity · Sinai";
    return place === undefined
      ? "Read the Bible online · Sinai"
      : `${place[0]?.toUpperCase()}${place.slice(1)} · Sinai`;
  }
  const at =
    showing.page.kind === "text"
      ? `${chapterBook([book], book.code)} ${showing.location.chapter}`
      : book.name;
  const { name, abbreviation } = showing.info;
  return `${at} · ${name} (${abbreviation}) · Sinai`;
}

/** The address the page is at now. */
export function askedNow(): Asked | null {
  return askedBy(import.meta.env.BASE_URL, location.pathname, location.hash);
}

/** The place of home the page is at now, if it is at one. */
export function placeNow(): HomePlace | null {
  return placeBy(import.meta.env.BASE_URL, location.pathname);
}

/** The question on Learn the page is at now, if it is at one. */
export function questionNow(): Question | null {
  return questionAt(import.meta.env.BASE_URL, location.pathname);
}

/**
 * Keeps the address and the tab's title at what is being shown. Each place the reader goes on to
 * is a step the browser's Back returns from; `replace` puts the address right without one.
 */
export function showAddress(showing: Showing, replace: boolean): void {
  const address = addressOf(import.meta.env.BASE_URL, showing);
  if (address !== location.pathname) {
    if (replace) history.replaceState(null, "", address);
    else history.pushState(null, "", address);
  }
  document.title = titleOf(showing);
}

/**
 * The page as the server sent it lies over the app until the app shows the same place, so a
 * reader who came for a chapter reads it at once. Takes it away, and says which verse the
 * reader had reached in it, if they had read on into the verses; above them the app is scrolled
 * as far as the page was. The app's text stands still: it does not enter as a new chapter does.
 */
export function leaveAhead(): number | null {
  const ahead = document.getElementById("ahead");
  if (ahead === null) return null;
  const reached =
    ahead.scrollTop === 0
      ? undefined
      : [...ahead.querySelectorAll<HTMLElement>(".verse[id]")].find(
          (verse) => verse.getBoundingClientRect().bottom > 0,
        );
  const seen = reached !== undefined && reached.getBoundingClientRect().top < innerHeight / 3;
  const { scrollTop } = ahead;
  ahead.remove();
  // Tests have no animations to ask for.
  for (const animation of document.getAnimations?.() ?? []) {
    if (animation instanceof CSSAnimation && /^(chapter|text)-in$/.test(animation.animationName)) {
      animation.finish();
    }
  }
  if (seen) return Number(reached.id.slice(1));
  const scroller = document.querySelector(".page, .book, .question")?.closest(".scroller");
  if (scroller) scroller.scrollTop = scrollTop;
  return null;
}

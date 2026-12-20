import type { Book } from "./types";

export type SectionId =
  "law" | "history" | "poetry" | "prophets" | "gospels" | "letters" | "revelation" | "apocrypha";

/**
 * A part of the canon. Each has a colour of its own, given as a hue and a strength; the app
 * takes on the colour of the part being read. Lightness is decided by the theme, in app.css.
 */
export interface Section {
  id: SectionId;
  label: string;
  hue: number;
  chroma: number;
}

export const SECTIONS: readonly Section[] = [
  { id: "law", label: "Law", hue: 155, chroma: 0.12 },
  { id: "history", label: "History", hue: 80, chroma: 0.12 },
  { id: "poetry", label: "Poetry", hue: 305, chroma: 0.12 },
  { id: "prophets", label: "Prophets", hue: 38, chroma: 0.13 },
  { id: "gospels", label: "Gospels & Acts", hue: 258, chroma: 0.13 },
  { id: "letters", label: "Letters", hue: 200, chroma: 0.1 },
  { id: "revelation", label: "Revelation", hue: 352, chroma: 0.13 },
  { id: "apocrypha", label: "Apocrypha", hue: 270, chroma: 0.065 },
];

const BOOKS: Record<Exclude<SectionId, "apocrypha">, string> = {
  law: "GEN EXO LEV NUM DEU",
  history: "JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST",
  poetry: "JOB PSA PRO ECC SNG",
  prophets: "ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL",
  gospels: "MAT MRK LUK JHN ACT",
  letters: "ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD",
  revelation: "REV",
};

const BY_CODE = new Map<string, Section>();
for (const section of SECTIONS) {
  if (section.id === "apocrypha") continue;
  for (const code of BOOKS[section.id].split(" ")) {
    BY_CODE.set(code, section);
  }
}

const APOCRYPHA = SECTIONS.find((section) => section.id === "apocrypha") ?? {
  id: "apocrypha",
  label: "Apocrypha",
  hue: 270,
  chroma: 0.065,
};

/** The part of the canon a book belongs to. Anything outside the 66 books is Apocrypha. */
export function sectionOf(book: Pick<Book, "code">): Section {
  return BY_CODE.get(book.code) ?? APOCRYPHA;
}

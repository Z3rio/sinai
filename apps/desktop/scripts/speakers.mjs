// Who speaks in the Bible, for Recall's "Who said this?" (src/quiz.ts), from Glyssen's list of
// the characters who speak in each verse (data/sources/glyssen, MIT, SIL and Faith Comes By
// Hearing). Run by `pnpm prepare:speakers`; its output is committed.
//
// Writes { names, books }: `names` are the speakers, those who speak most first; `books[code]`
// has `said`, the verses that are wholly one speaker's words, as [chapter, verse, name], and
// `speak`, who speaks in the book, most often first, to offer beside the right one.

import { readFileSync, writeFileSync } from "node:fs";

const [from, to] = process.argv.slice(2);
if (from === undefined || to === undefined) {
  console.error("usage: node speakers.mjs CharacterVerse.txt speakers.json");
  process.exit(1);
}

/** Quotations proper: what a character says aloud, in the verse. */
const SPOKEN = new Set(["Normal", "Dialogue"]);
/** Kinds of line that do not stop a verse being one speaker's words. */
const ASIDE = new Set(["Quotation", "Indirect", "Hypothetical", "Alternate"]);

/**
 * The name to show, or null for a speaker not worth asking about: "Peter (Simon)" is Peter,
 * "Solomon, king" is Solomon. Lines shared by several ("Moses/Aaron") and speakers known only
 * by a description ("man of God from Judah") are left out.
 */
function speakerName(id) {
  if (id.includes("/") || id.startsWith("narrator") || id === "Needs Review") return null;
  const name = id
    .replace(/\s*\(.*?\)/g, "")
    .split(",")[0]
    .trim();
  return /^\p{Lu}/u.test(name) ? name : null;
}

const verses = new Map();
for (const line of readFileSync(from, "utf8").split(/\r?\n/)) {
  const [book, chapter, verse, id, , , kind, , , position] = line.split("\t");
  if (book === undefined || book.startsWith("#") || id === undefined) continue;
  if (!/^\d+$/.test(chapter) || !/^\d+$/.test(verse)) continue;
  const key = `${book} ${chapter} ${verse}`;
  const entry = verses.get(key) ?? { book, chapter: +chapter, verse: +verse, lines: [] };
  entry.lines.push({ id, kind, position });
  verses.set(key, entry);
}

const told = new Map();
const tally = (map, name) => map.set(name, (map.get(name) ?? 0) + 1);
const books = {};
const bookOf = (code) => {
  books[code] ??= { said: [], speakers: new Map() };
  return books[code];
};

for (const { book, chapter, verse, lines } of verses.values()) {
  const spoken = lines.filter((line) => SPOKEN.has(line.kind));
  for (const line of spoken) {
    const name = speakerName(line.id);
    if (name !== null) tally(bookOf(book).speakers, name);
  }
  const only = spoken.length === 1 ? spoken[0] : undefined;
  if (only === undefined || only.position !== "EntireVerse") continue;
  if (lines.some((line) => !SPOKEN.has(line.kind) && !ASIDE.has(line.kind))) continue;
  const name = speakerName(only.id);
  if (name === null) continue;
  bookOf(book).said.push([chapter, verse, name]);
  tally(told, name);
}

// Everyone who speaks, by how often they speak a whole verse, then by name.
const everyone = new Map();
for (const { speakers } of Object.values(books)) {
  for (const [name, count] of speakers) everyone.set(name, (everyone.get(name) ?? 0) + count);
}
const names = [...everyone.keys()].sort(
  (a, b) =>
    (told.get(b) ?? 0) - (told.get(a) ?? 0) ||
    everyone.get(b) - everyone.get(a) ||
    a.localeCompare(b),
);
const index = new Map(names.map((name, at) => [name, at]));

const out = { names, books: {} };
for (const [code, { said, speakers }] of Object.entries(books)) {
  out.books[code] = {
    said: said
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(([chapter, verse, name]) => [chapter, verse, index.get(name)]),
    speak: [...speakers.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => index.get(name)),
  };
}
writeFileSync(to, `${JSON.stringify(out)}\n`);
const count = Object.values(out.books).reduce((sum, book) => sum + book.said.length, 0);
console.log(`${count} verses by ${told.size} speakers, ${names.length} names, to ${to}`);

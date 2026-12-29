// Mirrors of the types `bible-core` sends over the Tauri bridge. Keep in step with
// crates/core/src/module/mod.rs, crates/core/src/module/commentary.rs, crates/core/src/content.rs,
// crates/core/src/canon.rs, crates/core/src/search.rs, crates/core/src/notes.rs and
// crates/core/src/plans.rs.

export interface ModuleInfo {
  id: string;
  name: string;
  abbreviation: string;
  language: string;
  license: string;
  source: string | null;
  /**
   * The reader added it from a file, so it can be removed. Set by `list_modules` only
   * (apps/desktop/src-tauri/src/lib.rs).
   */
  added?: boolean;
}

export type BookGroup = "old_testament" | "new_testament" | "deuterocanon";

export interface Book {
  code: string;
  name: string;
  group: BookGroup;
  /** The chapter numbers this module has for the book, ascending and never empty. */
  chapters: number[];
}

export type Mark = "added" | "divine_name" | "words_of_jesus" | "foreign" | "italic" | "bold";

export interface TextNode {
  text: string;
  strong?: string[];
  marks?: Mark[];
  /** The passage the words refer to, for a reference that goes there, as in a commentary. */
  reference?: Reference;
}

export type BreakNode =
  { break: "paragraph" } | { break: "line"; level: number } | { break: "blank" };

/**
 * A section heading (editorial), a title that belongs to the text (a psalm's), or the summary
 * of what a chapter is about that some editions print at its head (not part of the text).
 */
export type HeadingKind = "section" | "title" | "summary";

export interface HeadingNode {
  heading: HeadingKind;
  text: string;
}

export interface NoteNode {
  note: string;
}

export type ContentNode = TextNode | BreakNode | HeadingNode | NoteNode;

export interface Verse {
  number: number;
  nodes: ContentNode[];
}

export interface Chapter {
  book: string;
  chapter: number;
  verses: Verse[];
}

export interface Location {
  book: string;
  chapter: number;
}

/** A place to go to: a chapter, perhaps with a verse or a range of verses to show. */
export interface Place extends Location {
  verse?: number | undefined;
  /** The last verse of a range. */
  to?: number | undefined;
}

export interface SearchSegment {
  text: string;
  /** These are words the search looked for. */
  hit?: boolean;
  marks?: Mark[];
}

export interface FoundVerse {
  book: string;
  chapter: number;
  verse: number;
  segments: SearchSegment[];
}

export interface SearchResults {
  /** How many verses matched in all. */
  total: number;
  /** How many matched in each book, in canonical order, leaving out books with none. */
  books: { book: string; count: number }[];
  /** The page of verses asked for, in canonical order. */
  verses: FoundVerse[];
  /** When nothing matched: the query with its misspelt words put right, if that finds something. */
  suggestion?: string;
}

/** A commentary's entry on verses `verse` to `end_verse`. Verse 0 is a chapter's introduction,
 * chapter 0 the book's. */
export interface CommentaryEntry {
  book: string;
  chapter: number;
  verse: number;
  end_chapter: number;
  end_verse: number;
  nodes: ContentNode[];
}

/** A link from a verse to a passage on the same thing (`bible_core::module::CrossReference`). */
export interface CrossReference {
  /** The verse it is from. */
  verse: number;
  to: Reference;
  /** How many readers found it useful, less those who did not. */
  votes: number;
}

/** The cross-references from a chapter's verses, verse by verse, the most useful first. */
export interface ChapterLinks {
  /** The module they come from, to credit it. */
  info: ModuleInfo;
  links: CrossReference[];
}

/** A run of a theme's line (`bible_core::module::TopicWords`); with `topic`, it leads there. */
export interface ThemeWords {
  text: string;
  /** The name of the theme the words lead to: "See" then "Sin". */
  topic?: string;
}

/** A line of a theme: what it is about, and the passages it leads to. */
export interface ThemeLine {
  /** Whether it heads the lines under it ("Instances of"). */
  heading: boolean;
  words: ThemeWords[];
  passages: Reference[];
}

/** A theme of the topical index, with its lines (`bible_core::module::Topic`). */
export interface Theme {
  name: string;
  lines: ThemeLine[];
  /** The passages that say most of it, the best first. */
  best: Reference[];
}

/** A verse as one translation has it (`VerseThere` in crates/service/src/answers.rs). */
export interface VerseThere {
  /** The translation's id. */
  module: string;
  /** Where the verse is in it, which may be under another number. */
  chapter: number;
  verse: number;
  /** Null when the translation leaves the verse out or has it as part of another. */
  text: string | null;
  /** False when the translation counts the chapter's verses in a way Sinai does not know. */
  sure: boolean;
}

/** Themes most readers look for, under one heading (`bible_core::module::TopicGroup`). */
export interface ThemeGroup {
  heading: string;
  /** What each is called there ("Greed"), and the theme it opens ("Covetousness"). */
  topics: { name: string; topic: string }[];
}

/** A theme that names verses of a chapter (`bible_core::module::TopicMention`). */
export interface ThemeMention {
  /** The first verse it names in the chapter. */
  verse: number;
  /** The last, or 65535 when its passage runs on into the next chapter. */
  end_verse: number;
  /** The theme's name. */
  topic: string;
  /** What the line naming the passage is about ("Joseph forgives his brothers"); may be empty. */
  about: string;
}

/** Every theme of the topical index by name, and the index, to credit it. */
export interface ThemeNames {
  info: ModuleInfo;
  names: string[];
  /** Those most readers look for, which come first. */
  groups: ThemeGroup[];
}

/** The word behind a Strong's number, from a lexicon. */
export interface LexiconEntry {
  /** `H` for the Old Testament's Hebrew and Aramaic, `G` for the New Testament's Greek: `H1`. */
  strong: string;
  /** The word in its own script. */
  lemma: string;
  transliteration: string;
  /** How to say it, in the lexicon's respelling. */
  pronunciation: string;
  /** Where the word comes from, naming other numbers as `H24 ʼâbîyb`. Empty when unknown. */
  derivation: string;
  definition: string;
  /** How the King James Version renders it. Empty when the lexicon gives none. */
  renderings: string;
}

/** Entries from the lexicon, and the module they come from. */
export interface LexiconEntries {
  /** The module, to credit it. */
  info: ModuleInfo;
  entries: LexiconEntry[];
}

/** A verse that uses a word of the original, and what the word is called there, each time. */
export interface WordUse {
  book: string;
  chapter: number;
  verse: number;
  words: string[];
}

/** All there is on one word of the original. */
export interface WordStudy {
  /** The lexicon, to credit it. */
  info: ModuleInfo;
  entry: LexiconEntry;
  /** The words its origin and its meaning name, then those whose origin names it. */
  related: LexiconEntry[];
  /** Where a Bible uses it, in canonical order. */
  uses: WordUse[];
}

/** The verses a note is about, from one verse to another in one book. */
export interface Passage {
  book: string;
  chapter: number;
  verse: number;
  end_chapter: number;
  end_verse: number;
}

/** A passage referred to in a text: the same shape as a note's. */
export type Reference = Passage;

export interface Note {
  id: string;
  /** The title of a study note. Notes on a passage usually have none. */
  title: string | null;
  body: string;
  /** None for a study note. */
  passage: Passage | null;
  /** Milliseconds since the Unix epoch. */
  created: number;
  updated: number;
}

/** A note about to be saved: new without an id, a change with one. */
export interface NoteDraft {
  id: string | null;
  title: string | null;
  body: string;
  passage: Passage | null;
}

export type Colour = "yellow" | "green" | "blue" | "pink" | "purple";

export interface Highlight {
  verse: number;
  colour: Colour;
}

/** A highlighted verse, wherever it is. */
export interface Highlighted {
  book: string;
  chapter: number;
  verse: number;
  colour: Colour;
  /** When it was highlighted, in milliseconds since the Unix epoch. */
  marked: number;
}

export interface ChapterNotes {
  notes: Note[];
  highlights: Highlight[];
  marks: ChapterMarks;
}

/** What the reader marked in one chapter. */
export interface ChapterMarks {
  read: boolean;
  /** The whole chapter is a favourite. */
  favourite: boolean;
  favourite_verses: number[];
}

/** A chapter marked as read, and when, in milliseconds since the Unix epoch. */
export interface ReadChapter {
  book: string;
  chapter: number;
  read: number;
}

/** A chapter whose film was watched to its end, and when it last was. */
export interface WatchedChapter {
  book: string;
  chapter: number;
  watched: number;
}

/** A question on Learn that was read (`learn/index.ts`), by its id, and when. */
export interface LearnedQuestion {
  question: string;
  learned: number;
}

/** A favourite verse, or a whole chapter when `verse` is null. */
export interface Favourite {
  book: string;
  chapter: number;
  verse: number | null;
  added: number;
}

/** How going over a verse by heart went, as the reader says. */
export type HowItWent = "knew" | "nearly" | "not_yet";

/** A verse, or a short run of verses in one chapter, learnt by heart. */
export interface ByHeart {
  passage: Passage;
  added: number;
  /** How far along the widening gaps it has come, from 0. */
  step: number;
  /** The local date it is next due, such as `2026-12-26`; null once taken out. */
  due: string | null;
  /** When it was gone over, oldest first. */
  gone_over: number[];
  updated: number;
}

/** A line on the prayer list, perhaps on a verse. */
export interface Prayer {
  id: string;
  body: string;
  passage: Passage | null;
  created: number;
  /** When it was marked answered, or null while still prayed for. */
  answered: number | null;
  updated: number;
}

/** A chapter to read on some day of a reading plan. */
export interface PlanChapter {
  book: string;
  chapter: number;
}

/** A reading plan made for the translation being read: the chapters of each day. */
export interface ReadingPlan {
  id: string;
  days: PlanChapter[][];
}

/** The reading plan the reader follows. */
export interface FollowedPlan {
  plan: string;
  /** Its first day, as a local date such as `2026-12-20`. */
  start: string;
  updated: number;
  /**
   * Once the plan is read again, when that began: only chapters marked read since count.
   * Otherwise null, and every chapter read counts, from before the plan began too.
   */
  since: number | null;
}

/** Whether the notebook syncs, and how it stands. */
export interface SyncStatus {
  /** The sync server's address, or null when sync is off. */
  server: string | null;
  /** When the last sync finished, in milliseconds since the Unix epoch. */
  last: number | null;
  /** Notes and highlights not sent yet. */
  unsent: number;
}

/** What a sync did. */
export interface SyncReport {
  received: number;
  /** Records from other devices that changed this notebook. */
  changed: number;
  sent: number;
}

export interface Synced {
  report: SyncReport;
  status: SyncStatus;
}

/** A natural voice of Sinai's own, and how it stands on this device. */
export interface NaturalVoice {
  id: string;
  /** The language it reads, as modules name theirs (`en`, `sv`). */
  language: string;
  /** The voice's own name. */
  name: string;
  /** What the download weighs, in bytes. */
  size: number;
  /** Downloaded and checked. */
  installed: boolean;
  /** This build of the app can speak with it. A voice that is not usable is not offered. */
  usable: boolean;
  downloading: boolean;
}

/** How far a download has come, in bytes. */
export interface DownloadProgress {
  received: number;
  total: number;
}

/** A film whose drawings are fetched, the first time it is watched. */
export interface KeptFilm {
  /** The film's folder: `jonah-1`. */
  id: string;
  /** What there is to fetch, in bytes. */
  size: number;
  /** Fetched, checked and on this device. */
  kept: boolean;
}

/** Why a film was not fetched, and whether trying again can help. */
export interface FilmProblem {
  message: string;
  again: boolean;
}

/** Whether one of the people and places is a person or a place. */
export type NameKind = "person" | "place";

/** How a person is related to another: the other is this one's father, mother… */
export type Relation = "father" | "mother" | "sibling" | "partner" | "child";

/** A person or place named in a chapter: in which verse, and by which Strong's number. */
export interface Mention {
  verse: number;
  strong: string;
  id: string;
  name: string;
  kind: NameKind;
  /** Where the chapter names two of one name, which this is: "Apostle, son of Zebedee". */
  about?: string;
}

/**
 * A word of a chapter that names a person or place, in a translation without Strong's numbers
 * (`bible_core::study::names::NamedWord`): the verse, and the word as it stands there.
 */
export interface NamedWord {
  verse: number;
  word: string;
  id: string;
  name: string;
  kind: NameKind;
}

/** Where a place is on the map. */
export interface MapPoint {
  longitude: number;
  latitude: number;
  /** Shown at another place nearby, this one, when its own site is not known. */
  near?: string;
  /** The modern site, where one is known. */
  site?: string;
}

/** A place as the map of the Bible lands draws it (`bible_core::study::MapPlace`). */
export interface MapPlace {
  id: string;
  name: string;
  longitude: number;
  latitude: number;
  /** In how many verses it is named: the map writes the most named first. */
  verses: number;
  /** Its own site is not known; the point is a place it is near. */
  near: boolean;
}

export interface Relative {
  relation: Relation;
  id: string;
  name: string;
}

/** One verse, as the people and places give it (`bible_core::study::Reference`). */
export interface VerseRef {
  book: string;
  chapter: number;
  verse: number;
}

/** Everything a card shows about one person or place. */
export interface PersonOrPlace {
  id: string;
  kind: NameKind;
  name: string;
  /** STEP Bible's line about who or what it is. */
  summary: string | null;
  /** What the name means, from Hitchcock. */
  meaning: string | null;
  /** From Easton's Bible Dictionary. */
  description: string | null;
  point: MapPoint | null;
  relatives: Relative[];
  /** How many verses name them. */
  verses: number;
  /** A few of those verses, in the order of the Bible. */
  samples: VerseRef[];
}

/** The guide to a chapter, written for Sinai (`chapter_guide` in src-tauri/src/lib.rs). */
export interface ChapterGuide {
  /** The language it is written in: the translation's, or English when there is none in it. */
  language: string;
  /** The guide module's name. */
  name: string;
  /** Where it comes from, such as "Written for Sinai". */
  source: string | null;
  /** Paragraphs, headings and references; a paragraph opening with a reference is a step. */
  nodes: ContentNode[];
}

/** One part of a commentary's outline of a chapter (`bible_core::module::OutlinePart`). */
export interface OutlinePart {
  text: string;
  /** The first verse, numbered as the KJV numbers them, when the outline gives it. */
  verse: number | null;
  end_verse: number | null;
}

/** A commentary's outline of a chapter, with the commentary's name. */
export interface ChapterOutline {
  name: string;
  parts: OutlinePart[];
}

/** A newer version of Sinai, ready to install. */
export interface AvailableUpdate {
  version: string;
}

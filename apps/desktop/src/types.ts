// Mirrors of the types `bible-core` sends over the Tauri bridge. Keep in step with
// crates/core/src/module/mod.rs, crates/core/src/content.rs and crates/core/src/canon.rs.

export interface ModuleInfo {
  id: string;
  name: string;
  abbreviation: string;
  language: string;
  license: string;
  source: string | null;
}

export type BookGroup = "old_testament" | "new_testament" | "deuterocanon";

export interface Book {
  code: string;
  name: string;
  group: BookGroup;
  /** The chapter numbers this module has for the book, ascending and never empty. */
  chapters: number[];
}

export type Mark = "added" | "divine_name" | "words_of_jesus" | "foreign";

export interface TextNode {
  text: string;
  strong?: string[];
  marks?: Mark[];
}

export type BreakNode =
  { break: "paragraph" } | { break: "line"; level: number } | { break: "blank" };

export interface HeadingNode {
  heading: "section" | "title";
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

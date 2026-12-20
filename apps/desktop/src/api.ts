import { invoke } from "@tauri-apps/api/core";
import type { Book, Chapter, ModuleInfo, SearchResults } from "./types";

export function moduleInfo(): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("module_info");
}

export function listBooks(): Promise<Book[]> {
  return invoke<Book[]>("list_books");
}

export function getChapter(book: string, chapter: number): Promise<Chapter> {
  return invoke<Chapter>("get_chapter", { book, chapter });
}

/**
 * Searches the text: words, `word*` for the start of a word, `"words in a row"`. Returns the
 * verses from `offset`, at most `limit` of them, and how many matched in all.
 */
export function search(query: string, offset: number, limit: number): Promise<SearchResults> {
  return invoke<SearchResults>("search", { query, offset, limit });
}

/** Commands reject with a plain string; anything else is turned into one. */
export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

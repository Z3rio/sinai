import { invoke } from "@tauri-apps/api/core";
import type { Book, Chapter, ModuleInfo } from "./types";

export function moduleInfo(): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("module_info");
}

export function listBooks(): Promise<Book[]> {
  return invoke<Book[]>("list_books");
}

export function getChapter(book: string, chapter: number): Promise<Chapter> {
  return invoke<Chapter>("get_chapter", { book, chapter });
}

/** Commands reject with a plain string; anything else is turned into one. */
export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

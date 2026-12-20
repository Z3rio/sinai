import { Channel, invoke } from "@tauri-apps/api/core";
import type {
  Book,
  Chapter,
  ChapterNotes,
  Colour,
  DownloadProgress,
  Favourite,
  ModuleInfo,
  NaturalVoice,
  Note,
  NoteDraft,
  ReadChapter,
  SearchResults,
  Synced,
  SyncStatus,
} from "./types";

export function moduleInfo(): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("module_info");
}

/** Every translation the app has, in the order to offer them. */
export function listModules(): Promise<ModuleInfo[]> {
  return invoke<ModuleInfo[]>("list_modules");
}

/** Makes another translation the one being read. */
export function chooseModule(id: string): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("use_module", { id });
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

/** The notes on passages that reach into a chapter, and its highlighted verses. */
export function chapterNotes(book: string, chapter: number): Promise<ChapterNotes> {
  return invoke<ChapterNotes>("chapter_notes", { book, chapter });
}

/** Every note, most recently changed first, or those whose title or text contains `filter`. */
export function listNotes(filter: string): Promise<Note[]> {
  return invoke<Note[]>("list_notes", { filter });
}

export function saveNote(draft: NoteDraft): Promise<Note> {
  return invoke<Note>("save_note", { draft });
}

export function deleteNote(id: string): Promise<void> {
  return invoke<void>("delete_note", { id });
}

/** Highlights verses `from` to `to` of a chapter, or with no colour takes the highlight away. */
export function setHighlight(
  book: string,
  chapter: number,
  from: number,
  to: number,
  colour: Colour | null,
): Promise<void> {
  return invoke<void>("set_highlight", { book, chapter, from, to, colour });
}

/** Marks a chapter as read, or as not read again. */
export function setRead(book: string, chapter: number, read: boolean): Promise<void> {
  return invoke<void>("set_read", { book, chapter, read });
}

/** Every chapter marked as read, the most recently read first. */
export function readChapters(): Promise<ReadChapter[]> {
  return invoke<ReadChapter[]>("read_chapters");
}

/** Makes verses `from` to `to` favourites, or with no verses the whole chapter. */
export function setFavourite(
  book: string,
  chapter: number,
  from: number | null,
  to: number | null,
  favourite: boolean,
): Promise<void> {
  return invoke<void>("set_favourite", { book, chapter, from, to, favourite });
}

/** Every favourite, the most recently added first. */
export function favourites(): Promise<Favourite[]> {
  return invoke<Favourite[]>("favourites");
}

/** Commands reject with a plain string; anything else is turned into one. */
/** Whether the notebook syncs, and how it stands. */
export function syncStatus(): Promise<SyncStatus> {
  return invoke<SyncStatus>("sync_status");
}

/** The sync key, to set up another device with. */
export function syncKey(): Promise<string | null> {
  return invoke<string | null>("sync_key");
}

/** Starts syncing with a server, with a new key or with one from another device. */
export function startSync(server: string, key: string | null): Promise<SyncStatus> {
  return invoke<SyncStatus>("start_sync", { server, key });
}

export function stopSync(): Promise<SyncStatus> {
  return invoke<SyncStatus>("stop_sync");
}

export function syncNow(): Promise<Synced> {
  return invoke<Synced>("sync_now");
}

/** The natural voices on offer, and which are on this device. */
export function naturalVoices(): Promise<NaturalVoice[]> {
  return invoke<NaturalVoice[]>("natural_voices");
}

/** Downloads a natural voice, telling `onProgress` how far it has come. */
export function downloadVoice(
  id: string,
  onProgress: (progress: DownloadProgress) => void,
): Promise<NaturalVoice[]> {
  const progress = new Channel<DownloadProgress>();
  progress.onmessage = onProgress;
  return invoke<NaturalVoice[]>("download_voice", { id, progress });
}

export function cancelVoiceDownload(id: string): Promise<void> {
  return invoke<void>("cancel_voice_download", { id });
}

export function removeVoice(id: string): Promise<NaturalVoice[]> {
  return invoke<NaturalVoice[]>("remove_voice", { id });
}

/** `text` read aloud by natural voice `id` at `speed`, as the bytes of a WAV file. */
export function synthesize(id: string, text: string, speed: number): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("synthesize", { id, text, speed });
}

export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

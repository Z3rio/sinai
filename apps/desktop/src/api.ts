import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import type {
  AvailableUpdate,
  Book,
  ByHeart,
  Chapter,
  ChapterGuide,
  ChapterLinks,
  ChapterNotes,
  ChapterOutline,
  Colour,
  CommentaryEntry,
  DownloadProgress,
  Favourite,
  FollowedPlan,
  Highlighted,
  HowItWent,
  KeptFilm,
  LearnedQuestion,
  LexiconEntries,
  Location,
  MapPlace,
  Mention,
  ModuleInfo,
  NamedWord,
  NaturalVoice,
  Note,
  NoteDraft,
  Passage,
  PersonOrPlace,
  Prayer,
  ReadChapter,
  ReadingPlan,
  SearchResults,
  Synced,
  SyncStatus,
  Theme,
  ThemeMention,
  ThemeNames,
  VerseThere,
  WatchedChapter,
  WordStudy,
} from "./types";

export function moduleInfo(): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("module_info");
}

/** Every translation the app has, in the order to offer them. */
export function listModules(): Promise<ModuleInfo[]> {
  return invoke<ModuleInfo[]>("list_modules");
}

/**
 * Whether Bibles can be added from a file here. They can on the desktop; on a phone or tablet
 * a file picker is awkward, and the app does not offer it (nor has the command), and on the web
 * there is nowhere to keep them.
 */
export function canAddBibles(): boolean {
  if (typeof navigator === "undefined" || import.meta.env.MODE === "web") return false;
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/.test(agent)) return false;
  // An iPad presents itself as a Mac; a Mac has no touch screen.
  return !(/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
}

/** Hands verses to the system for the reader to send on. */
type Share = (what: { title: string; text: string; url?: string }) => Promise<void>;

/** The way to share here, or null where there is none. */
export function wayToShare(): Share | null {
  if (navigator.share !== undefined) return (what) => navigator.share(what);
  // Android's web view lacks it, so the app opens the share sheet itself.
  if (import.meta.env.MODE !== "web" && /Android/.test(navigator.userAgent)) {
    return ({ text, url }) =>
      invoke<void>("share", { text: url === undefined ? text : `${text}\n${url}` });
  }
  return null;
}

/** Something to do with a picture: true once done, false when the reader turned back. */
interface PictureWay {
  label: string;
  /** What to say when it is done; nothing where the system shows it. */
  done: string;
  run: (picture: File) => Promise<boolean>;
}

const shell = async (command: string, picture: File) =>
  invoke<boolean | null>(command, {
    name: picture.name,
    picture: new Uint8Array(await picture.arrayBuffer()),
  });

/**
 * What can be done with a picture here, the likeliest first. On a touch screen it is shared, and
 * the system's share sheet is also where it is kept or copied; elsewhere it is saved or copied.
 */
export function waysWithPictures(touch: boolean): PictureWay[] {
  const web = import.meta.env.MODE === "web";
  const ways: PictureWay[] = [];
  const example = new File([], "picture.png", { type: "image/png" });
  if (touch && navigator.canShare?.({ files: [example] })) {
    ways.push({
      label: "Share",
      done: "",
      run: async (picture) => {
        try {
          await navigator.share({ files: [picture] });
          return true;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return false;
          throw error;
        }
      },
    });
  } else if (!web && /Android/.test(navigator.userAgent)) {
    ways.push({
      label: "Share",
      done: "",
      run: async (picture) => {
        await shell("share_picture", picture);
        return true;
      },
    });
  }
  if (web) {
    ways.push({
      label: "Save",
      done: "Saved with your downloads.",
      run: async (picture) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(picture);
        link.download = picture.name;
        link.click();
        // The browser fetches it after the press, so it is let go a while later.
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
        return true;
      },
    });
  } else if (canAddBibles()) {
    ways.push({
      label: "Save",
      done: "Saved.",
      run: async (picture) => (await shell("save_picture", picture)) === true,
    });
  }
  if (!touch && typeof ClipboardItem !== "undefined") {
    ways.push({
      label: "Copy",
      done: "Copied.",
      run: async (picture) => {
        await navigator.clipboard.write([new ClipboardItem({ [picture.type]: picture })]);
        return true;
      },
    });
  }
  return ways;
}

/**
 * Imports a Bible from a file (an e-Sword `.bblx` or `.bbli`, or a SWORD module's `.zip`) into
 * the app, and returns it. It is listed from then on, but not yet chosen.
 */
export function addBible(path: string): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("add_bible", { path });
}

/** Removes a Bible the reader added. The one being read cannot be removed. */
export function removeBible(id: string): Promise<void> {
  return invoke<void>("remove_bible", { id });
}

/** Makes another translation the one being read. */
export function chooseModule(id: string): Promise<ModuleInfo> {
  return invoke<ModuleInfo>("use_module", { id });
}

/** The books of a translation: `module`, or the one being read. */
export function listBooks(module?: string): Promise<Book[]> {
  return module === undefined
    ? invoke<Book[]>("list_books")
    : invoke<Book[]>("list_books", { module });
}

/**
 * A chapter of a translation: `module`, or the one being read. Each pane of the workspace names
 * its own, so a second translation can sit beside the first. With `counted_as`, another
 * translation's id, it is that one's chapter by its own verse numbers, in the KJV's words.
 */
export function getChapter(
  book: string,
  chapter: number,
  module?: string,
  counted_as?: string,
): Promise<Chapter> {
  return invoke<Chapter>("get_chapter", {
    book,
    chapter,
    ...(module === undefined ? {} : { module }),
    ...(counted_as === undefined ? {} : { counted_as }),
  });
}

/** A verse of `module` in every translation that has its chapter, by each one's own number. */
export function verseInTranslations(
  book: string,
  chapter: number,
  verse: number,
  module: string,
): Promise<VerseThere[]> {
  return invoke<VerseThere[]>("verse_in_translations", { book, chapter, verse, module });
}

/** A notice an iPhone is to show: when, in milliseconds since 1970, and its two lines. */
export interface Notice {
  at: number;
  title: string;
  body: string;
}

/** Whether an iPhone lets Sinai show notices (`src-tauri/src/notices.rs`). */
export function reminderAllowed(): Promise<boolean> {
  return invoke<boolean>("reminder_allowed");
}

/** Asks an iPhone's leave to show notices: it asks the reader the first time. Whether it is given. */
export function askReminder(): Promise<boolean> {
  return invoke<boolean>("ask_reminder");
}

/** Lays out an iPhone's coming notices, in place of those laid out before. */
export function setReminder(notices: readonly Notice[]): Promise<void> {
  return invoke<void>("set_reminder", { notices });
}

/**
 * The address the app was opened at from outside, by a press on a widget (`sinai://read/...`).
 * Null when it was opened as usual, and on a computer and the web, where nothing opens it so.
 */
export async function openedAt(): Promise<string | null> {
  if (import.meta.env.MODE === "web") return null;
  try {
    return (await invoke<string[] | null>("plugin:deep-link|get_current"))?.[0] ?? null;
  } catch {
    return null;
  }
}

/** Calls `opened` with each address the app is opened at from outside while it runs. */
export function onOpenedAt(opened: (url: string) => void): () => void {
  // Outside the app there is nothing to listen to.
  const stop = listen<string[]>("deep-link://new-url", ({ payload }) => {
    const [url] = payload;
    if (url !== undefined) opened(url);
  }).catch(() => () => {});
  return () => void stop.then((unlisten) => unlisten());
}

/**
 * Searches the text: words, `word*` for the start of a word, `"words in a row"`. Returns the
 * verses from `offset`, at most `limit` of them, and how many matched in all.
 */
export function search(query: string, offset: number, limit: number): Promise<SearchResults> {
  return invoke<SearchResults>("search", { query, offset, limit });
}

/** Every commentary the app has, in the order to offer them. */
export function listCommentaries(): Promise<ModuleInfo[]> {
  return invoke<ModuleInfo[]>("list_commentaries");
}

/**
 * A commentary's entries on a chapter, in order: the introductions, then every entry that
 * reaches into it. Its verses, as those of all the study material, are numbered as `module`,
 * the translation being read, numbers them.
 */
export function commentaryChapter(
  id: string,
  book: string,
  chapter: number,
  module: string,
): Promise<CommentaryEntry[]> {
  return invoke<CommentaryEntry[]>("commentary_chapter", { id, book, chapter, module });
}

/** A commentary's entries that cover one verse, both numbered as in the KJV. */
export function commentaryVerse(
  id: string,
  book: string,
  chapter: number,
  verse: number,
): Promise<CommentaryEntry[]> {
  return invoke<CommentaryEntry[]>("commentary_verse", { id, book, chapter, verse });
}

/**
 * The guide to a chapter in `language` (the translation's), or in English when there is none in
 * it; null when no guide has been written to the chapter.
 */
export function chapterGuide(
  book: string,
  chapter: number,
  language: string,
): Promise<ChapterGuide | null> {
  return invoke<ChapterGuide | null>("chapter_guide", { book, chapter, language });
}

/** A commentary's short outline of a chapter, when its introduction to the chapter is one. */
export function commentaryOutline(
  id: string,
  book: string,
  chapter: number,
): Promise<ChapterOutline | null> {
  return invoke<ChapterOutline | null>("commentary_outline", { id, book, chapter });
}

/**
 * The cross-references from the verses of a chapter, verse by verse, the most useful first;
 * none when the app has no cross-references.
 */
export function crossReferences(
  book: string,
  chapter: number,
  module: string,
): Promise<ChapterLinks | null> {
  return invoke<ChapterLinks | null>("cross_references", { book, chapter, module });
}

/** Every theme of the topical index by name; null when the app has no index. */
export function themeNames(): Promise<ThemeNames | null> {
  return invoke<ThemeNames | null>("theme_names");
}

/** A theme with its lines and passages; null when there is no such theme. */
export function theme(name: string, module: string): Promise<Theme | null> {
  return invoke<Theme | null>("theme", { name, module });
}

/** The themes that name verses of a chapter, verse by verse, the narrowest first. */
export function chapterThemes(
  book: string,
  chapter: number,
  module: string,
): Promise<ThemeMention[]> {
  return invoke<ThemeMention[]>("chapter_themes", { book, chapter, module });
}

/** The lexicon's entries for Strong's numbers, in the order asked; null when the app has none. */
export function lexiconEntries(numbers: readonly string[]): Promise<LexiconEntries | null> {
  return invoke<LexiconEntries | null>("lexicon_entries", { numbers });
}

/**
 * A word of the original, the words akin to it and its uses in a Bible, by the verse numbers of
 * `counted_as`; null when there is none.
 */
export function wordStudy(
  number: string,
  module: string,
  counted_as: string,
): Promise<WordStudy | null> {
  return invoke<WordStudy | null>("word_study", { number, module, counted_as });
}

/** The people and places a chapter of `module`, or of the translation being read, names. */
export function chapterNames(book: string, chapter: number, module?: string): Promise<Mention[]> {
  return invoke<Mention[]>("chapter_names", { book, chapter, module });
}

/**
 * The words of a chapter that name people and places, in a translation without Strong's numbers:
 * `module`, or the one being read. Its verses as the translation numbers them.
 */
export function namesInText(book: string, chapter: number, module?: string): Promise<NamedWord[]> {
  return invoke<NamedWord[]>(
    "names_in_text",
    module === undefined ? { book, chapter } : { book, chapter, module },
  );
}

/** Everything a card shows about one person or place. */
export function personOrPlace(id: string, module: string): Promise<PersonOrPlace> {
  return invoke<PersonOrPlace>("person_or_place", { id, module });
}

/** Every place with a point on the map, the most often named first. */
export function placesOnMap(): Promise<MapPlace[]> {
  return invoke<MapPlace[]>("places_on_map");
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

/** Every highlighted verse, the most recently highlighted first. */
export function highlighted(): Promise<Highlighted[]> {
  return invoke<Highlighted[]>("highlighted");
}

/** Marks a chapter as read, or as not read again. */
export function setRead(book: string, chapter: number, read: boolean): Promise<void> {
  return invoke<void>("set_read", { book, chapter, read });
}

/** Every chapter marked as read, the most recently read first. */
export function readChapters(): Promise<ReadChapter[]> {
  return invoke<ReadChapter[]>("read_chapters");
}

/** Marks a chapter's film as watched to its end. */
export function setWatched(book: string, chapter: number): Promise<void> {
  return invoke<void>("set_watched", { book, chapter });
}

/** Every chapter whose film was watched to its end, the most recently watched first. */
export function watchedChapters(): Promise<WatchedChapter[]> {
  return invoke<WatchedChapter[]>("watched_chapters");
}

/** Marks a question on Learn as read, or as not read again. */
export function setLearned(question: string, learned: boolean): Promise<void> {
  return invoke<void>("set_learned", { question, learned });
}

/** Every question marked as read, the most recently read first. */
export function learnedQuestions(): Promise<LearnedQuestion[]> {
  return invoke<LearnedQuestion[]>("learned_questions");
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

/**
 * The reading plans, made for the translation being read: each at its own length, or for a day
 * of about `minutes`.
 */
export function readingPlans(minutes: number | null = null): Promise<ReadingPlan[]> {
  return minutes === null
    ? invoke<ReadingPlan[]>("reading_plans")
    : invoke<ReadingPlan[]>("reading_plans", { minutes });
}

/** The minutes the reader has said a day may take; null when they have not said. */
export function dayMinutes(): Promise<number | null> {
  return invoke<number | null>("day_minutes");
}

/**
 * Says how long a day may take, or with null that it takes what it takes. `start` moves the
 * first day of the plan followed, to keep the reader's place in it.
 */
export function setDayMinutes(minutes: number | null, start: string | null): Promise<void> {
  return invoke<void>("set_day_minutes", { minutes, start });
}

/** The reading plan the reader follows, if any. */
export function followedPlan(): Promise<FollowedPlan | null> {
  return invoke<FollowedPlan | null>("followed_plan");
}

/** Follows a plan from `start`, a local date: a new plan, or the same one moved. */
export function startPlan(plan: string, start: string): Promise<void> {
  return invoke<void>("start_plan", { plan, start });
}

/** Reads a plan again from `start`: only chapters marked read from now on count. */
export function restartPlan(plan: string, start: string): Promise<void> {
  return invoke<void>("restart_plan", { plan, start });
}

/** Stops following the plan. The chapters read stay read. */
export function stopPlan(): Promise<void> {
  return invoke<void>("stop_plan");
}

/** Every verse learnt by heart, those taken out too (due null), the next due first. */
export function byHeart(): Promise<ByHeart[]> {
  return invoke<ByHeart[]>("by_heart");
}

/** Takes up a passage to learn by heart, due `today`, a local date. */
export function addByHeart(passage: Passage, today: string): Promise<void> {
  return invoke<void>("add_by_heart", { passage, today });
}

/** Records going over a passage on `today`, and gives it back with its next day. */
export function goOver(passage: Passage, how: HowItWent, today: string): Promise<ByHeart> {
  return invoke<ByHeart>("go_over", { passage, how, today });
}

/** Stops learning a passage by heart. When it was gone over is kept. */
export function removeByHeart(passage: Passage): Promise<void> {
  return invoke<void>("remove_by_heart", { passage });
}

/** The prayers on the list, answered or not, the newest first. */
export function prayers(): Promise<Prayer[]> {
  return invoke<Prayer[]>("prayers");
}

/** Puts a prayer on the list, perhaps on a passage. */
export function addPrayer(body: string, passage: Passage | null): Promise<Prayer> {
  return invoke<Prayer>("add_prayer", { body, passage });
}

/** Marks a prayer answered, today, or as still prayed for. */
export function setAnswered(id: string, answered: boolean): Promise<void> {
  return invoke<void>("set_answered", { id, answered });
}

/**
 * Writes a prayer again under the id it has: with other words, or put back as it was after it
 * was taken off the list.
 */
export function changePrayer({ id, body, passage, answered }: Prayer): Promise<void> {
  return invoke<void>("change_prayer", { id, body, passage, answered });
}

/** Takes a prayer off the list. */
export function removePrayer(id: string): Promise<void> {
  return invoke<void>("remove_prayer", { id });
}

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

/** Deletes what the server keeps, and stops syncing. The notes stay here. */
export function deleteSynced(): Promise<SyncStatus> {
  return invoke<SyncStatus>("delete_synced");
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

/** `text` read aloud by `voice` of natural pack `id` at `speed`, as the bytes of a WAV file. */
export function synthesize(
  id: string,
  text: string,
  voice: string,
  speed: number,
): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("synthesize", { id, text, voice, speed });
}

/**
 * What each film is made of beyond what came with the app: its drawings (`jonah-1/19-belly`), by
 * the film's folder. The shell is told, since it knows drawings and no films.
 */
type FilmsMade = Readonly<Record<string, readonly string[]>>;

/** The films whose drawings are fetched, and which of them are on this device. */
export function keptFilms(films: FilmsMade): Promise<KeptFilm[]> {
  return invoke<KeptFilm[]>("kept_films", { films });
}

/** Fetches a film's drawings, telling `onProgress` how far it has come. Fails with a `FilmProblem`. */
export function fetchFilm(
  id: string,
  films: FilmsMade,
  onProgress: (progress: DownloadProgress) => void,
): Promise<KeptFilm[]> {
  const progress = new Channel<DownloadProgress>();
  progress.onmessage = onProgress;
  return invoke<KeptFilm[]>("fetch_film", { id, films, progress });
}

export function cancelFilmFetch(id: string): Promise<void> {
  return invoke<void>("cancel_film_fetch", { id });
}

/** Takes the fetched films off this device. */
export function removeFilms(films: FilmsMade): Promise<KeptFilm[]> {
  return invoke<KeptFilm[]>("remove_films", { films });
}

/** Drawing `art` (`jonah-1/19-belly`) of fetched film `id`, as the bytes of its file. */
export function filmDrawing(id: string, art: string): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("film_drawing", { id, art });
}

/** Whether this copy updates itself: a release on a computer. */
export function updatesHere(): Promise<boolean> {
  return invoke<boolean>("updates_here");
}

export function checkUpdate(): Promise<AvailableUpdate | null> {
  return invoke<AvailableUpdate | null>("check_update");
}

/** Installs the newer version and starts it; the app closes on the way. */
export function installUpdate(): Promise<void> {
  return invoke<void>("install_update");
}

/** Commands reject with a plain string; anything else is turned into one. */
export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

/** Where the pointer is on the maximise button's native stand-in (Windows only). */
export type MaximiseButtonPointer = "hover" | "press" | "none";

/**
 * Lays Windows' stand-in for the maximise button over ours, so that Windows 11 offers its snap
 * layouts there (`src-tauri/src/snap.rs`): x, y, width and height in physical pixels, or null to
 * take it away. Windows only.
 */
export async function placeMaximiseButton(rect: [number, number, number, number] | null) {
  await invoke("place_maximise_button", { rect });
}

/** The stand-in takes the pointer from the page's button, so it says where the pointer is. */
export function onMaximiseButtonPointer(
  heard: (pointer: MaximiseButtonPointer) => void,
): Promise<() => void> {
  // Each window has its own stand-in, which tells only its own window.
  return getCurrentWebviewWindow().listen<MaximiseButtonPointer>("maximise-button", ({ payload }) =>
    heard(payload),
  );
}

/** Opens a window of its own on a chapter in a translation, on a computer. */
export function openWindow(translation: string, location: Location): Promise<void> {
  return invoke<void>("open_window", {
    translation,
    book: location.book,
    chapter: location.chapter,
  });
}

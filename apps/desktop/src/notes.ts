import { useMemo } from "react";
import { create } from "zustand";
import * as api from "./api";
import { isCompact } from "./compact";
import { recall, remember } from "./remember";
import type {
  ByHeart,
  ChapterMarks,
  Colour,
  Favourite,
  FollowedPlan,
  HowItWent,
  LearnedQuestion,
  Location,
  Note,
  NoteDraft,
  Passage,
  Prayer,
  ReadChapter,
  WatchedChapter,
} from "./types";
import { firstOpening } from "./welcome";

/** What the notes panel shows: the notes of the chapter being read, or every note. */
export type NotesView = "chapter" | "all";

/** The note being written. Only one is open at a time. */
export interface Editing {
  draft: NoteDraft;
  /** Started in this session as a new note, so it stays at the top of the list until done. */
  fresh: boolean;
  /** Every change so far has been written to the notebook. */
  saved: boolean;
  error?: string | undefined;
}

export interface ChapterData {
  place: string;
  notes: Note[];
  /** Highlighted verses and their colours. */
  highlights: Record<number, Colour>;
  marks: ChapterMarks;
}

/**
 * Everything read and starred, the plan followed, the verses learnt by heart and the prayers, for
 * the home screen and the book pages.
 */
export interface ReadingRecord {
  read: ReadChapter[];
  /** The chapters whose film was watched to its end. */
  watched: WatchedChapter[];
  /** The questions on Learn marked as read. */
  learned: LearnedQuestion[];
  favourites: Favourite[];
  plan: FollowedPlan | null;
  /**
   * The minutes the reader has said a day may take: the plans are made for it, and Today keeps
   * to it. Null when they have not said.
   */
  minutes: number | null;
  /** Verses learnt by heart, those taken out too (`due` null). */
  byHeart: ByHeart[];
  prayers: Prayer[];
  loaded: boolean;
}

interface NotesState {
  panelOpen: boolean;
  view: NotesView;
  /** The notes and marks of the chapter being read, in the leading pane. */
  chapter: ChapterData | null;
  /** The same for every chapter open in a pane, by `BOOK chapter`. */
  places: Record<string, ChapterData>;
  all: { filter: string; notes: Note[]; loaded: boolean };
  progress: ReadingRecord;
  editing: Editing | null;
  /** A note to bring into view and mark in the panel, such as one opened from the text. */
  spotlight: { id: string; key: number } | null;
  /** The notebook could not be read or written. */
  problem: string | null;
  /**
   * Reads a chapter's notes and marks. `lead` says it is the chapter being read, whose notes
   * the panel lists; other panes' chapters are only kept in `places`.
   */
  loadChapter: (location: Location, lead?: boolean) => Promise<void>;
  loadAll: (filter?: string) => Promise<void>;
  loadProgress: () => Promise<void>;
  /** Marks a chapter as read, or as not read again. */
  setRead: (location: Location, read: boolean) => Promise<void>;
  /** Marks a chapter's film as watched to its end. */
  setWatched: (location: Location) => Promise<void>;
  /** Marks a question on Learn as read, or as not read again. */
  setLearned: (question: string, learned: boolean) => Promise<void>;
  /** Follows a reading plan from `start`, a local date; or moves the start of the one followed. */
  startPlan: (plan: string, start: string) => Promise<void>;
  /** Reads a plan again from `start`, counting only the chapters marked read from now on. */
  restartPlan: (plan: string, start: string) => Promise<void>;
  /** Stops following the reading plan. The chapters read stay read. */
  stopPlan: () => Promise<void>;
  /**
   * Says how long a day may take, or with null that it takes what it takes. `start` moves the
   * first day of the plan followed (`changeDayMinutes` in `plans.ts` works it out).
   */
  setDayMinutes: (minutes: number | null, start: string | null) => Promise<void>;
  /** Stars verses `from` to `to`, or with `from` null the whole chapter; or takes the star away. */
  setFavourite: (
    location: Location,
    from: number | null,
    to: number | null,
    favourite: boolean,
  ) => Promise<void>;
  /** Takes up a passage to learn by heart, due `today`, a local date. */
  addByHeart: (passage: Passage, today: string) => Promise<void>;
  /** Records going over a passage on `today`, and how it went. */
  goOver: (passage: Passage, how: HowItWent, today: string) => Promise<void>;
  /** Stops learning a passage by heart. */
  removeByHeart: (passage: Passage) => Promise<void>;
  /** Puts a prayer on the list, perhaps on a passage. */
  addPrayer: (body: string, passage: Passage | null) => Promise<void>;
  /** Marks a prayer answered, today, or as still prayed for. */
  setAnswered: (id: string, answered: boolean) => Promise<void>;
  /** Writes a prayer again: with other words, or put back after it was taken off the list. */
  changePrayer: (prayer: Prayer) => Promise<void>;
  removePrayer: (id: string) => Promise<void>;
  setPanelOpen: (open: boolean) => void;
  setView: (view: NotesView) => void;
  highlight: (location: Location, from: number, to: number, colour: Colour | null) => Promise<void>;
  /** Starts a note on a passage, or a study note without one. */
  startNote: (passage: Passage | null) => Promise<void>;
  edit: (note: Note) => Promise<void>;
  change: (fields: Partial<Pick<NoteDraft, "title" | "body">>) => void;
  /** Saves what is left and closes the note. A note left empty is not kept. */
  finish: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  show: (id: string) => void;
  /** Reads the notes again, after another device changed them. */
  reload: () => Promise<void>;
}

const writeListeners = new Set<(here: boolean) => void>();

/**
 * Calls `listener` after every change written to the notebook: `here`, in this window, or in
 * another window of the app (windows.ts). Returns how to stop.
 */
export function onNotebookWrite(listener: (here: boolean) => void): () => void {
  writeListeners.add(listener);
  return () => writeListeners.delete(listener);
}

const wrote = () => {
  for (const listener of writeListeners) listener(true);
};

/** Another window of the app wrote to the notebook: reads it again, and tells the listeners. */
export function writtenElsewhere(): void {
  void useNotes.getState().reload();
  for (const listener of writeListeners) listener(false);
}

export const notesInitialState = {
  panelOpen: false,
  view: "chapter",
  chapter: null,
  places: {},
  all: { filter: "", notes: [], loaded: false },
  progress: {
    read: [],
    watched: [],
    learned: [],
    favourites: [],
    plan: null,
    minutes: null,
    byHeart: [],
    prayers: [],
    loaded: false,
  },
  editing: null,
  spotlight: null,
  problem: null,
} satisfies Partial<NotesState>;

/** How long typing must pause before a note is saved. */
export const SAVE_PAUSE = 500;

const placeKey = (location: Location) => `${location.book} ${location.chapter}`;
/** How many chapters' notes are kept for the panes besides the one being read. */
const KEPT_PLACES = 8;

/** `places` with `data` put in, the oldest let go once there are too many. */
function keepPlace(
  places: Record<string, ChapterData>,
  data: ChapterData,
): Record<string, ChapterData> {
  const next = { ...places };
  delete next[data.place];
  next[data.place] = data;
  const keys = Object.keys(next);
  for (const key of keys.slice(0, Math.max(0, keys.length - KEPT_PLACES))) delete next[key];
  return next;
}

/** The notes and marks of a chapter, once read. */
function dataOf(
  { chapter, places }: Pick<NotesState, "chapter" | "places">,
  location: Location,
): ChapterData | null {
  const place = placeKey(location);
  return places[place] ?? (chapter?.place === place ? chapter : null);
}

/** Changes the data of chapter `key` wherever it is kept. */
function changePlace(
  state: { chapter: ChapterData | null; places: Record<string, ChapterData> },
  key: string,
  change: (data: ChapterData) => ChapterData,
): { chapter?: ChapterData; places?: Record<string, ChapterData> } {
  const out: { chapter?: ChapterData; places?: Record<string, ChapterData> } = {};
  if (state.chapter?.place === key) out.chapter = change(state.chapter);
  const kept = state.places[key];
  if (kept !== undefined) out.places = { ...state.places, [key]: change(kept) };
  return out;
}
const isEmpty = (draft: NoteDraft) => draft.body.trim() === "" && (draft.title ?? "").trim() === "";

let latestChapter = 0;
let latestList = 0;
let latestProgress = 0;
let saveTimer: number | undefined;
// Saves run one after another, so a new note is created once and then only changed.
let saving: Promise<void> = Promise.resolve();
let spotlights = 0;

/**
 * Whether the notes start open: as the reader left them. A first opening has nothing to put in
 * them, and an empty panel beside the welcome asks for attention the reader did not give: they
 * stay shut, there and from then on, until the reader opens them. A reader from before, who never
 * shut them, has them open as always.
 */
function startsOpen(): boolean {
  const kept = recall<boolean>("notes-panel");
  if (kept !== null) return kept;
  if (firstOpening) remember("notes-panel", false);
  return !firstOpening;
}

export const useNotes = create<NotesState>()((set, get) => {
  /** Writes the open note if it has changes. */
  const save = (): Promise<void> => {
    window.clearTimeout(saveTimer);
    saving = saving.then(async () => {
      const { editing } = get();
      if (editing === null || editing.saved) return;
      if (isEmpty(editing.draft) && editing.draft.id === null) return;
      const sent = editing.draft;
      try {
        const note = await api.saveNote(sent);
        wrote();
        set((state) => {
          if (state.editing === null) return {};
          const draft = state.editing.draft;
          const same = draft.id === sent.id || draft.id === null;
          if (!same) return {};
          // Typing may have gone on while the note was being written.
          const unchanged = draft.body === sent.body && draft.title === sent.title;
          return {
            editing: {
              ...state.editing,
              draft: { ...draft, id: note.id },
              saved: unchanged,
              error: undefined,
            },
            problem: null,
          };
        });
        await refresh();
      } catch (error) {
        set((state) => ({
          editing:
            state.editing === null
              ? null
              : { ...state.editing, error: `Not saved: ${api.errorMessage(error)}` },
        }));
      }
    });
    return saving;
  };

  /** Reads the lists again after a change. */
  const refresh = async () => {
    const { chapter, places, all, panelOpen, view } = get();
    const others = Object.keys(places).filter((key) => key !== chapter?.place);
    const reads = [chapter?.place, ...others].map((key) => {
      if (key === undefined) return Promise.resolve();
      const [book, number] = key.split(" ");
      if (book === undefined || number === undefined) return Promise.resolve();
      // Not as the lead, which may be on its way to another chapter.
      return get().loadChapter({ book, chapter: Number(number) }, false);
    });
    await Promise.all(reads);
    if (all.loaded || (panelOpen && view === "all")) await get().loadAll(all.filter);
    if (get().progress.loaded) await get().loadProgress();
  };

  /** Writes to the notebook, then reads what home shows again. */
  const write = async (change: () => Promise<unknown>) => {
    try {
      await change();
      wrote();
    } catch (error) {
      set({ problem: api.errorMessage(error) });
    }
    await get().loadProgress();
  };

  /** Changes the open chapter's marks on screen at once; the notebook catches up. */
  const markChapter = (location: Location, change: (marks: ChapterMarks) => ChapterMarks) =>
    set((state) =>
      changePlace(state, placeKey(location), (data) => ({ ...data, marks: change(data.marks) })),
    );

  return {
    ...notesInitialState,
    // On a computer the notes open beside the text until the reader closes them; on a phone
    // they cover it, so the app never starts with them open.
    panelOpen: !isCompact() && startsOpen(),

    reload: () => refresh(),

    async loadChapter(location, lead = true) {
      const request = lead ? ++latestChapter : latestChapter;
      try {
        const found = await api.chapterNotes(location.book, location.chapter);
        const highlights: Record<number, Colour> = {};
        for (const { verse, colour } of found.highlights) highlights[verse] = colour;
        const data: ChapterData = {
          place: placeKey(location),
          notes: found.notes,
          highlights,
          marks: found.marks,
        };
        const current = lead && request === latestChapter;
        set((state) => ({
          places: keepPlace(state.places, data),
          ...(current || state.chapter?.place === data.place ? { chapter: data } : {}),
        }));
      } catch (error) {
        if (lead && request === latestChapter) {
          set({ chapter: null, problem: api.errorMessage(error) });
        }
      }
    },

    async loadAll(filter = get().all.filter) {
      const request = ++latestList;
      set((state) => ({ all: { ...state.all, filter } }));
      try {
        const notes = await api.listNotes(filter);
        if (request === latestList) set({ all: { filter, notes, loaded: true } });
      } catch (error) {
        if (request === latestList) set({ problem: api.errorMessage(error) });
      }
    },

    async loadProgress() {
      const request = ++latestProgress;
      try {
        const [read, watched, learned, favourites, plan, minutes, byHeart, prayers] =
          await Promise.all([
            api.readChapters(),
            api.watchedChapters(),
            api.learnedQuestions(),
            api.favourites(),
            api.followedPlan(),
            api.dayMinutes(),
            api.byHeart(),
            api.prayers(),
          ]);
        if (request === latestProgress) {
          set({
            progress: {
              read,
              watched: watched ?? [],
              learned: learned ?? [],
              favourites,
              plan,
              minutes: minutes ?? null,
              byHeart: byHeart ?? [],
              prayers: prayers ?? [],
              loaded: true,
            },
          });
        }
      } catch (error) {
        if (request === latestProgress) set({ problem: api.errorMessage(error) });
      }
    },

    async setRead(location, read) {
      markChapter(location, (marks) => ({ ...marks, read }));
      try {
        await api.setRead(location.book, location.chapter, read);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await refresh();
    },

    async setWatched(location) {
      try {
        await api.setWatched(location.book, location.chapter);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      if (get().progress.loaded) await get().loadProgress();
    },

    async setLearned(question, learned) {
      // Shown at once; the notebook catches up.
      set((state) => ({
        progress: {
          ...state.progress,
          learned: [
            ...(learned ? [{ question, learned: Date.now() }] : []),
            ...state.progress.learned.filter((entry) => entry.question !== question),
          ],
        },
      }));
      try {
        await api.setLearned(question, learned);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await get().loadProgress();
    },

    async startPlan(plan, start) {
      // Shown at once; the notebook catches up. Moving a plan read again goes on reading it again.
      set((state) => {
        const before = state.progress.plan;
        const since = before?.plan === plan ? before.since : null;
        return {
          progress: { ...state.progress, plan: { plan, start, updated: Date.now(), since } },
        };
      });
      try {
        await api.startPlan(plan, start);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await get().loadProgress();
    },

    async restartPlan(plan, start) {
      const now = Date.now();
      set((state) => ({
        progress: { ...state.progress, plan: { plan, start, updated: now, since: now } },
      }));
      try {
        await api.restartPlan(plan, start);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await get().loadProgress();
    },

    async stopPlan() {
      set((state) => ({ progress: { ...state.progress, plan: null } }));
      try {
        await api.stopPlan();
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await get().loadProgress();
    },

    async setDayMinutes(minutes, start) {
      // Shown at once, the time and the plan's first day together; the notebook catches up.
      set(({ progress }) => {
        const plan =
          progress.plan === null || start === null ? progress.plan : { ...progress.plan, start };
        return { progress: { ...progress, minutes, plan } };
      });
      try {
        await api.setDayMinutes(minutes, start);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await get().loadProgress();
    },

    async setFavourite(location, from, to, favourite) {
      markChapter(location, (marks) => {
        if (from === null) return { ...marks, favourite };
        const low = Math.min(from, to ?? from);
        const high = Math.max(from, to ?? from);
        const others = marks.favourite_verses.filter((verse) => verse < low || verse > high);
        const added = favourite
          ? Array.from({ length: high - low + 1 }, (_, index) => low + index)
          : [];
        return { ...marks, favourite_verses: [...others, ...added].sort((a, b) => a - b) };
      });
      try {
        await api.setFavourite(location.book, location.chapter, from, to, favourite);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      await refresh();
    },

    addByHeart: (passage, today) => write(() => api.addByHeart(passage, today)),
    goOver: (passage, how, today) => write(() => api.goOver(passage, how, today)),
    removeByHeart: (passage) => write(() => api.removeByHeart(passage)),
    addPrayer: (body, passage) => write(() => api.addPrayer(body, passage)),
    setAnswered: (id, answered) => write(() => api.setAnswered(id, answered)),
    changePrayer: (prayer) => write(() => api.changePrayer(prayer)),
    removePrayer: (id) => write(() => api.removePrayer(id)),

    setPanelOpen(open) {
      if (!open) void get().finish();
      set({ panelOpen: open });
      remember("notes-panel", open);
    },

    setView(view) {
      set({ view });
      if (view === "all") void get().loadAll();
    },

    async highlight(location, from, to, colour) {
      const key = placeKey(location);
      // Shown at once; the notebook catches up.
      set((state) =>
        changePlace(state, key, (data) => {
          const highlights = { ...data.highlights };
          for (let verse = Math.min(from, to); verse <= Math.max(from, to); verse++) {
            if (colour === null) delete highlights[verse];
            else highlights[verse] = colour;
          }
          return { ...data, highlights };
        }),
      );
      try {
        await api.setHighlight(location.book, location.chapter, from, to, colour);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
        await get().loadChapter(location);
      }
    },

    async startNote(passage) {
      await get().finish();
      set({
        panelOpen: true,
        view: passage === null ? "all" : "chapter",
        editing: {
          draft: { id: null, title: passage === null ? "" : null, body: "", passage },
          fresh: true,
          saved: true,
        },
      });
      remember("notes-panel", true);
    },

    async edit(note) {
      if (get().editing?.draft.id === note.id) return;
      await get().finish();
      set({
        editing: {
          draft: { id: note.id, title: note.title, body: note.body, passage: note.passage },
          fresh: false,
          saved: true,
        },
      });
    },

    change(fields) {
      set((state) =>
        state.editing === null
          ? {}
          : {
              editing: {
                ...state.editing,
                draft: { ...state.editing.draft, ...fields },
                saved: false,
              },
            },
      );
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => void save(), SAVE_PAUSE);
    },

    async finish() {
      const { editing } = get();
      if (editing === null) return;
      await save();
      const now = get().editing;
      if (now !== null && isEmpty(now.draft) && now.draft.id !== null) {
        await get().remove(now.draft.id);
      }
      set({ editing: null });
      await refresh();
    },

    async remove(id) {
      window.clearTimeout(saveTimer);
      await saving;
      try {
        await api.deleteNote(id);
        wrote();
      } catch (error) {
        set({ problem: api.errorMessage(error) });
      }
      if (get().editing?.draft.id === id) set({ editing: null });
      await refresh();
    },

    show(id) {
      set({ panelOpen: true, view: "chapter", spotlight: { id, key: ++spotlights } });
      remember("notes-panel", true);
    },
  };
});

const NO_HIGHLIGHTS: Readonly<Record<number, Colour>> = {};
const NO_MARKS: ChapterMarks = { read: false, favourite: false, favourite_verses: [] };

/** Whether a chapter is marked as read, as far as its marks have been read. */
export const isRead = (location: Location) =>
  dataOf(useNotes.getState(), location)?.marks.read ?? false;

/** What the reader has marked in a chapter: `noted` has the note on each verse that has one. */
export function useMarked({ book, chapter }: Location) {
  const mine = useNotes((state) => dataOf(state, { book, chapter }));
  return useMemo(() => {
    const noted = new Map<number, string>();
    for (const { id, passage } of mine?.notes ?? []) {
      if (passage === null) continue;
      const verse = passage.chapter === chapter ? passage.verse : 1;
      if (!noted.has(verse)) noted.set(verse, id);
    }
    const marks = mine?.marks ?? NO_MARKS;
    return {
      highlights: mine?.highlights ?? NO_HIGHLIGHTS,
      marks,
      favourites: new Set(marks.favourite_verses),
      noted,
    };
  }, [mine, chapter]);
}

import { create } from "zustand";
import * as api from "./api";
import { recall, remember } from "./remember";
import type {
  ChapterMarks,
  Colour,
  Favourite,
  FollowedPlan,
  Location,
  Note,
  NoteDraft,
  Passage,
  ReadChapter,
} from "./types";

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

interface ChapterData {
  place: string;
  notes: Note[];
  /** Highlighted verses and their colours. */
  highlights: Record<number, Colour>;
  marks: ChapterMarks;
}

/** Everything read and starred, and the plan followed, for the home screen and the book pages. */
export interface ReadingRecord {
  read: ReadChapter[];
  favourites: Favourite[];
  plan: FollowedPlan | null;
  loaded: boolean;
}

interface NotesState {
  panelOpen: boolean;
  view: NotesView;
  chapter: ChapterData | null;
  all: { filter: string; notes: Note[]; loaded: boolean };
  progress: ReadingRecord;
  editing: Editing | null;
  /** A note to bring into view and mark in the panel, such as one opened from the text. */
  spotlight: { id: string; key: number } | null;
  /** The notebook could not be read or written. */
  problem: string | null;
  loadChapter: (location: Location) => Promise<void>;
  loadAll: (filter?: string) => Promise<void>;
  loadProgress: () => Promise<void>;
  /** Marks a chapter as read, or as not read again. */
  setRead: (location: Location, read: boolean) => Promise<void>;
  /** Follows a reading plan from `start`, a local date; or moves the start of the one followed. */
  startPlan: (plan: string, start: string) => Promise<void>;
  /** Stops following the reading plan. The chapters read stay read. */
  stopPlan: () => Promise<void>;
  /** Stars verses `from` to `to`, or with `from` null the whole chapter; or takes the star away. */
  setFavourite: (
    location: Location,
    from: number | null,
    to: number | null,
    favourite: boolean,
  ) => Promise<void>;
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

const writeListeners = new Set<() => void>();

/** Calls `listener` after every change written to the notebook. Returns how to stop. */
export function onNotebookWrite(listener: () => void): () => void {
  writeListeners.add(listener);
  return () => writeListeners.delete(listener);
}

const wrote = () => {
  for (const listener of writeListeners) listener();
};

export const notesInitialState = {
  panelOpen: false,
  view: "chapter",
  chapter: null,
  all: { filter: "", notes: [], loaded: false },
  progress: { read: [], favourites: [], plan: null, loaded: false },
  editing: null,
  spotlight: null,
  problem: null,
} satisfies Partial<NotesState>;

/** How long typing must pause before a note is saved. */
export const SAVE_PAUSE = 500;

const placeKey = (location: Location) => `${location.book} ${location.chapter}`;
const isEmpty = (draft: NoteDraft) => draft.body.trim() === "" && (draft.title ?? "").trim() === "";

let latestChapter = 0;
let latestList = 0;
let latestProgress = 0;
let saveTimer: number | undefined;
// Saves run one after another, so a new note is created once and then only changed.
let saving: Promise<void> = Promise.resolve();
let spotlights = 0;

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
    const { chapter, all, panelOpen, view } = get();
    if (chapter !== null) {
      const [book, number] = chapter.place.split(" ");
      if (book !== undefined && number !== undefined) {
        await get().loadChapter({ book, chapter: Number(number) });
      }
    }
    if (all.loaded || (panelOpen && view === "all")) await get().loadAll(all.filter);
    if (get().progress.loaded) await get().loadProgress();
  };

  /** Changes the open chapter's marks on screen at once; the notebook catches up. */
  const markChapter = (location: Location, change: (marks: ChapterMarks) => ChapterMarks) =>
    set((state) =>
      state.chapter?.place === placeKey(location)
        ? { chapter: { ...state.chapter, marks: change(state.chapter.marks) } }
        : {},
    );

  return {
    ...notesInitialState,
    panelOpen: recall<boolean>("notes-panel") === true,

    reload: () => refresh(),

    async loadChapter(location) {
      const request = ++latestChapter;
      try {
        const found = await api.chapterNotes(location.book, location.chapter);
        if (request !== latestChapter) return;
        const highlights: Record<number, Colour> = {};
        for (const { verse, colour } of found.highlights) highlights[verse] = colour;
        set({
          chapter: {
            place: placeKey(location),
            notes: found.notes,
            highlights,
            marks: found.marks,
          },
        });
      } catch (error) {
        if (request === latestChapter) {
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
        const [read, favourites, plan] = await Promise.all([
          api.readChapters(),
          api.favourites(),
          api.followedPlan(),
        ]);
        if (request === latestProgress) {
          set({ progress: { read, favourites, plan, loaded: true } });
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

    async startPlan(plan, start) {
      // Shown at once; the notebook catches up.
      set((state) => ({
        progress: { ...state.progress, plan: { plan, start, updated: Date.now() } },
      }));
      try {
        await api.startPlan(plan, start);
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
      set((state) => {
        if (state.chapter?.place !== key) return {};
        const highlights = { ...state.chapter.highlights };
        for (let verse = Math.min(from, to); verse <= Math.max(from, to); verse++) {
          if (colour === null) delete highlights[verse];
          else highlights[verse] = colour;
        }
        return { chapter: { ...state.chapter, highlights } };
      });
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

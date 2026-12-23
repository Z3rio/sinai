import { Check, Library } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNotes } from "../notes";
import { useReader } from "../store";
import {
  paneState,
  STUDY_TOOLS,
  type StudyTool,
  TOOLS,
  toggleStudyPane,
  useStudy,
  useStudyPane,
} from "../study";
import type { Book, Place } from "../types";
import { useWorkspace } from "../workspace/store";
import { CommentaryPane } from "./CommentaryPane";
import { CrossReferencePane } from "./CrossReferencePane";
import { MapPane } from "./MapPane";
import { PeoplePlacesPane } from "./PeoplePlacesPane";
import { ThemesPane } from "./ThemesPane";
import { TranslationsPane } from "./TranslationsPane";
import { WordsPane } from "./WordsPane";

/*
 * The study tools' faces: their buttons (in the window's bar on a computer, in the page's bar on
 * a phone) and what each shows, the same in a pane of the workspace and in the phone's drawer.
 */

const NO_BOOKS: Book[] = [];

/** The books of the translation being read, for the tools that name them. */
export const useBooks = () =>
  useReader((state) => (state.library.status === "ready" ? state.library.books : NO_BOOKS));

/** Where the text being read is: its chapter, and the verse picked or gone to in it, if any. */
function useReadingPlace(): Place {
  const book = useReader((state) => state.reading.location.book);
  const chapter = useReader((state) => state.reading.location.chapter);
  const picked = useStudy(({ picked: at }) =>
    at !== null && at.book === book && at.chapter === chapter ? at.verse : undefined,
  );
  const gone = useReader((state) =>
    state.focus !== null &&
    state.focus.book === state.reading.location.book &&
    state.focus.chapter === state.reading.location.chapter
      ? state.focus.from
      : undefined,
  );
  return { book, chapter, verse: picked ?? gone };
}

const goThere = (place: Place) => {
  void useReader.getState().goTo(place);
};

/** A verse picked in a tool: where the text goes. */
type OnGo = (place: Place) => void;

/** The commentary on the text being read, following it verse by verse. */
export function CommentaryStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  return (
    <div className="study-pane">
      <CommentaryPane place={useReadingPlace()} onGo={onGo} books={useBooks()} />
    </div>
  );
}

/** The verse of the text being read in every translation, following it verse by verse. */
export function TranslationsStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  const library = useReader((state) => state.library);
  const place = useReadingPlace();
  if (library.status !== "ready") return null;
  return (
    <div className="study-pane">
      <TranslationsPane
        place={place}
        onGo={onGo}
        books={library.books}
        translation={library.info.id}
        modules={library.modules}
      />
    </div>
  );
}

/** The passages the verses of the text being read link to, following it verse by verse. */
export function ReferencesStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  return (
    <div className="study-pane">
      <CrossReferencePane place={useReadingPlace()} onGo={onGo} books={useBooks()} />
    </div>
  );
}

/** The themes the verses of the text being read are on, following it verse by verse. */
export function ThemesStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  return (
    <div className="study-pane">
      <ThemesPane place={useReadingPlace()} onGo={onGo} books={useBooks()} />
    </div>
  );
}

/** The Hebrew and Greek words behind the text being read, following it verse by verse. */
export function WordsStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  const translation = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : undefined,
  );
  return (
    <div className="study-pane">
      <WordsPane
        place={useReadingPlace()}
        onGo={onGo}
        books={useBooks()}
        translation={translation}
      />
    </div>
  );
}

/** The people and places the chapter being read names. */
export function PeopleStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  const { book, chapter } = useReadingPlace();
  return (
    <div className="study-pane">
      <PeoplePlacesPane place={{ book, chapter }} onGo={onGo} />
    </div>
  );
}

/** The map of the Bible lands, marking the places the chapter being read names. */
export function MapStudyPane({ onGo = goThere }: { onGo?: OnGo }) {
  const { book, chapter } = useReadingPlace();
  return <MapPane place={{ book, chapter }} onGo={onGo} books={useBooks()} />;
}

/** Whether the chapter being read has notes of the reader's. */
function useChapterHasNotes(): boolean {
  const place = useReader(
    (state) => `${state.reading.location.book} ${state.reading.location.chapter}`,
  );
  return useNotes((state) => state.chapter?.place === place && state.chapter.notes.length > 0);
}

/** The small dot on the notes' button when the chapter has notes and they are out of sight. */
function NotesDot() {
  return (
    <span
      aria-hidden="true"
      className="absolute top-[5px] right-[5px] size-[5px] rounded-full bg-accent"
    />
  );
}

/**
 * A study tool's button in the window's bar: pressed, in the accent, while its pane is in the
 * workspace. See `toggleStudyPane` for what a press does.
 */
export function StudyPaneButton({ kind }: { kind: StudyTool }) {
  const state = useStudyPane(kind);
  const notes = useChapterHasNotes();
  const tool = TOOLS[kind];
  const label = `${state === "shown" ? "Hide" : "Show"} ${tool.the}`;
  return (
    <button
      type="button"
      className="icon-button study-button relative"
      aria-label={label}
      aria-pressed={state !== "closed"}
      title={label}
      onClick={() => toggleStudyPane(kind)}
    >
      <tool.icon size={16} strokeWidth={1.75} aria-hidden="true" />
      {kind === "notes" && notes && state !== "shown" ? <NotesDot /> : null}
    </button>
  );
}

/** The tools with a button each where the bar has room, and a row in the menu where it has not. */
export const MENU_TOOLS = STUDY_TOOLS.filter((kind) => kind !== "notes");

/**
 * The study tools but the notes in one menu, for a window bar too narrow for a button each (the
 * bar's styles choose which is shown).
 */
export function StudyToolsMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  // The ones in the workspace, as one string so an equal list is the same.
  const inWorkspace = useWorkspace((state) =>
    MENU_TOOLS.filter((kind) => paneState(state, kind) !== "closed").join(" "),
  ).split(" ");
  const any = inWorkspace[0] !== "";

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={menu} className="study-narrow relative">
      <button
        type="button"
        className="icon-button study-button"
        aria-label="More study tools"
        title="Commentary, translations, cross-references, themes, Hebrew and Greek, people and places, map"
        aria-expanded={open}
        data-on={any ? "" : undefined}
        onClick={() => setOpen((was) => !was)}
      >
        <Library size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 z-10 flex w-[232px] origin-top-right flex-col gap-0.5 rounded-xl border border-line-strong bg-raised p-1.5 shadow-[var(--shadow-pop)]">
          <p className="px-2 pt-1 pb-1.5 font-medium text-[11.5px] text-faint">Study tools</p>
          {MENU_TOOLS.map((kind) => {
            const tool = TOOLS[kind];
            const shown = inWorkspace.includes(kind);
            return (
              <button
                key={kind}
                type="button"
                className="arrange-row study-row"
                aria-pressed={shown}
                onClick={() => {
                  setOpen(false);
                  toggleStudyPane(kind);
                }}
              >
                <tool.icon size={15} strokeWidth={1.75} aria-hidden="true" />
                {tool.title}
                {shown ? (
                  <Check size={14} strokeWidth={2} aria-hidden="true" className="study-row-check" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/**
 * On a phone, the one button for the study drawer: it opens at the tool used last, and wears
 * that tool's icon and name.
 */
export function StudyButton() {
  const open = useNotes((state) => state.panelOpen);
  const kind = useStudy((state) => state.tool);
  const notes = useChapterHasNotes();
  const tool = TOOLS[kind];
  const label = `${open ? "Hide" : "Show"} ${tool.the}`;
  return (
    <button
      type="button"
      className="icon-button study-button relative"
      aria-label={label}
      aria-pressed={open}
      title={label}
      onClick={() => useNotes.getState().setPanelOpen(!open)}
    >
      <tool.icon size={16} strokeWidth={1.75} aria-hidden="true" />
      {kind === "notes" && notes && !open ? <NotesDot /> : null}
    </button>
  );
}

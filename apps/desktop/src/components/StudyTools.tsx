import { Check, ChevronDown, Library } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNotes } from "../notes";
import { useReader } from "../store";
import { paneState, STUDY_TOOLS, TOOLS, toggleStudyPane, useStudy, useStudyPane } from "../study";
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
 * The study tools' faces: their menu in the window's bar on a computer, their button in the page's bar on
 * a phone, and what each shows, the same in a pane of the workspace and in the phone's drawer.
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
function NotesDot({ at = "top-[5px] right-[5px]" }: { at?: string }) {
  return <span aria-hidden="true" className={`absolute ${at} size-[5px] rounded-full bg-accent`} />;
}

/**
 * Every study tool in one menu in the window's bar: its name and what it is for, the ones in the
 * workspace checked. See `toggleStudyPane` for what a press does.
 */
export function StudyMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  // The ones in the workspace, as one string so an equal list is the same.
  const inWorkspace = useWorkspace((state) =>
    STUDY_TOOLS.filter((kind) => paneState(state, kind) !== "closed").join(" "),
  ).split(" ");
  const notes = useChapterHasNotes();
  const notesShown = useStudyPane("notes") === "shown";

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
    <div ref={menu} className="relative">
      <button
        type="button"
        className="bar-button"
        aria-label="Study"
        aria-expanded={open}
        title={notes && !notesShown ? "This chapter has notes of yours" : undefined}
        onClick={() => setOpen((was) => !was)}
      >
        <span className="relative">
          <Library size={15} strokeWidth={1.75} aria-hidden="true" />
          {notes && !notesShown ? <NotesDot at="-top-0.5 -right-1" /> : null}
        </span>
        <span className="bar-word">Study</span>
        <ChevronDown size={12} strokeWidth={2} aria-hidden="true" className="text-faint" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 z-10 flex w-[268px] origin-top-right flex-col rounded-xl border border-line-strong bg-raised p-1.5 shadow-[var(--shadow-pop)]">
          {STUDY_TOOLS.map((kind) => {
            const tool = TOOLS[kind];
            const shown = inWorkspace.includes(kind);
            return (
              <button
                key={kind}
                type="button"
                className="study-row"
                aria-label={`${tool.title}: ${tool.about}`}
                aria-pressed={shown}
                onClick={() => {
                  setOpen(false);
                  toggleStudyPane(kind);
                }}
              >
                <tool.icon size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col items-start">
                  <span className="text-[13px] text-ink">{tool.title}</span>
                  <span className="text-[11.5px] text-faint">{tool.about}</span>
                </span>
                {shown ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : null}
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

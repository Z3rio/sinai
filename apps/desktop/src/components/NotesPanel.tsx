import { Cloud, CloudOff, NotebookPen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { jump } from "../jump";
import { closeUp, scrollBehaviour } from "../motion";
import { chapterBook } from "../navigation";
import { type Editing, useNotes } from "../notes";
import { sectionOf } from "../sections";
import { useSettings } from "../settings";
import { useReader } from "../store";
import { useSync } from "../sync";
import type { Book, Location, Note, Passage } from "../types";
import { Invite } from "./Invite";
import { Segments } from "./Segments";

/** `John 3:16`, `John 3:16–18`, `John 2:23–3:2`; without the book when `short`. */
export function passageName(books: readonly Book[], passage: Passage, short = false): string {
  const { chapter, verse, end_chapter: endChapter, end_verse: endVerse } = passage;
  const end =
    endChapter !== chapter
      ? `\u2013${endChapter}:${endVerse}`
      : endVerse !== verse
        ? `\u2013${endVerse}`
        : "";
  const place = `${chapter}:${verse}${end}`;
  return short ? place : `${chapterBook(books, passage.book)} ${place}`;
}

const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const fullDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** When something happened, as briefly as is still clear: `14:05`, `Tuesday`, `3 Mar`. */
export function when(at: number, now = Date.now()): string {
  const then = new Date(at);
  const today = new Date(now);
  if (then.toDateString() === today.toDateString()) return time.format(then);
  if (now - at < 6 * 24 * 60 * 60 * 1000 && now > at) return weekday.format(then);
  if (then.getFullYear() === today.getFullYear()) return dayMonth.format(then);
  return fullDate.format(then);
}

/** References with a verse, such as `jn 3:16` or `Romans 8:28-30`, written in a note. */
const REFERENCE =
  /((?:[1-3]\s?)?[A-Za-z][A-Za-z.]+)\s?(\d{1,3}):(\d{1,3})(?:\s?[-\u2013]\s?(\d{1,3}))?/g;

/** A note's text, with the references in it made into links to their verses. */
function withLinks(
  text: string,
  books: readonly Book[],
  here: Location,
  onGo: (target: { book: string; chapter: number; verse?: number; to?: number }) => void,
): ReactNode[] {
  const pieces: ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(REFERENCE)) {
    const target = jump(books, match[0], here, 1)[0];
    if (target === undefined || target.verse === undefined) continue;
    const start = match.index;
    if (start > at) pieces.push(text.slice(at, start));
    const { verse, to } = target;
    pieces.push(
      <button
        key={start}
        type="button"
        className="note-link"
        onClick={(event) => {
          event.stopPropagation();
          onGo({
            book: target.book.code,
            chapter: target.chapter,
            verse,
            ...(to === undefined ? {} : { to }),
          });
        }}
      >
        {match[0]}
      </button>,
    );
    at = start + match[0].length;
  }
  if (at < text.length) pieces.push(text.slice(at));
  return pieces;
}

/**
 * The notes beside the text: those of the chapter being read, or all of them. On a computer a
 * pane of the workspace, whose tab closes it; on a phone one of the tools in the study drawer
 * (`StudyDrawer`), which has the close button.
 */
export function NotesPanel({
  books,
  docked = false,
}: {
  books: readonly Book[];
  /** A pane of the workspace; otherwise the notes are in the phone's drawer. */
  docked?: boolean;
}) {
  const view = useNotes((state) => state.view);
  const problem = useNotes((state) => state.problem);
  const setView = useNotes((state) => state.setView);
  const startNote = useNotes((state) => state.startNote);
  const Wrapper = docked ? "aside" : "section";

  return (
    <Wrapper className={docked ? "notes-panel" : "drawer-notes"} aria-label="Notes">
      <div className="notes-head">
        <fieldset className="m-0 min-w-0 flex-1 border-0 p-0">
          <legend className="sr-only">Which notes</legend>
          <Segments
            options={[
              { value: "chapter", label: "This chapter" },
              { value: "all", label: "All notes" },
            ]}
            value={view}
            onChange={setView}
          />
        </fieldset>
        <button
          type="button"
          className="icon-button"
          aria-label="New study note"
          title="New study note"
          onClick={() => void startNote(null)}
        >
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      {problem === null ? null : (
        <p role="alert" className="mx-4 mb-2 text-[12.5px] text-muted">
          {problem}
        </p>
      )}
      {view === "chapter" ? <ChapterNotes books={books} /> : <AllNotes books={books} />}
      <SyncLine />
    </Wrapper>
  );
}

/** How sync stands, at the foot of the notes; it opens the sync settings. */
function SyncLine() {
  const status = useSync((state) => state.status);
  const running = useSync((state) => state.running);
  const problem = useSync((state) => state.problem);
  if (status === null) return null;

  const on = status.server !== null;
  const text = !on
    ? "Only on this device"
    : running
      ? "Syncing…"
      : problem !== null
        ? "Not synced"
        : status.last === null
          ? "Not synced yet"
          : `Synced ${when(status.last)}`;
  const Icon = on && problem === null ? Cloud : CloudOff;

  return (
    <button
      type="button"
      className="notes-sync"
      data-problem={on && problem !== null ? "" : undefined}
      title={problem ?? undefined}
      onClick={() => useSettings.getState().show("sync")}
    >
      <Icon size={13} strokeWidth={1.9} aria-hidden="true" />
      <span aria-live="polite">{text}</span>
      <span className="ml-auto">{on ? "Sync" : "Set up sync"}</span>
    </button>
  );
}

function ChapterNotes({ books }: { books: readonly Book[] }) {
  const location = useReader((state) => state.reading.location);
  const place = `${location.book} ${location.chapter}`;
  const chapter = useNotes((state) => state.chapter);
  const editing = useNotes((state) => state.editing);
  const notes = chapter?.place === place ? chapter.notes : [];
  const fresh = editing?.fresh === true && editing.draft.passage !== null ? editing : null;
  const name = `${chapterBook(books, location.book)} ${location.chapter}`;

  return (
    <div className="notes-list arrive">
      {fresh === null ? null : (
        <div key="editor" className="unfold">
          <Editor editing={fresh} books={books} />
        </div>
      )}
      {notes.map((note) =>
        note.id === editing?.draft.id ? (
          editing.fresh ? null : (
            <Editor key="editor" editing={editing} books={books} />
          )
        ) : (
          <NoteCard key={note.id} note={note} books={books} short />
        ),
      )}
      {notes.length === 0 && fresh === null ? (
        <div className="px-3 pt-3">
          {/* The way in is the text beside it, so there is no button. */}
          <Invite icon={NotebookPen}>
            Select verses in {name}, or press a verse number, and choose Note: what you write on
            them stands here.
          </Invite>
        </div>
      ) : null}
    </div>
  );
}

function AllNotes({ books }: { books: readonly Book[] }) {
  const all = useNotes((state) => state.all);
  const editing = useNotes((state) => state.editing);
  const loadAll = useNotes((state) => state.loadAll);
  const [filter, setFilter] = useState(all.filter);
  const fresh = editing?.fresh === true && editing.draft.passage === null ? editing : null;

  useEffect(() => {
    if (filter === useNotes.getState().all.filter && useNotes.getState().all.loaded) return;
    const timer = window.setTimeout(() => void loadAll(filter), 150);
    return () => window.clearTimeout(timer);
  }, [filter, loadAll]);

  return (
    <>
      <div className="mx-3 mb-2 flex h-8 flex-none items-center gap-2 rounded-lg border border-line px-2.5 transition-colors focus-within:border-faint">
        <Search size={14} strokeWidth={2} aria-hidden="true" className="flex-none text-faint" />
        <input
          type="search"
          aria-label="Find in notes"
          placeholder="Find in notes"
          spellCheck={false}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="search-field h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-faint"
        />
      </div>
      <div className="notes-list arrive">
        {fresh === null ? null : (
          <div key="editor" className="unfold">
            <Editor editing={fresh} books={books} />
          </div>
        )}
        {all.notes.map((note) =>
          note.id === editing?.draft.id ? (
            editing.fresh ? null : (
              <Editor key="editor" editing={editing} books={books} />
            )
          ) : (
            <NoteCard key={note.id} note={note} books={books} short={false} />
          ),
        )}
        {all.loaded && all.notes.length === 0 && fresh === null ? (
          all.filter.trim() === "" ? (
            <div className="px-3 pt-3">
              <Invite
                icon={NotebookPen}
                way="Write a note"
                onPress={() => void useNotes.getState().startNote(null)}
              >
                What you write is kept here: on a verse, or as a study note about anything.
              </Invite>
            </div>
          ) : (
            <p className="px-3 pt-4 text-[12.5px] text-faint">No note has “{all.filter.trim()}”.</p>
          )
        ) : null}
      </div>
    </>
  );
}

/** The colour of the part of the Bible a note is about, for its card. */
function tint(books: readonly Book[], passage: Passage | null): CSSProperties | undefined {
  const book = passage === null ? undefined : books.find((b) => b.code === passage.book);
  if (book === undefined) return undefined;
  const section = sectionOf(book);
  return { "--accent-h": section.hue, "--accent-c": section.chroma } as CSSProperties;
}

function NoteCard({ note, books, short }: { note: Note; books: readonly Book[]; short: boolean }) {
  const edit = useNotes((state) => state.edit);
  const spotlight = useNotes((state) =>
    state.spotlight?.id === note.id ? state.spotlight.key : null,
  );
  const goTo = useReader((state) => state.goTo);
  const here = useReader((state) => state.reading.location);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    if (spotlight !== null)
      card.current?.scrollIntoView?.({ block: "nearest", behavior: scrollBehaviour() });
  }, [spotlight]);

  const { passage } = note;
  const openPassage = () => {
    if (passage === null) return;
    void goTo({
      book: passage.book,
      chapter: passage.chapter,
      verse: passage.verse,
      to: passage.chapter === passage.end_chapter ? passage.end_verse : undefined,
    });
    useNotes.getState().show(note.id);
  };

  return (
    <article
      ref={card}
      key={spotlight ?? "card"}
      className="note tint"
      style={tint(books, passage)}
      data-spotlight={spotlight === null ? undefined : ""}
      aria-label={
        passage === null ? (note.title ?? "Study note") : `Note on ${passageName(books, passage)}`
      }
    >
      <header className="flex h-6 items-center gap-2">
        {passage === null ? (
          <h3 className="note-title truncate">{note.title?.trim() || "Untitled study"}</h3>
        ) : (
          <button type="button" className="note-place" onClick={openPassage}>
            {short ? null : (
              <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
            )}
            {passageName(books, passage, short)}
          </button>
        )}
        <span className="ml-auto flex-none text-[11px] text-faint tabular-nums">
          {when(note.updated)}
        </span>
        <button
          type="button"
          className="note-edit"
          aria-label="Edit note"
          title="Edit note"
          onClick={() => void edit(note)}
        >
          <Pencil size={13} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the Edit button is the keyboard's way in */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: as above */}
      <div className="note-body" onClick={() => void edit(note)}>
        {withLinks(note.body, books, here, (target) => void goTo(target))}
      </div>
    </article>
  );
}

function Editor({ editing, books }: { editing: Editing; books: readonly Book[] }) {
  const change = useNotes((state) => state.change);
  const finish = useNotes((state) => state.finish);
  const remove = useNotes((state) => state.remove);
  const [confirming, setConfirming] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);
  const card = useRef<HTMLElement>(null);
  const { draft } = editing;
  const study = draft.passage === null;

  // Writing starts in the text, or in the title of a new study note.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the editor opens
  useLayoutEffect(() => {
    const [before, box] = [document.activeElement, card.current];
    const byKeys = before?.matches(":focus-visible") === true;
    if (!study || draft.id !== null) text.current?.focus();
    // Come to with the keys, it gives the focus back to where it was: the verse, for a note on one.
    if (!byKeys || !(before instanceof HTMLElement)) return;
    return () => {
      if (box?.contains(document.activeElement)) before.focus({ preventScroll: true });
    };
  }, []);

  const keys = (event: React.KeyboardEvent) => {
    if (event.key === "Escape" || (event.key === "Enter" && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      void finish();
    }
  };

  const status = editing.error ?? (editing.saved ? (draft.id === null ? "" : "Saved") : "Saving…");

  return (
    <article
      ref={card}
      className="note note-editing tint"
      style={tint(books, draft.passage)}
      aria-label="Writing a note"
    >
      {study ? (
        <input
          // biome-ignore lint/a11y/noAutofocus: a new study note starts with its title
          autoFocus={draft.id === null}
          type="text"
          aria-label="Title"
          placeholder="Title"
          value={draft.title ?? ""}
          onChange={(event) => change({ title: event.target.value })}
          onKeyDown={keys}
          className="note-title w-full bg-transparent outline-none placeholder:text-faint"
        />
      ) : draft.passage === null ? null : (
        <p className="note-place">{passageName(books, draft.passage)}</p>
      )}
      <textarea
        ref={text}
        aria-label="Note"
        placeholder={
          study ? "Write your study. References like jn 3:16 become links." : "Write a note…"
        }
        value={draft.body}
        onChange={(event) => change({ body: event.target.value })}
        onKeyDown={keys}
        rows={3}
        className="note-input"
      />
      <footer className="flex h-7 items-center gap-1 text-[11.5px] text-faint">
        <span aria-live="polite" className={editing.error === undefined ? "" : "text-muted"}>
          {status}
        </span>
        {draft.id === null ? null : (
          <button
            type="button"
            className={`bar-button ml-auto gap-1.5 px-2 ${confirming ? "text-ink" : ""}`}
            onBlur={() => setConfirming(false)}
            onClick={() => {
              if (!confirming) setConfirming(true);
              else if (draft.id !== null) {
                closeUp(card.current);
                void remove(draft.id);
              }
            }}
          >
            <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
            {confirming ? "Delete this note?" : "Delete"}
          </button>
        )}
        <button
          type="button"
          className={`bar-button px-2.5 font-medium text-ink ${draft.id === null ? "ml-auto" : ""}`}
          onClick={() => void finish()}
        >
          Done
        </button>
      </footer>
    </article>
  );
}

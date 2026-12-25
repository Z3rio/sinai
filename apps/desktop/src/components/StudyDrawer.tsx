import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { scrollBehaviour, useGlide } from "../motion";
import { chapterBook } from "../navigation";
import { useNotes } from "../notes";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import { STUDY_TOOLS, type StudyTool, TOOLS, useStudy } from "../study";
import type { Book, Place } from "../types";
import { NotesPanel } from "./NotesPanel";
import {
  CommentaryStudyPane,
  MapStudyPane,
  PeopleStudyPane,
  ReferencesStudyPane,
  ThemesStudyPane,
  TranslationsStudyPane,
  WordsStudyPane,
} from "./StudyTools";

/**
 * On a phone, Study: one of the dock's four places, with the study tools for the chapter being
 * read (the notes, the commentary, the cross-references, the themes, the Hebrew and Greek, the people and
 * places and the map), one at a time under a row of tabs, as the panes beside the text are tabs on a computer. It shows while `useNotes`'s
 * `panelOpen` is (it was the notes' drawer before the other tools came), and opens at the tool
 * used last. A note opened or started elsewhere turns it to the notes.
 */
export function StudyDrawer({ books }: { books: readonly Book[] }) {
  const open = useNotes((state) => state.panelOpen);
  const tool = useStudy((state) => state.tool);
  const setTool = useStudy((state) => state.setTool);
  const location = useReader((state) => state.reading.location);
  const ids = useId();
  const tabs = useRef<HTMLDivElement>(null);
  useGlide(tabs, '[aria-selected="true"]');
  // A tool is drawn from the first time it is shown, and then kept, hidden, so the map and the
  // commentary stay where the reader left them.
  const [drawn, setDrawn] = useState<ReadonlySet<StudyTool>>(() => new Set());
  if (open && !drawn.has(tool)) setDrawn(new Set([...drawn, tool]));

  useEffect(
    () =>
      useNotes.subscribe((notes, before) => {
        if (
          notes.spotlight !== before.spotlight ||
          (notes.editing !== null && before.editing === null)
        ) {
          useStudy.getState().setTool("notes");
        }
      }),
    [],
  );

  // The tools are wider than a phone: the row of tabs scrolls, and keeps the one shown in its
  // middle, so the ones on either side are in sight. Only the row moves, never the page.
  useEffect(() => {
    const tab = open ? document.getElementById(`${ids}-tab-${tool}`) : null;
    const row = tab?.parentElement;
    if (tab == null || row == null || typeof row.scrollBy !== "function") return;
    const edge = row.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    const by = (at.left + at.right - edge.left - edge.right) / 2;
    row.scrollBy({ left: by, behavior: scrollBehaviour() });
  }, [open, tool, ids]);

  const close = () => useNotes.getState().setPanelOpen(false);
  // A verse picked in a tool is read in the text, which Study covers: it steps aside.
  const go = (place: Place) => {
    void useReader.getState().goTo(place);
    close();
  };

  // The tabs are one stop for Tab; the arrow keys, Home and End move between them.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = STUDY_TOOLS.indexOf(tool);
    const last = STUDY_TOOLS.length - 1;
    const to =
      event.key === "ArrowRight"
        ? at === last
          ? 0
          : at + 1
        : event.key === "ArrowLeft"
          ? at === 0
            ? last
            : at - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    const next = to === null ? undefined : STUDY_TOOLS[to];
    if (next === undefined) return;
    event.preventDefault();
    setTool(next);
    document.getElementById(`${ids}-tab-${next}`)?.focus();
  };

  const body = (kind: StudyTool) =>
    kind === "notes" ? (
      <NotesPanel books={books} />
    ) : kind === "commentary" ? (
      <CommentaryStudyPane onGo={go} />
    ) : kind === "translations" ? (
      <TranslationsStudyPane onGo={go} />
    ) : kind === "references" ? (
      <ReferencesStudyPane onGo={go} />
    ) : kind === "themes" ? (
      <ThemesStudyPane onGo={go} />
    ) : kind === "words" ? (
      <WordsStudyPane onGo={go} />
    ) : kind === "people" ? (
      <PeopleStudyPane onGo={go} />
    ) : (
      <MapStudyPane onGo={go} />
    );

  return (
    <aside className="notes-panel study-drawer" aria-label="Study" inert={!open}>
      <div className="drawer-head">
        <p className="caps m-0">Study · {sectionOf({ code: location.book }).label}</p>
        <h2 className="drawer-title">
          {chapterBook(books, location.book)} {location.chapter}
        </h2>
        <div
          ref={tabs}
          role="tablist"
          aria-label="Study tools"
          className="drawer-tabs glides"
          onKeyDown={onKeyDown}
        >
          {STUDY_TOOLS.map((kind) => {
            const info = TOOLS[kind];
            const selected = kind === tool;
            return (
              <button
                key={kind}
                id={`${ids}-tab-${kind}`}
                type="button"
                role="tab"
                className="drawer-tab"
                aria-selected={selected}
                aria-controls={drawn.has(kind) ? `${ids}-panel-${kind}` : undefined}
                aria-label={info.short === info.title ? undefined : info.title}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTool(kind)}
              >
                {info.short}
              </button>
            );
          })}
        </div>
      </div>
      {STUDY_TOOLS.map((kind) =>
        drawn.has(kind) ? (
          <div
            key={kind}
            id={`${ids}-panel-${kind}`}
            role="tabpanel"
            aria-labelledby={`${ids}-tab-${kind}`}
            className="drawer-body"
            data-kind={kind}
            hidden={kind !== tool}
          >
            {body(kind)}
          </div>
        ) : null,
      )}
    </aside>
  );
}

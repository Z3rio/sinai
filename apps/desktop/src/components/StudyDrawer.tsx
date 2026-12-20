import { X } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useState } from "react";
import { useNotes } from "../notes";
import { useReader } from "../store";
import { STUDY_TOOLS, type StudyTool, TOOLS, useStudy } from "../study";
import type { Book, Place } from "../types";
import { NotesPanel } from "./NotesPanel";
import { CommentaryStudyPane, MapStudyPane, PeopleStudyPane } from "./StudyTools";

/**
 * On a phone, the drawer from the right edge with the study tools: the notes, the commentary,
 * the people and places and the map, one at a time under a row of tabs, as the panes beside the
 * text are tabs on a computer. It is open while `useNotes`'s `panelOpen` is (the drawer was the
 * notes' before the other tools came), and opens at the tool used last. A note opened or started
 * elsewhere turns it to the notes.
 */
export function StudyDrawer({ books }: { books: readonly Book[] }) {
  const open = useNotes((state) => state.panelOpen);
  const tool = useStudy((state) => state.tool);
  const setTool = useStudy((state) => state.setTool);
  const ids = useId();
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

  const close = () => useNotes.getState().setPanelOpen(false);
  // A verse picked in a tool is read in the text, which the drawer covers: it steps aside.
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
    ) : kind === "people" ? (
      <PeopleStudyPane onGo={go} />
    ) : (
      <MapStudyPane onGo={go} />
    );

  return (
    <aside className="notes-panel study-drawer" aria-label="Study tools" inert={!open}>
      <div className="drawer-head">
        <div role="tablist" aria-label="Study tools" className="drawer-tabs" onKeyDown={onKeyDown}>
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
                <info.icon size={17} strokeWidth={1.75} aria-hidden="true" />
                <span className="drawer-tab-label">{info.short}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={`Close ${TOOLS[tool].the}`}
          title="Close"
          onClick={close}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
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

import { useNotes } from "../notes";
import { setSearchHost, useReader } from "../store";
import { isText, useWorkspace } from "./store";
import { tabsOf } from "./tree";

/*
 * What ties the workspace to the rest of the app while it is shown (on a computer): the notes
 * are a pane exactly while they are open, and a search pane, when there is one, takes the
 * search from the sidebar.
 */

const hasKind = (kind: string) => {
  const { root, tabs } = useWorkspace.getState();
  return tabsOf(root).some((id) => tabs[id]?.kind === kind);
};

/** Starts the ties. Returns how to undo them, for when the window turns into a phone's. */
export function connectWorkspace(): () => void {
  const showNotes = (open: boolean) => {
    if (open) useWorkspace.getState().show("notes");
    else if (hasKind("notes")) useWorkspace.getState().hide("notes");
  };
  // As they stand now: open notes join the text, closed ones leave.
  showNotes(useNotes.getState().panelOpen);

  const stops = [
    useNotes.subscribe((notes, before) => {
      if (notes.panelOpen !== before.panelOpen) showNotes(notes.panelOpen);
      // A note opened or started elsewhere brings the notes pane to the front.
      else if (
        notes.panelOpen &&
        (notes.spotlight !== before.spotlight ||
          (notes.editing !== null && before.editing === null))
      ) {
        useWorkspace.getState().show("notes");
      }
    }),
    useWorkspace.subscribe((workspace, before) => {
      if (workspace.root === before.root) return;
      const had = tabsOf(before.root).some((id) => before.tabs[id]?.kind === "notes");
      if (had && !hasKind("notes") && useNotes.getState().panelOpen) {
        useNotes.getState().setPanelOpen(false);
      }
    }),
  ];

  setSearchHost(() => {
    if (!hasKind("search")) return false;
    useWorkspace.getState().show("search");
    return true;
  });

  return () => {
    for (const stop of stops) stop();
    setSearchHost(null);
  };
}

/**
 * Links a text pane to the text being read, or lets it go. Linked again, it goes at once to
 * where the lead is.
 */
export function setLinked(tab: string, linked: boolean): void {
  useWorkspace.getState().setText(tab, { linked });
  if (!linked) return;
  const reader = useReader.getState();
  if (tab === reader.lead || reader.page.kind !== "text") return;
  void reader.goTo(reader.reading.location, true, tab);
}

/** How many text panes there are. */
export function textPanes(): number {
  const { root, tabs } = useWorkspace.getState();
  return tabsOf(root).filter((id) => isText(tabs[id])).length;
}

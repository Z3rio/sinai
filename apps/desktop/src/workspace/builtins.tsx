import {
  BookOpen,
  BookOpenText,
  Columns2,
  Link2,
  Link2Off,
  NotebookPen,
  PanelLeft,
  Search,
  TextSearch,
  X,
} from "lucide-react";
import { isCompact } from "../compact";
import { NotesPanel } from "../components/NotesPanel";
import { SearchPanel } from "../components/SearchPanel";
import { useNotes } from "../notes";
import { useReader } from "../store";
import type { Book } from "../types";
import { type MenuAction, registerCommand, registerMenu, registerPane } from "./registry";
import { isText, type Preset, useWorkspace } from "./store";
import { findGroup } from "./tree";
import { setLinked, textPanes } from "./wiring";

/*
 * The app's own features, registered the way a plugin would register its own: the kinds of
 * pane, the commands for the palette and the keys, and the rows of the right-click menu.
 */

const ready = () => useReader.getState().library.status === "ready";
/** The workspace is shown: on a computer, not on a phone. */
const desk = () => ready() && !isCompact();

const NO_BOOKS: Book[] = [];

/** The translation for a second text pane: another than the lead's, if there is one. */
function secondTranslation(): string | null {
  const { library } = useReader.getState();
  if (library.status !== "ready") return null;
  return library.modules.find((module) => module.id !== library.info.id)?.id ?? library.info.id;
}

function arrange(preset: Preset): void {
  useWorkspace.getState().preset(preset, secondTranslation());
  useNotes.getState().setPanelOpen(preset === "study");
}

let registered = false;

/** Registers everything the app itself brings. Once. */
export function registerBuiltins(): void {
  if (registered) return;
  registered = true;

  registerPane({ kind: "text", title: "Bible", icon: BookOpen, render: () => null });
  registerPane({
    kind: "notes",
    title: "Notes",
    icon: NotebookPen,
    single: true,
    render: () => <NotesPane />,
  });
  registerPane({
    kind: "search",
    title: "Search",
    icon: TextSearch,
    single: true,
    render: () => <SearchPane />,
  });

  registerCommand({
    id: "palette",
    title: "Go to a passage",
    words: "palette jump find place",
    keys: { key: "k", mod: true },
    when: ready,
    run: () => {
      const { paletteOpen, setPaletteOpen } = useReader.getState();
      setPaletteOpen(!paletteOpen);
    },
  });
  registerCommand({
    id: "sidebar",
    title: "Show or hide the book list",
    words: "sidebar books",
    icon: PanelLeft,
    keys: { key: "b", mod: true },
    when: ready,
    run: () => useReader.getState().toggleSidebar(),
  });
  registerCommand({
    id: "search",
    title: "Search the Bible",
    words: "find words",
    icon: Search,
    keys: { key: "f", mod: true, shift: true },
    when: ready,
    run: () => {
      useReader.getState().setPaletteOpen(false);
      useReader.getState().openSearch();
    },
  });
  registerCommand({
    id: "notes",
    title: "Show or hide the notes",
    words: "notes panel",
    icon: NotebookPen,
    keys: { key: "n", mod: true, shift: true },
    when: ready,
    run: () => {
      const notes = useNotes.getState();
      notes.setPanelOpen(!notes.panelOpen);
    },
  });
  registerCommand({
    id: "open-beside",
    title: "Open the text beside",
    words: "split pane second parallel",
    icon: Columns2,
    keys: { key: "\\", mod: true },
    when: desk,
    run: () => {
      useWorkspace.getState().openBeside("text");
    },
  });
  registerCommand({
    id: "search-pane",
    title: "Search in a pane",
    words: "find words panel",
    icon: TextSearch,
    when: desk,
    run: () => {
      useWorkspace.getState().show("search");
      useReader.getState().openSearch();
    },
  });
  registerCommand({
    id: "preset-study",
    title: "Study: the text, a second translation and notes",
    words: "arrange layout panes",
    icon: BookOpenText,
    when: desk,
    run: () => arrange("study"),
  });
  registerCommand({
    id: "preset-compare",
    title: "Compare two translations",
    words: "arrange layout panes side by side parallel",
    icon: Columns2,
    when: desk,
    run: () => arrange("compare"),
  });
  registerCommand({
    id: "preset-reading",
    title: "Just reading",
    words: "arrange layout panes alone focus",
    icon: BookOpen,
    when: desk,
    run: () => arrange("reading"),
  });

  // A pane's tab: open beside, link, close.
  registerMenu({
    id: "pane-tab",
    entries: (target) => {
      const element = target.closest<HTMLElement>("[data-tab]");
      const id = element?.dataset.tab;
      if (id === undefined || !desk()) return [];
      const { tabs } = useWorkspace.getState();
      const tab = tabs[id];
      if (tab === undefined) return [];
      const rows: MenuAction[] = [];
      if (isText(tab)) {
        rows.push({
          key: "beside",
          label: "Open beside",
          icon: Columns2,
          run: () => {
            useWorkspace.getState().openBeside("text", id);
          },
        });
        if (textPanes() > 1) {
          rows.push({
            key: "link",
            label: tab.linked ? "Unlink from the text being read" : "Link to the text being read",
            icon: tab.linked ? Link2Off : Link2,
            run: () => setLinked(id, !tab.linked),
          });
        }
      }
      if (!isText(tab) || textPanes() > 1) {
        rows.push({
          key: "close",
          label: "Close",
          icon: X,
          run: () => useWorkspace.getState().close(id),
        });
      }
      return rows;
    },
  });
  // Anywhere in a text pane: open it beside.
  registerMenu({
    id: "pane-text",
    entries: (target) => {
      if (!desk() || target.closest(".pane-tab") !== null) return [];
      const group = target.closest<HTMLElement>("[data-group]")?.dataset.group;
      if (group === undefined) return [];
      const { root, tabs } = useWorkspace.getState();
      const id = findGroup(root, group)?.active;
      if (id === undefined || !isText(tabs[id])) return [];
      return [
        {
          key: "beside",
          label: "Open beside",
          icon: Columns2,
          run: () => {
            useWorkspace.getState().openBeside("text", id);
          },
        },
      ];
    },
  });
}

/** The books of the translation being read, for the panes that name them. */
const useBooks = () =>
  useReader((state) => (state.library.status === "ready" ? state.library.books : NO_BOOKS));

function NotesPane() {
  return <NotesPanel books={useBooks()} docked />;
}

/** The search, as a pane: closing it closes the pane. */
function SearchPane() {
  const searchKey = useReader((state) => state.search.key);
  const list = useBooks();
  return (
    <div className="search-pane">
      <SearchPanel
        key={searchKey}
        books={list}
        onClose={() => {
          useReader.getState().closeSearch();
          useWorkspace.getState().hide("search");
        }}
      />
    </div>
  );
}

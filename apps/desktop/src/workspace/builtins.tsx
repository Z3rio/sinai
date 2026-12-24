import {
  AppWindow,
  BookCopy,
  BookOpen,
  BookOpenText,
  Columns2,
  Info,
  Languages,
  Link2,
  Link2Off,
  MapIcon,
  NotebookPen,
  PanelLeft,
  ScrollText,
  Search,
  Settings,
  Tags,
  TextSearch,
  Users,
  Waypoints,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { isCompact } from "../compact";
import { useListening } from "../components/Listening";
import { NotesPanel } from "../components/NotesPanel";
import { SearchPanel } from "../components/SearchPanel";
import {
  CommentaryStudyPane,
  MapStudyPane,
  PeopleStudyPane,
  ReferencesStudyPane,
  ThemesStudyPane,
  TranslationsStudyPane,
  useBooks,
  WordsStudyPane,
} from "../components/StudyTools";
import { useNotes } from "../notes";
import { PLACES, showPlace } from "../places";
import { useSettings } from "../settings";
import { useReader } from "../store";
import { openNotes, TOOLS, toggleStudyPane, useStudy } from "../study";
import { opensWindows, takeOut } from "../windows";
import { useZoom, zoomsWindow } from "../zoom";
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

/** The row that takes text pane `id` into a window of its own, on a computer. */
function windowRow(id: string): MenuAction[] {
  if (!opensWindows()) return [];
  return [
    {
      key: "window",
      label: textPanes() > 1 ? "Move to a new window" : "Open in a new window",
      icon: AppWindow,
      run: () => void takeOut(id),
    },
  ];
}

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
    title: TOOLS.notes.title,
    icon: TOOLS.notes.icon,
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

  registerPane({
    kind: "commentary",
    title: TOOLS.commentary.title,
    icon: TOOLS.commentary.icon,
    single: true,
    render: () => <CommentaryStudyPane />,
  });
  registerPane({
    kind: "translations",
    title: TOOLS.translations.title,
    icon: TOOLS.translations.icon,
    single: true,
    render: () => <TranslationsStudyPane />,
  });
  registerPane({
    kind: "references",
    title: TOOLS.references.title,
    icon: TOOLS.references.icon,
    single: true,
    render: () => <ReferencesStudyPane />,
  });
  registerPane({
    kind: "themes",
    title: TOOLS.themes.title,
    icon: TOOLS.themes.icon,
    single: true,
    render: () => <ThemesStudyPane />,
  });
  registerPane({
    kind: "words",
    title: TOOLS.words.title,
    icon: TOOLS.words.icon,
    single: true,
    render: () => <WordsStudyPane />,
  });
  registerPane({
    kind: "people",
    title: TOOLS.people.title,
    icon: TOOLS.people.icon,
    single: true,
    render: () => <PeopleStudyPane />,
  });
  registerPane({
    kind: "map",
    title: TOOLS.map.title,
    icon: TOOLS.map.icon,
    single: true,
    render: () => <MapStudyPane />,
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
      if (!isCompact()) {
        toggleStudyPane("notes");
        return;
      }
      // On a phone the drawer closes if it shows the notes, and otherwise turns to them.
      const notes = useNotes.getState();
      if (notes.panelOpen && useStudy.getState().tool === "notes") notes.setPanelOpen(false);
      else openNotes();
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
    id: "commentary-pane",
    title: "Show the commentary",
    words: "commentary matthew henry jamieson fausset brown study explain",
    icon: ScrollText,
    when: desk,
    run: () => {
      useWorkspace.getState().show("commentary");
    },
  });
  registerCommand({
    id: "translations-pane",
    title: "Show the verse in every translation",
    words: "translations versions compare parallel kjv bsb study",
    icon: BookCopy,
    when: desk,
    run: () => {
      useWorkspace.getState().show("translations");
    },
  });
  registerCommand({
    id: "references-pane",
    title: "Show the cross-references",
    words: "cross references related passages parallel links treasury scripture knowledge study",
    icon: Waypoints,
    when: desk,
    run: () => {
      useWorkspace.getState().show("references");
    },
  });
  registerCommand({
    id: "themes-pane",
    title: "Show the themes",
    words:
      "themes topics topical index nave nave's subject concordance forgiveness prayer love faith study",
    icon: Tags,
    when: desk,
    run: () => {
      useWorkspace.getState().show("themes");
    },
  });
  registerCommand({
    id: "words-pane",
    title: "Show the Hebrew and Greek words",
    words:
      "hebrew greek aramaic original language strongs strong's lexicon dictionary word meaning study",
    icon: Languages,
    when: desk,
    run: () => {
      useWorkspace.getState().show("words");
    },
  });
  registerCommand({
    id: "people-pane",
    title: "People and places in this chapter",
    words: "names persons who where map study",
    icon: Users,
    when: desk,
    run: () => {
      useWorkspace.getState().show("people");
    },
  });
  registerCommand({
    id: "map-pane",
    title: "Show the map",
    words: "map places where geography lands atlas israel",
    icon: MapIcon,
    when: desk,
    run: () => {
      useWorkspace.getState().show("map");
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
  // Their keys are in zoom.ts: + is written in more than one way.
  registerCommand({
    id: "zoom-in",
    title: "Zoom in",
    words: "larger bigger text size",
    icon: ZoomIn,
    when: zoomsWindow,
    run: () => useZoom.getState().step(1),
  });
  registerCommand({
    id: "zoom-out",
    title: "Zoom out",
    words: "smaller text size",
    icon: ZoomOut,
    when: zoomsWindow,
    run: () => useZoom.getState().step(-1),
  });
  registerCommand({
    id: "zoom-reset",
    title: "Zoom back to 100%",
    words: "actual normal text size reset",
    icon: Search,
    when: () => zoomsWindow() && useZoom.getState().level !== 1,
    run: () => useZoom.getState().set(1),
  });
  registerCommand({
    id: "about",
    title: "About Sinai",
    words: "version licence license credits",
    icon: Info,
    when: ready,
    run: () => {
      useReader.getState().setPaletteOpen(false);
      useSettings.getState().show("about");
    },
  });
  registerCommand({
    id: "settings",
    title: "Settings",
    words: "preferences options appearance theme dark reading voice",
    icon: Settings,
    keys: { key: ",", mod: true },
    when: ready,
    run: () => {
      useReader.getState().setPaletteOpen(false);
      useSettings.getState().show();
    },
  });

  // A pane's tab: open beside, link, close.
  // The places across the top, by name; last, so a word they share finds the tools first.
  for (const place of PLACES) {
    registerCommand({
      id: `place-${place.id}`,
      title: place.name,
      words: place.words,
      icon: place.icon,
      when: ready,
      run: () => {
        // On a phone the books and the study tools lie over the page.
        if (isCompact()) {
          useNotes.getState().setPanelOpen(false);
          useReader.setState({ sidebarOpen: false });
        }
        showPlace(place.id);
      },
    });
  }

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
        rows.push(...windowRow(id));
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
        ...windowRow(id),
      ];
    },
  });
}

function NotesPane() {
  const books = useBooks();
  // The listening view has the notes with it, and a note is written in one place at a time.
  return useListening() ? null : <NotesPanel books={books} docked />;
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

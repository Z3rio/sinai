import {
  BookCopy,
  Languages,
  type LucideIcon,
  MapIcon,
  NotebookPen,
  ScrollText,
  Tags,
  Users,
  Waypoints,
} from "lucide-react";
import { create } from "zustand";
import { isCompact } from "./compact";
import { useNotes } from "./notes";
import { recall, remember } from "./remember";
import { useReader } from "./store";
import type { Place } from "./types";
import { firstVerseInView } from "./workspace/scrolling";
import { useWorkspace, type WorkspaceData } from "./workspace/store";
import { groupOf, tabsOf } from "./workspace/tree";

/*
 * The study tools beside the text: the notes, the commentary, the verse in every translation,
 * the cross-references, the themes, the Hebrew and Greek words, the people and places of the chapter, and the map. On a computer each is a pane of the workspace with a button of its own
 * in the window's bar. On a phone they share the drawer from the right edge, one at a time, and
 * the drawer opens at the one used last.
 */

export type StudyTool =
  "notes" | "commentary" | "translations" | "references" | "themes" | "words" | "people" | "map";

/** In the order the window bar's menu and the drawer show them. */
export const STUDY_TOOLS: readonly StudyTool[] = [
  "notes",
  "commentary",
  "translations",
  "references",
  "themes",
  "words",
  "people",
  "map",
];

export interface ToolInfo {
  /** Its name, as its pane's tab says it. */
  title: string;
  /** Its name where room is short: the drawer's tabs. */
  short: string;
  /** Its name in a sentence: "Show the map". */
  the: string;
  /** What it is for, in a few words: the line under its name in the menu. */
  about: string;
  icon: LucideIcon;
}

export const TOOLS: Record<StudyTool, ToolInfo> = {
  notes: {
    title: "Notes",
    short: "Notes",
    the: "notes",
    about: "What you have written",
    icon: NotebookPen,
  },
  commentary: {
    title: "Commentary",
    short: "Commentary",
    the: "the commentary",
    about: "The text explained, verse by verse",
    icon: ScrollText,
  },
  translations: {
    title: "Translations",
    short: "Translations",
    the: "the translations",
    about: "A verse in every translation",
    icon: BookCopy,
  },
  references: {
    title: "Cross-references",
    short: "Related",
    the: "the cross-references",
    about: "Other places on the same thing",
    icon: Waypoints,
  },
  themes: {
    title: "Themes",
    short: "Themes",
    the: "the themes",
    about: "What the Bible says on a subject",
    icon: Tags,
  },
  words: {
    title: "Hebrew and Greek",
    short: "Words",
    the: "the Hebrew and Greek words",
    about: "The words behind the English",
    icon: Languages,
  },
  people: {
    title: "People and places",
    short: "People",
    the: "people and places",
    about: "Who and where in this chapter",
    icon: Users,
  },
  map: {
    title: "Map",
    short: "Map",
    the: "the map",
    about: "The lands of the Bible",
    icon: MapIcon,
  },
};

const readTool = (value: unknown): StudyTool =>
  STUDY_TOOLS.find((tool) => tool === value) ?? "notes";

interface StudyState {
  /** The verse picked in the text being read, for the tools to turn to. */
  picked: Place | null;
  /** The first verse on screen when a tool was last opened, for one that is on a single verse. */
  seen: Place | null;
  /** The tool the phone's drawer shows, and opens at next time. */
  tool: StudyTool;
  setTool: (tool: StudyTool) => void;
  /** A theme asked for from elsewhere, such as search, until the themes take it up. */
  asked: string | null;
}

export const studyInitialState = {
  seen: null,
  tool: "notes",
  asked: null,
} satisfies Partial<StudyState>;

export const useStudy = create<StudyState>()((set) => ({
  picked: null,
  seen: null,
  tool: readTool(recall("study-tool")),
  asked: null,
  setTool(tool) {
    set({ tool });
    remember("study-tool", tool);
  },
}));

/** Notes where in the text the reader is, as a tool opens. */
export function noteSeen(): void {
  const verse = firstVerseInView(document.querySelector("main .scroller, [data-lead] .scroller"));
  const { book, chapter } = useReader.getState().reading.location;
  useStudy.setState({ seen: verse === null ? null : { book, chapter, verse } });
}

/** Opens the notes: on a phone the drawer, at the notes; on a computer the notes pane. */
export function openNotes(): void {
  useStudy.getState().setTool("notes");
  useNotes.getState().setPanelOpen(true);
}

/** Opens a study tool: on a phone the drawer, at that tool; on a computer its pane. */
export function openTool(tool: StudyTool): void {
  if (isCompact()) {
    useStudy.getState().setTool(tool);
    useNotes.getState().setPanelOpen(true);
  } else {
    useWorkspace.getState().show(tool);
  }
}

/** Opens the themes at one of them. */
export function openTheme(name: string): void {
  useStudy.setState({ asked: name });
  openTool("themes");
}

// ---------------------------------------------------------------------------------------------
// On a computer: the panes.

/** Whether a study tool is a pane of the workspace, and if so whether it is in front. */
export type PaneState = "closed" | "behind" | "shown";

export function paneState(
  { root, tabs }: Pick<WorkspaceData, "root" | "tabs">,
  kind: string,
): PaneState {
  const id = tabsOf(root).find((tab) => tabs[tab]?.kind === kind);
  if (id === undefined) return "closed";
  return groupOf(root, id)?.active === id ? "shown" : "behind";
}

/** How a study tool's pane stands, kept up to date. */
export function useStudyPane(kind: StudyTool): PaneState {
  return useWorkspace((state) => paneState(state, kind));
}

/**
 * A press on a study tool in the window bar's menu. A pane in sight closes; one behind
 * another tab of its pane comes to the front (closing what cannot be seen would be a surprise);
 * one that is not there opens. The notes open and close through their own state, which the
 * workspace follows (`workspace/wiring.ts`).
 */
export function toggleStudyPane(kind: StudyTool): void {
  const workspace = useWorkspace.getState();
  const state = paneState(workspace, kind);
  if (kind === "notes") {
    const notes = useNotes.getState();
    if (state === "shown") notes.setPanelOpen(false);
    else if (state === "behind" || notes.panelOpen) workspace.show("notes");
    else notes.setPanelOpen(true);
    return;
  }
  if (state === "shown") {
    workspace.hide(kind);
    return;
  }
  noteSeen();
  workspace.show(kind);
}

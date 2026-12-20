import { create } from "zustand";
import type { TextLayout, Width } from "../appearance";
import { recall, remember } from "../remember";
import type { Location } from "../types";
import {
  activate,
  addTab,
  even,
  findGroup,
  group,
  groupOf,
  groups,
  moveTab,
  type Node,
  normalize,
  readTree,
  removeTab,
  resize,
  type Side,
  split,
  splitBeside,
  type Target,
  tabsOf,
} from "./tree";
import { readWidth, type TextWidth, widthOf } from "./width";

/*
 * The workspace on a computer: which panes there are, where, with what in them, and which text
 * the reader was last in (the lead, which linked panes follow). Remembered on this device, as
 * the appearance is. On a phone it is not shown: there the lead is the one page.
 */

/** The first text pane's tab. A new install has it, and nothing can take its id. */
export const MAIN = "text";

/** A Bible text: the home screen, a book's page or a chapter, in its own translation. */
export interface TextTab {
  id: string;
  kind: "text";
  /** The translation's module id; null for the one the app opened with. */
  translation: string | null;
  layout: TextLayout;
  width: TextWidth;
  /** Follows the text being read, and scrolls with the other linked panes. */
  linked: boolean;
  /** Where it was last, to open there again. */
  place: Location | null;
}

/** Any other kind of pane: notes, search, and the study tools to come. */
export interface PlainTab {
  id: string;
  kind: string;
}

export type Tab = TextTab | PlainTab;

export const isText = (tab: Tab | undefined): tab is TextTab => tab?.kind === "text";

export interface WorkspaceData {
  root: Node;
  tabs: Record<string, Tab>;
  /** The text pane last read in. */
  lead: string;
  /** The pane last used, where new things open. */
  focused: string;
}

/** One-click arrangements. */
export type Preset = "study" | "compare" | "reading";

interface WorkspaceState extends WorkspaceData {
  /** Shows a tab and makes its pane the one in use; a text tab also becomes the lead. */
  focusTab: (tab: string) => void;
  /** Moves a tab into a pane, or out into a new pane beside one. */
  move: (tab: string, target: Target) => void;
  /** Closes a tab. The last text pane stays. */
  close: (tab: string) => void;
  /**
   * Opens a new tab of `kind` beside the pane of `from` (the lead by default). A text tab
   * takes the settings and place of the text it was opened from. Returns its id.
   */
  openBeside: (kind: string, from?: string, side?: Side) => string;
  /** Opens a tab of `kind` if there is none, else shows the one there is. Returns its id. */
  show: (kind: string) => string;
  /** Takes away every tab of `kind`. */
  hide: (kind: string) => void;
  resize: (split: string, index: number, delta: number) => void;
  even: (split: string, index: number) => void;
  setText: (tab: string, change: Partial<Omit<TextTab, "id" | "kind">>) => void;
  /** Lays the panes out as a preset. `second` is the translation for a second text pane. */
  preset: (preset: Preset, second: string | null) => void;
}

let made = 0;
/** A new id, unlike any saved before. */
export function newId(prefix: string): string {
  made += 1;
  return `${prefix}-${Date.now().toString(36)}${made.toString(36)}`;
}

const LAYOUTS: readonly TextLayout[] = ["verses", "paragraphs"];
const WIDTHS: readonly Width[] = ["narrow", "medium", "wide", "full"];

/** A text tab with the reader's settings: those of `like`, or the app's defaults. */
export function textTab(id: string, like?: Partial<TextTab>): TextTab {
  return {
    id,
    kind: "text",
    translation: like?.translation ?? null,
    layout: like?.layout ?? "verses",
    width: like?.width ?? 52,
    linked: like?.linked ?? true,
    place: like?.place ?? null,
  };
}

/** How much of the window the notes take when they open beside the text. */
export function notesShare(): number {
  const wide = typeof window === "undefined" ? 1200 : window.innerWidth - 264;
  return Math.min(0.42, Math.max(0.22, 340 / Math.max(wide, 1)));
}

/**
 * What a first launch with the workspace starts from: the text, with the reader's own layout,
 * width and translation from before. The notes join it beside when they are open (see
 * `wiring.ts`), as they always have.
 */
export function freshWorkspace(): WorkspaceData {
  const appearance = recall<{ layout?: unknown; width?: unknown }>("appearance") ?? {};
  const layout = LAYOUTS.find((option) => option === appearance.layout) ?? "verses";
  const width = WIDTHS.find((option) => option === appearance.width) ?? "medium";
  const translation = recall<unknown>("translation");
  const main = textTab(MAIN, {
    layout,
    width: widthOf(width),
    translation: typeof translation === "string" ? translation : null,
  });
  return {
    root: group("pane-main", [MAIN]),
    tabs: { [MAIN]: main },
    lead: MAIN,
    focused: "pane-main",
  };
}

/** A tab read back from storage, or null if it is not one. */
function readTab(id: string, value: unknown): Tab | null {
  if (typeof value !== "object" || value === null) return null;
  const tab = value as Record<string, unknown>;
  if (typeof tab.kind !== "string") return null;
  if (tab.kind !== "text") return { id, kind: tab.kind };
  const place = tab.place as Partial<Location> | null | undefined;
  return textTab(id, {
    translation: typeof tab.translation === "string" ? tab.translation : null,
    layout: LAYOUTS.find((option) => option === tab.layout) ?? "verses",
    width: readWidth(tab.width) ?? 52,
    linked: tab.linked !== false,
    place:
      place !== null &&
      place !== undefined &&
      typeof place.book === "string" &&
      typeof place.chapter === "number"
        ? { book: place.book, chapter: place.chapter }
        : null,
  });
}

/** A workspace read back from storage, or null if it is not a whole one. */
export function readWorkspace(value: unknown): WorkspaceData | null {
  if (typeof value !== "object" || value === null) return null;
  const saved = value as Record<string, unknown>;
  const tree = readTree(saved.root);
  if (tree === null || typeof saved.tabs !== "object" || saved.tabs === null) return null;
  const stored = saved.tabs as Record<string, unknown>;
  const tabs: Record<string, Tab> = {};
  for (const id of tabsOf(tree)) {
    const tab = readTab(id, stored[id]);
    if (tab !== null) tabs[id] = tab;
  }
  // Tabs that did not come back leave the tree; a tree with no text left is no use.
  let root: Node | null = tree;
  for (const id of tabsOf(tree)) {
    if (tabs[id] === undefined && root !== null) root = removeTab(root, id);
  }
  root = root === null ? null : normalize(root);
  if (root === null) return null;
  const texts = tabsOf(root).filter((id) => isText(tabs[id]));
  const first = texts[0];
  if (first === undefined) return null;
  const lead = typeof saved.lead === "string" && texts.includes(saved.lead) ? saved.lead : first;
  const focused =
    typeof saved.focused === "string" && findGroup(root, saved.focused) !== null
      ? saved.focused
      : (groupOf(root, lead)?.id ?? "");
  return { root, tabs, lead, focused };
}

function saved(): WorkspaceData {
  return readWorkspace(recall("workspace")) ?? freshWorkspace();
}

/** What a fresh store holds, for tests. */
export function workspaceInitialState(): WorkspaceData {
  return freshWorkspace();
}

function keep({ root, tabs, lead, focused }: WorkspaceData): void {
  remember("workspace", { version: 1, root, tabs, lead, focused });
}

export const useWorkspace = create<WorkspaceState>()((set, get) => {
  /** Changes the workspace and remembers it. */
  const commit = (change: Partial<WorkspaceData>) => {
    set(change);
    keep(get());
  };

  /** The lead after `root` changed: the same if it is still there, else the first text. */
  const leadIn = (root: Node, tabs: Record<string, Tab>, lead: string) => {
    const texts = tabsOf(root).filter((id) => isText(tabs[id]));
    return texts.includes(lead) ? lead : (texts[0] ?? lead);
  };

  return {
    ...saved(),

    focusTab(tab) {
      const { root, tabs, lead, focused } = get();
      const pane = groupOf(root, tab);
      if (pane === null) return;
      const nextLead = isText(tabs[tab]) ? tab : lead;
      if (pane.active === tab && pane.id === focused && nextLead === lead) return;
      commit({ root: activate(root, tab), focused: pane.id, lead: nextLead });
    },

    move(tab, target) {
      const { root, tabs, lead } = get();
      const next = moveTab(root, tab, target, { group: newId("pane"), split: newId("split") });
      if (next === root) return;
      commit({
        root: next,
        focused: groupOf(next, tab)?.id ?? get().focused,
        lead: leadIn(next, tabs, lead),
      });
    },

    close(tab) {
      const { root, tabs, lead, focused } = get();
      if (groupOf(root, tab) === null) return;
      const texts = tabsOf(root).filter((id) => isText(tabs[id]));
      if (isText(tabs[tab]) && texts.length <= 1) return;
      const next = removeTab(root, tab);
      if (next === null) return;
      const rest = { ...tabs };
      delete rest[tab];
      const nextLead = leadIn(next, rest, lead);
      commit({
        root: next,
        tabs: rest,
        lead: nextLead,
        focused: findGroup(next, focused) !== null ? focused : (groupOf(next, nextLead)?.id ?? ""),
      });
    },

    openBeside(kind, from, side = "right") {
      const { root, tabs, lead } = get();
      const source = from ?? lead;
      const pane = groupOf(root, source) ?? groups(root)[0];
      const id = newId(kind);
      if (pane === undefined) return id;
      const like = tabs[source];
      const tab: Tab =
        kind === "text" ? textTab(id, isText(like) ? { ...like, linked: true } : {}) : { id, kind };
      const fresh = group(newId("pane"), [id]);
      // A text takes half; the notes and the other side panes take the notes' narrower share.
      const size = kind === "text" ? 0.5 : notesShare();
      const next = splitBeside(root, pane.id, side, fresh, newId("split"), size);
      commit({ root: next, tabs: { ...tabs, [id]: tab }, focused: fresh.id });
      return id;
    },

    show(kind) {
      const { root, tabs } = get();
      const there = tabsOf(root).find((id) => tabs[id]?.kind === kind);
      if (there !== undefined) {
        const pane = groupOf(root, there);
        if (pane !== null && pane.active !== there) commit({ root: activate(root, there) });
        return there;
      }
      if (kind !== "text") {
        // Search and the study tools join the pane beside the text as a tab (the notes, if they
        // are open), rather than taking room from the text.
        const ids = tabsOf(root);
        const beside =
          ids.find((id) => tabs[id]?.kind === "notes") ??
          ids.find((id) => tabs[id] !== undefined && !isText(tabs[id]));
        const pane = beside === undefined ? null : groupOf(root, beside);
        if (pane !== null) {
          const id = newId(kind);
          commit({
            root: addTab(root, pane.id, id),
            tabs: { ...tabs, [id]: { id, kind } },
            focused: pane.id,
          });
          return id;
        }
      }
      return get().openBeside(kind);
    },

    hide(kind) {
      for (const [id, tab] of Object.entries(get().tabs)) {
        if (tab.kind === kind) get().close(id);
      }
    },

    resize(splitId, index, delta) {
      commit({ root: resize(get().root, splitId, index, delta) });
    },

    even(splitId, index) {
      commit({ root: even(get().root, splitId, index) });
    },

    setText(tab, change) {
      const current = get().tabs[tab];
      if (!isText(current)) return;
      const next = { ...current, ...change };
      const same = (Object.keys(change) as (keyof typeof change)[]).every(
        (key) => JSON.stringify(current[key]) === JSON.stringify(next[key]),
      );
      if (same) return;
      commit({ tabs: { ...get().tabs, [tab]: next } });
    },

    preset(preset, second) {
      const { tabs, lead } = get();
      const main = tabs[lead];
      if (!isText(main)) return;
      // A second text pane that is already there is kept, with its place and settings.
      const others = tabsOf(get().root).filter((id) => id !== lead && isText(tabs[id]));
      const kept = others[0];
      const secondId = kept ?? newId("text");
      const secondTab: TextTab = isText(tabs[secondId])
        ? { ...(tabs[secondId] as TextTab), linked: true, translation: second ?? main.translation }
        : textTab(secondId, { ...main, translation: second ?? main.translation, linked: true });
      const notes = tabsOf(get().root).find((id) => tabs[id]?.kind === "notes") ?? newId("notes");
      const mainPane = group(newId("pane"), [lead]);
      let root: Node;
      let next: Record<string, Tab>;
      if (preset === "reading") {
        root = mainPane;
        next = { [lead]: main };
      } else if (preset === "compare") {
        root = split(
          newId("split"),
          "row",
          [mainPane, group(newId("pane"), [secondId])],
          [0.5, 0.5],
        );
        next = { [lead]: { ...main, linked: true }, [secondId]: secondTab };
      } else {
        const share = notesShare();
        root = split(
          newId("split"),
          "row",
          [mainPane, group(newId("pane"), [secondId]), group(newId("pane"), [notes])],
          [(1 - share) * 0.54, (1 - share) * 0.46, share],
        );
        next = {
          [lead]: { ...main, linked: true },
          [secondId]: secondTab,
          [notes]: { id: notes, kind: "notes" },
        };
      }
      commit({ root, tabs: next, focused: mainPane.id, lead });
    },
  };
});

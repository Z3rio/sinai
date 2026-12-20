import { beforeEach, describe, expect, it } from "vitest";
import {
  freshWorkspace,
  isText,
  MAIN,
  readWorkspace,
  type TextTab,
  useWorkspace,
  workspaceInitialState,
} from "./store";
import { groupOf, tabsOf } from "./tree";

const state = () => useWorkspace.getState();
const saved = () => JSON.parse(localStorage.getItem("bible.workspace") ?? "null");
const kinds = () => tabsOf(state().root).map((id) => state().tabs[id]?.kind);

beforeEach(() => {
  localStorage.clear();
  useWorkspace.setState(workspaceInitialState());
});

describe("the workspace", () => {
  it("starts a new install on the text alone", () => {
    expect(kinds()).toEqual(["text"]);
    expect(state().lead).toBe(MAIN);
    expect(state().tabs[MAIN]).toMatchObject({ layout: "verses", width: 52, translation: null });
  });

  it("carries over the layout, width and translation the reader had before", () => {
    localStorage.setItem(
      "bible.appearance",
      JSON.stringify({ layout: "paragraphs", width: "wide" }),
    );
    localStorage.setItem("bible.translation", JSON.stringify("swe1917"));
    expect(freshWorkspace().tabs[MAIN]).toMatchObject({
      layout: "paragraphs",
      width: 68,
      translation: "swe1917",
    });
  });

  it("opens a text beside, with the settings of the one it came from, and remembers it", () => {
    state().setText(MAIN, { layout: "paragraphs", place: { book: "JHN", chapter: 3 } });
    const id = state().openBeside("text");
    const tab = state().tabs[id] as TextTab;
    expect(tab).toMatchObject({
      layout: "paragraphs",
      linked: true,
      place: { book: "JHN", chapter: 3 },
    });
    expect(groupOf(state().root, id)?.id).toBe(state().focused);
    expect(readWorkspace(saved())).toEqual({
      root: state().root,
      tabs: state().tabs,
      lead: state().lead,
      focused: state().focused,
    });
  });

  it("makes the text last used the lead", () => {
    const id = state().openBeside("text");
    expect(state().lead).toBe(MAIN);
    state().focusTab(id);
    expect(state().lead).toBe(id);
    // Notes are used, but the text being read stays the lead.
    const notes = state().show("notes");
    state().focusTab(notes);
    expect(state().lead).toBe(id);
  });

  it("keeps the last text open, and hands the lead on when its pane closes", () => {
    state().close(MAIN);
    expect(kinds()).toEqual(["text"]);
    const id = state().openBeside("text");
    state().focusTab(id);
    state().close(id);
    expect(state().lead).toBe(MAIN);
    expect(kinds()).toEqual(["text"]);
  });

  it("shows one notes pane, and lets search join it as a tab", () => {
    const notes = state().show("notes");
    expect(state().show("notes")).toBe(notes);
    const search = state().show("search");
    expect(groupOf(state().root, search)?.id).toBe(groupOf(state().root, notes)?.id);
    state().hide("notes");
    expect(kinds()).toEqual(["text", "search"]);
  });

  it("gathers the study tools into one pane beside the text, leaving the text its room", () => {
    const commentary = state().show("commentary");
    const pane = groupOf(state().root, commentary)?.id;
    expect(pane).not.toBe(groupOf(state().root, MAIN)?.id);
    const people = state().show("people");
    const notes = state().show("notes");
    expect(groupOf(state().root, people)?.id).toBe(pane);
    expect(groupOf(state().root, notes)?.id).toBe(pane);
    expect(kinds()).toEqual(["text", "commentary", "people", "notes"]);
  });

  it("lays out the presets, keeping the text being read", () => {
    state().setText(MAIN, { place: { book: "ROM", chapter: 8 } });
    state().preset("study", "swe1917");
    expect(kinds()).toEqual(["text", "text", "notes"]);
    const second = tabsOf(state().root).find((id) => id !== MAIN) ?? "";
    expect(state().tabs[second]).toMatchObject({
      translation: "swe1917",
      linked: true,
      place: { book: "ROM", chapter: 8 },
    });
    state().preset("compare", "swe1917");
    expect(kinds()).toEqual(["text", "text"]);
    // The second text was kept, not made anew.
    expect(tabsOf(state().root)).toContain(second);
    state().preset("reading", null);
    expect(tabsOf(state().root)).toEqual([MAIN]);
    expect(state().lead).toBe(MAIN);
  });

  it("reads back a saved workspace, and drops what is not whole", () => {
    const id = state().openBeside("text");
    state().focusTab(id);
    expect(readWorkspace(saved())?.lead).toBe(id);
    expect(
      readWorkspace({
        root: { kind: "group", id: "p", tabs: ["n"] },
        tabs: { n: { kind: "notes" } },
      }),
    ).toBeNull();
    const broken = saved();
    broken.tabs[id].width = "huge";
    broken.tabs[id].place = { book: 3 };
    const read = readWorkspace(broken);
    expect(read?.tabs[id]).toMatchObject({ width: 52, place: null });
    expect(isText(read?.tabs[MAIN])).toBe(true);
  });
});

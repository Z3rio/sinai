import { describe, expect, it } from "vitest";
import {
  even,
  findSplit,
  group,
  groupOf,
  layout,
  moveTab,
  type Node,
  normalize,
  readTree,
  removeTab,
  resize,
  split,
  splitBeside,
  tabsOf,
} from "./tree";

const fresh = { group: "new-pane", split: "new-split" };

/** Two panes side by side: the text, and the notes with search as a second tab. */
const study = (): Node =>
  split("s", "row", [group("a", ["text"]), group("b", ["notes", "search"])], [0.6, 0.4]);

describe("the tree of panes", () => {
  it("opens a pane beside another and shares the room", () => {
    const root = splitBeside(group("a", ["text"]), "a", "right", group("b", ["two"]), "s", 0.3);
    expect(root).toMatchObject({ kind: "split", direction: "row", sizes: [0.7, 0.3] });
    expect(tabsOf(root)).toEqual(["text", "two"]);
  });

  it("adds a sibling to a split of the same direction rather than nesting one", () => {
    const root = splitBeside(study(), "a", "left", group("c", ["three"]), "t");
    expect(root.kind).toBe("split");
    if (root.kind !== "split") return;
    expect(root.children.map((child) => child.id)).toEqual(["c", "a", "b"]);
    expect(root.sizes.reduce((sum, size) => sum + size, 0)).toBeCloseTo(1);
    expect(root.sizes[0]).toBeCloseTo(0.3);
  });

  it("nests a split across when the side runs the other way", () => {
    const root = splitBeside(study(), "b", "bottom", group("c", ["three"]), "t");
    if (root.kind !== "split") throw new Error("expected a split");
    expect(root.children[1]).toMatchObject({ kind: "split", direction: "column" });
  });

  it("drops empty panes and collapses a split of one", () => {
    const root = removeTab(study(), "text");
    expect(root).toMatchObject({ kind: "group", id: "b", tabs: ["notes", "search"] });
  });

  it("flattens a split inside one of the same direction", () => {
    const nested = split(
      "s",
      "row",
      [
        group("a", ["one"]),
        split("t", "row", [group("b", ["two"]), group("c", ["three"])], [0.5, 0.5]),
      ],
      [0.5, 0.5],
    );
    const flat = normalize(nested);
    if (flat?.kind !== "split") throw new Error("expected a split");
    expect(flat.children.map((child) => child.id)).toEqual(["a", "b", "c"]);
    expect(flat.sizes).toEqual([0.5, 0.25, 0.25]);
  });

  it("moves a tab into another pane's tabs, where it was dropped", () => {
    const root = moveTab(study(), "text", { kind: "join", group: "b", index: 1 }, fresh);
    expect(root).toMatchObject({
      kind: "group",
      tabs: ["notes", "text", "search"],
      active: "text",
    });
  });

  it("moves a tab out to a new pane beside one", () => {
    const root = moveTab(study(), "search", { kind: "split", group: "a", side: "bottom" }, fresh);
    expect(groupOf(root, "search")?.id).toBe("new-pane");
    expect(groupOf(root, "notes")?.tabs).toEqual(["notes"]);
    expect(findSplit(root, "new-split")?.direction).toBe("column");
  });

  it("does nothing when a pane's only tab is dropped beside its own pane", () => {
    const root = study();
    expect(moveTab(root, "text", { kind: "split", group: "a", side: "right" }, fresh)).toBe(root);
  });

  it("resizes a border but never squeezes a pane away", () => {
    const wider = resize(study(), "s", 0, 0.1);
    expect(findSplit(wider, "s")?.sizes).toEqual([0.7, expect.closeTo(0.3)]);
    const squeezed = resize(study(), "s", 0, 5);
    expect(findSplit(squeezed, "s")?.sizes[1]).toBeCloseTo(0.08);
    expect(findSplit(even(squeezed, "s", 0), "s")?.sizes).toEqual([0.5, 0.5]);
  });

  it("reads back what it wrote, and nothing else", () => {
    const root = study();
    expect(readTree(JSON.parse(JSON.stringify(root)))).toEqual(root);
    expect(
      readTree({ kind: "split", id: "s", direction: "diagonal", children: [], sizes: [] }),
    ).toBeNull();
    expect(readTree({ kind: "group", id: "a", tabs: [1] })).toBeNull();
    expect(readTree("text")).toBeNull();
  });

  it("lays the panes out flat, with the gap between them", () => {
    const { panes, borders } = layout(study(), 1008, 600, 8);
    expect(panes.get("a")).toEqual({ left: 0, top: 0, width: 600, height: 600 });
    expect(panes.get("b")).toEqual({ left: 608, top: 0, width: 400, height: 600 });
    expect(borders).toEqual([
      {
        split: "s",
        index: 0,
        direction: "row",
        rect: { left: 600, top: 0, width: 8, height: 600 },
        room: 1000,
      },
    ]);
  });
});

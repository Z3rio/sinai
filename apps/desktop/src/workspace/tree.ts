/*
 * The arrangement of the workspace: panes side by side and above one another, each holding
 * tabs. A pane is a `Group`; panes are put together by `Split`s, which lie in a row or a column
 * and give each of their children a share of the room. Everything here is plain data and pure
 * functions, so it can be saved, tested and later handed to a window of its own.
 */

/** A pane: tabs, one of them showing. */
export interface Group {
  kind: "group";
  id: string;
  tabs: string[];
  active: string;
}

/** Panes in a row (side by side) or a column (one above another). */
export interface Split {
  kind: "split";
  id: string;
  direction: "row" | "column";
  children: Node[];
  /** Each child's share of the room, adding up to 1. */
  sizes: number[];
}

export type Node = Group | Split;

/** Which edge of a pane a tab was dropped on. */
export type Side = "left" | "right" | "top" | "bottom";

/** Where a tab goes: into a pane's tabs at `index`, or into a new pane beside one. */
export type Target =
  | { kind: "join"; group: string; index?: number }
  | { kind: "split"; group: string; side: Side; size?: number };

/** The smallest share a pane may be given by dragging a border. */
export const MIN_SHARE = 0.08;

export function group(id: string, tabs: string[], active = tabs[0] ?? ""): Group {
  return { kind: "group", id, tabs, active };
}

export function split(
  id: string,
  direction: Split["direction"],
  children: Node[],
  sizes?: number[],
): Split {
  return {
    kind: "split",
    id,
    direction,
    children,
    sizes: sizes ?? children.map(() => 1 / children.length),
  };
}

/** Every pane, in reading order (left to right, top to bottom). */
export function groups(node: Node): Group[] {
  return node.kind === "group" ? [node] : node.children.flatMap(groups);
}

/** Every tab, in reading order. */
export function tabsOf(node: Node): string[] {
  return groups(node).flatMap((pane) => pane.tabs);
}

export function findGroup(node: Node, id: string): Group | null {
  return groups(node).find((pane) => pane.id === id) ?? null;
}

/** The pane that holds a tab. */
export function groupOf(node: Node, tab: string): Group | null {
  return groups(node).find((pane) => pane.tabs.includes(tab)) ?? null;
}

function mapGroups(node: Node, change: (pane: Group) => Group | null): Node | null {
  if (node.kind === "group") return change(node);
  const children: Node[] = [];
  const sizes: number[] = [];
  node.children.forEach((child, index) => {
    const changed = mapGroups(child, change);
    if (changed !== null) {
      children.push(changed);
      sizes.push(node.sizes[index] ?? 0);
    }
  });
  return children.length === 0 ? null : { ...node, children, sizes };
}

/**
 * Tidies a tree after a change: panes without tabs go, a split with one child gives way to it,
 * a split inside one of the same direction is opened into it, and shares add up to 1 again.
 */
export function normalize(node: Node): Node | null {
  if (node.kind === "group") {
    if (node.tabs.length === 0) return null;
    return node.tabs.includes(node.active) ? node : { ...node, active: node.tabs[0] ?? "" };
  }
  const children: Node[] = [];
  const sizes: number[] = [];
  node.children.forEach((child, index) => {
    const tidy = normalize(child);
    if (tidy === null) return;
    const share = node.sizes[index] ?? 0;
    if (tidy.kind === "split" && tidy.direction === node.direction) {
      // A row inside a row is one row.
      tidy.children.forEach((inner, at) => {
        children.push(inner);
        sizes.push(share * (tidy.sizes[at] ?? 0));
      });
    } else {
      children.push(tidy);
      sizes.push(share);
    }
  });
  if (children.length === 0) return null;
  if (children.length === 1) return children[0] ?? null;
  return { ...node, children, sizes: shares(sizes) };
}

/** Shares that add up to 1, each at least a little. */
function shares(sizes: readonly number[]): number[] {
  const safe = sizes.map((size) => (Number.isFinite(size) && size > 0 ? size : 0));
  const total = safe.reduce((sum, size) => sum + size, 0);
  if (total <= 0) return sizes.map(() => 1 / sizes.length);
  return safe.map((size) => size / total);
}

/** Takes a tab out of its pane. A pane left empty goes, and the tree is tidied. */
export function removeTab(root: Node, tab: string): Node | null {
  const changed = mapGroups(root, (pane) => {
    if (!pane.tabs.includes(tab)) return pane;
    const at = pane.tabs.indexOf(tab);
    const tabs = pane.tabs.filter((other) => other !== tab);
    const active = pane.active === tab ? (tabs[Math.min(at, tabs.length - 1)] ?? "") : pane.active;
    return { ...pane, tabs, active };
  });
  return changed === null ? null : normalize(changed);
}

/** Shows a tab in its pane. */
export function activate(root: Node, tab: string): Node {
  return (
    mapGroups(root, (pane) => (pane.tabs.includes(tab) ? { ...pane, active: tab } : pane)) ?? root
  );
}

/** Puts a tab into a pane at `index` (at the end without one), showing it. */
export function addTab(root: Node, groupId: string, tab: string, index?: number): Node {
  return (
    mapGroups(root, (pane) => {
      if (pane.id !== groupId) return pane;
      const tabs = pane.tabs.filter((other) => other !== tab);
      const at = Math.max(0, Math.min(index ?? tabs.length, tabs.length));
      tabs.splice(at, 0, tab);
      return { ...pane, tabs, active: tab };
    }) ?? root
  );
}

/**
 * Opens a new pane holding `tab` beside the pane `groupId`, on `side`, taking `size` of the
 * room the two then share (half by default).
 */
export function splitBeside(
  root: Node,
  groupId: string,
  side: Side,
  fresh: Group,
  splitId: string,
  size = 0.5,
): Node {
  const direction: Split["direction"] = side === "left" || side === "right" ? "row" : "column";
  const before = side === "left" || side === "top";
  const share = Math.min(0.9, Math.max(0.1, size));

  const place = (node: Node): Node => {
    if (node.kind === "group") {
      if (node.id !== groupId) return node;
      const children = before ? [fresh, node] : [node, fresh];
      const sizes = before ? [share, 1 - share] : [1 - share, share];
      return split(splitId, direction, children, sizes);
    }
    // Beside a pane that already lies in a split of this direction: a new sibling there.
    const at = node.children.findIndex((child) => child.kind === "group" && child.id === groupId);
    if (at !== -1 && node.direction === direction) {
      const children = [...node.children];
      const sizes = [...node.sizes];
      const room = sizes[at] ?? 0;
      children.splice(before ? at : at + 1, 0, fresh);
      sizes.splice(
        at,
        1,
        ...(before ? [room * share, room * (1 - share)] : [room * (1 - share), room * share]),
      );
      return { ...node, children, sizes };
    }
    return { ...node, children: node.children.map(place) };
  };
  return normalize(place(root)) ?? root;
}

/**
 * Moves a tab: into a pane's tabs, or out into a new pane beside one. `fresh` names the pane
 * and split a split makes. Moving the only tab of a pane beside that same pane changes nothing.
 */
export function moveTab(
  root: Node,
  tab: string,
  target: Target,
  fresh: { group: string; split: string },
): Node {
  const from = groupOf(root, tab);
  const onto = findGroup(root, target.group);
  if (from === null || onto === null) return root;
  if (target.kind === "join") {
    if (from.id === onto.id) {
      // Reordered within its own pane.
      const tabs = from.tabs.filter((other) => other !== tab);
      const at = Math.max(0, Math.min(target.index ?? tabs.length, tabs.length));
      tabs.splice(at, 0, tab);
      return activate(
        mapGroups(root, (pane) => (pane.id === from.id ? { ...pane, tabs } : pane)) ?? root,
        tab,
      );
    }
    const without = removeTab(root, tab);
    return without === null ? root : addTab(without, onto.id, tab, target.index);
  }
  if (from.id === onto.id && from.tabs.length === 1) return root;
  const without = removeTab(root, tab);
  if (without === null || findGroup(without, onto.id) === null) return root;
  return splitBeside(
    without,
    onto.id,
    target.side,
    group(fresh.group, [tab]),
    fresh.split,
    target.size ?? 0.5,
  );
}

/**
 * Moves the border after child `index` of split `splitId` by `delta` of the split's room,
 * keeping every pane at least `MIN_SHARE`.
 */
export function resize(root: Node, splitId: string, index: number, delta: number): Node {
  const change = (node: Node): Node => {
    if (node.kind === "group") return node;
    if (node.id !== splitId) return { ...node, children: node.children.map(change) };
    const sizes = [...node.sizes];
    const a = sizes[index];
    const b = sizes[index + 1];
    if (a === undefined || b === undefined) return node;
    const pair = a + b;
    const low = Math.min(MIN_SHARE, pair / 2);
    const next = Math.max(low, Math.min(pair - low, a + delta));
    sizes[index] = next;
    sizes[index + 1] = pair - next;
    return { ...node, sizes };
  };
  return change(root);
}

/** Gives the two panes either side of a border the same room. */
export function even(root: Node, splitId: string, index: number): Node {
  const change = (node: Node): Node => {
    if (node.kind === "group") return node;
    if (node.id !== splitId) return { ...node, children: node.children.map(change) };
    const sizes = [...node.sizes];
    const a = sizes[index];
    const b = sizes[index + 1];
    if (a === undefined || b === undefined) return node;
    sizes[index] = (a + b) / 2;
    sizes[index + 1] = (a + b) / 2;
    return { ...node, sizes };
  };
  return change(root);
}

/** A tree read back from storage, or null if it is not one. */
export function readTree(value: unknown): Node | null {
  if (typeof value !== "object" || value === null) return null;
  const node = value as Record<string, unknown>;
  if (typeof node.id !== "string") return null;
  if (node.kind === "group") {
    if (!Array.isArray(node.tabs) || !node.tabs.every((tab) => typeof tab === "string")) {
      return null;
    }
    const tabs = node.tabs as string[];
    return group(node.id, [...tabs], typeof node.active === "string" ? node.active : tabs[0]);
  }
  if (node.kind === "split") {
    if (node.direction !== "row" && node.direction !== "column") return null;
    if (!Array.isArray(node.children) || !Array.isArray(node.sizes)) return null;
    const children = node.children.map(readTree);
    if (children.some((child) => child === null)) return null;
    const sizes = (node.sizes as unknown[]).map((size) => (typeof size === "number" ? size : 0));
    if (sizes.length !== children.length) return null;
    return split(node.id, node.direction, children as Node[], sizes);
  }
  return null;
}

export function findSplit(node: Node, id: string): Split | null {
  if (node.kind === "group") return null;
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findSplit(child, id);
    if (found !== null) return found;
  }
  return null;
}

/** A rectangle in px, from the workspace's top left corner. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A border between two children of a split, where it is drawn and dragged. */
export interface Border {
  split: string;
  /** The child before the border. */
  index: number;
  direction: Split["direction"];
  rect: Rect;
  /** The room the split shares out, in px along its direction, to turn a drag into a share. */
  room: number;
}

/**
 * Where every pane and every border lies in a workspace `width` by `height` px, with `gap` px
 * between panes. The panes are laid out flat, by these rectangles, so that changing the
 * arrangement never draws a pane afresh: it keeps its place in the text.
 */
export function layout(
  root: Node,
  width: number,
  height: number,
  gap: number,
): { panes: Map<string, Rect>; borders: Border[] } {
  const panes = new Map<string, Rect>();
  const borders: Border[] = [];
  const place = (node: Node, rect: Rect) => {
    if (node.kind === "group") {
      panes.set(node.id, rect);
      return;
    }
    const row = node.direction === "row";
    const along = row ? rect.width : rect.height;
    const room = Math.max(0, along - gap * (node.children.length - 1));
    let at = row ? rect.left : rect.top;
    node.children.forEach((child, index) => {
      const size = room * (node.sizes[index] ?? 0);
      place(
        child,
        row
          ? { left: at, top: rect.top, width: size, height: rect.height }
          : { left: rect.left, top: at, width: rect.width, height: size },
      );
      at += size;
      if (index < node.children.length - 1) {
        borders.push({
          split: node.id,
          index,
          direction: node.direction,
          rect: row
            ? { left: at, top: rect.top, width: gap, height: rect.height }
            : { left: rect.left, top: at, width: rect.width, height: gap },
          room,
        });
        at += gap;
      }
    });
  };
  place(root, { left: 0, top: 0, width, height });
  return { panes, borders };
}

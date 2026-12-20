import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { APPLE } from "../components/Shortcut";
import type { Tab } from "./store";

/*
 * What each feature adds to the app, registered in one place: a kind of pane, a command (for
 * the palette and a key) and entries in the right-click menu. The app's own features are put
 * together this way, so that opening the door to plugins later is mostly a matter of letting
 * others call these too.
 */

/** A kind of pane: what its tab is called and what it shows. */
export interface PaneKind {
  kind: string;
  /** The tab's name, such as "Notes". A text pane names its place instead. */
  title: string;
  icon: LucideIcon;
  /** Draws the pane's content. */
  render: (tab: Tab) => ReactNode;
  /** Only one of this kind at a time, such as the notes. */
  single?: boolean;
}

/** A key that runs a command. `mod` is Ctrl, or Command on Apple systems. */
export interface Keys {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export interface Command {
  id: string;
  /** What the palette calls it, in sentence case. */
  title: string;
  /** Other words the palette finds it by. */
  words?: string;
  icon?: LucideIcon;
  keys?: Keys;
  /** Whether it can run now; it is left out of the palette and its key does nothing if not. */
  when?: () => boolean;
  run: () => void;
}

/** One row of the right-click menu. */
export interface MenuAction {
  key: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
  run: () => void;
}

/** Right-click entries for what lies under the pointer: rows for `target`, or none. */
export interface MenuEntries {
  id: string;
  entries: (target: Element) => MenuAction[];
}

const kinds = new Map<string, PaneKind>();
const commands = new Map<string, Command>();
const menus = new Map<string, MenuEntries>();

/** Adds a kind of pane, or replaces the one of the same kind. Returns how to take it away. */
export function registerPane(kind: PaneKind): () => void {
  kinds.set(kind.kind, kind);
  return () => {
    if (kinds.get(kind.kind) === kind) kinds.delete(kind.kind);
  };
}

export function registerCommand(command: Command): () => void {
  commands.set(command.id, command);
  return () => {
    if (commands.get(command.id) === command) commands.delete(command.id);
  };
}

export function registerMenu(entries: MenuEntries): () => void {
  menus.set(entries.id, entries);
  return () => {
    if (menus.get(entries.id) === entries) menus.delete(entries.id);
  };
}

export function paneKind(kind: string): PaneKind | undefined {
  return kinds.get(kind);
}

export function paneKinds(): PaneKind[] {
  return [...kinds.values()];
}

/** The commands that can run now. */
export function availableCommands(): Command[] {
  return [...commands.values()].filter((command) => command.when?.() ?? true);
}

export function command(id: string): Command | undefined {
  return commands.get(id);
}

/** Runs a command by its id, if it can run now. Returns whether it ran. */
export function runCommand(id: string): boolean {
  const found = commands.get(id);
  if (found === undefined || !(found.when?.() ?? true)) return false;
  found.run();
  return true;
}

/** Whether a key press is `keys`. */
export function matches(
  keys: Keys,
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">,
  apple = APPLE,
): boolean {
  const mod = apple ? event.metaKey : event.ctrlKey;
  return (
    event.key.toLowerCase() === keys.key.toLowerCase() &&
    mod === (keys.mod ?? false) &&
    event.shiftKey === (keys.shift ?? false) &&
    event.altKey === (keys.alt ?? false)
  );
}

/** The command a key press runs, if any can run now. */
export function commandFor(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">,
  apple = APPLE,
): Command | undefined {
  return availableCommands().find(
    (found) => found.keys !== undefined && matches(found.keys, event, apple),
  );
}

/**
 * The commands whose title or words have every word of `query` in them, best first: those
 * whose title starts with the query, then the rest in the order they were registered.
 */
export function findCommands(query: string, limit = 4): Command[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const found = availableCommands().filter((found) => {
    const text = `${found.title} ${found.words ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const start = query.trim().toLowerCase();
  found.sort(
    (a, b) =>
      Number(b.title.toLowerCase().startsWith(start)) -
      Number(a.title.toLowerCase().startsWith(start)),
  );
  return found.slice(0, limit);
}

/** The right-click rows every registered feature offers for `target`. */
export function menuEntries(target: Element): MenuAction[] {
  return [...menus.values()].flatMap((entries) => entries.entries(target));
}

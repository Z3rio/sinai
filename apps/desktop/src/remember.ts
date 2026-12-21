// Small things the app remembers between launches on this device: where you stopped reading
// and how you like the app to look. Kept in the web view's own storage; nothing leaves the
// device.

const PREFIX = "bible.";

/**
 * A window of its own, opened on one text (src-tauri/src/own_windows.rs): its label and what it
 * shows, as its address says. It starts from that, not from what the main window keeps, and
 * keeps nothing itself, so it never moves the main window's text or layout.
 */
export interface OwnWindow {
  label: string;
  translation: string;
  location: { book: string; chapter: number };
}

export function ownWindowOf(search: string): OwnWindow | null {
  const address = new URLSearchParams(search);
  const label = address.get("window");
  const translation = address.get("translation");
  const book = address.get("book");
  const chapter = Number(address.get("chapter"));
  if (label === null || translation === null || book === null) return null;
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  return { label, translation, location: { book, chapter } };
}

/** This window, if it is one of its own; null in the main window. */
export const ownWindow: OwnWindow | null =
  typeof location === "undefined" ? null : ownWindowOf(location.search);

/** What a window of its own starts from in place of what is stored; undefined reads the store. */
function startOf(own: OwnWindow, name: string): unknown {
  switch (name) {
    case "workspace":
      return null;
    case "translation":
      return own.translation;
    case "location":
      return own.location;
    case "notes-panel":
      return false;
    default:
      return undefined;
  }
}

export function recall<T>(name: string): T | null {
  if (ownWindow !== null) {
    const start = startOf(ownWindow, name);
    if (start !== undefined) return start as T | null;
  }
  try {
    const stored = localStorage.getItem(PREFIX + name);
    return stored === null ? null : (JSON.parse(stored) as T);
  } catch {
    // Storage can be unavailable or hold something unreadable; start afresh.
    return null;
  }
}

export function remember(name: string, value: unknown): void {
  if (ownWindow !== null) return;
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // Not being able to save a preference must never stop the reader.
  }
}

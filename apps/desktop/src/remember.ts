// Small things the app remembers between launches on this device: where you stopped reading
// and how you like the app to look. Kept in the web view's own storage; nothing leaves the
// device.

const PREFIX = "bible.";

export function recall<T>(name: string): T | null {
  try {
    const stored = localStorage.getItem(PREFIX + name);
    return stored === null ? null : (JSON.parse(stored) as T);
  } catch {
    // Storage can be unavailable or hold something unreadable; start afresh.
    return null;
  }
}

export function remember(name: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // Not being able to save a preference must never stop the reader.
  }
}

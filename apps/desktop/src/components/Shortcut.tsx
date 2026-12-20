export const APPLE =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** True when the platform's command key is held: Command on Apple systems, Control elsewhere. */
export function commandKey(event: KeyboardEvent): boolean {
  return APPLE ? event.metaKey : event.ctrlKey;
}

/** A keyboard shortcut written the way the platform writes it. */
export function Shortcut({ keys }: { keys: string }) {
  return (
    <span className="flex flex-none items-center gap-0.5" aria-hidden="true">
      <kbd className="kbd">{APPLE ? "⌘" : "Ctrl"}</kbd>
      <kbd className="kbd">{keys}</kbd>
    </span>
  );
}

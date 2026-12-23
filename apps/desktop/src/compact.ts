import { useSyncExternalStore } from "react";

/**
 * A phone, also on its side, or a window too narrow for the books beside the page. A tablet that
 * is short only while its keyboard is up is wider. The same query is in compact.css.
 */
export const COMPACT =
  "(max-width: 720px), (max-width: 959px) and (max-height: 500px) and (pointer: coarse)";

export function isCompact(): boolean {
  return typeof window !== "undefined" && (window.matchMedia?.(COMPACT).matches ?? false);
}

function subscribe(onChange: () => void) {
  const query = typeof window === "undefined" ? undefined : window.matchMedia?.(COMPACT);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/** Whether the window is compact, kept up to date as it is resized. */
export function useCompact(): boolean {
  return useSyncExternalStore(subscribe, isCompact, () => false);
}

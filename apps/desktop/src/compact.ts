import { useSyncExternalStore } from "react";

/** A phone, or a window too narrow for the books beside the page. The same query is in compact.css. */
export const COMPACT = "(max-width: 720px)";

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

import { createContext, useContext } from "react";
import { useReader, type View } from "../store";
import type { Book } from "../types";
import { isText, type TextTab, useWorkspace } from "./store";

/*
 * Which pane a part of the page belongs to. Inside a text pane of the workspace, the text,
 * home and book pages read their own view; alone (on a phone, or before the workspace), they
 * read the lead's, as the one page there is.
 */

export interface PaneInfo {
  /** The tab's id. */
  id: string;
  /** In the workspace, with a tab strip; else alone, with the page's own bar. */
  docked: boolean;
}

export const PaneContext = createContext<PaneInfo | null>(null);

/** The pane this part of the page is in: its own, or the lead's when it stands alone. */
export function usePane(): PaneInfo {
  const pane = useContext(PaneContext);
  const lead = useReader((state) => state.lead);
  return pane ?? { id: lead, docked: false };
}

const NO_BOOKS: Book[] = [];

/** One part of the view of the pane this is in. */
export function useView<K extends keyof View>(key: K): View[K] {
  const pane = useContext(PaneContext)?.id ?? null;
  return useReader((state) => {
    const id = pane ?? state.lead;
    if (id === state.lead) {
      if (key === "info") {
        return (state.library.status === "ready" ? state.library.info : null) as View[K];
      }
      if (key === "books") {
        return (state.library.status === "ready" ? state.library.books : NO_BOOKS) as View[K];
      }
      return state[key as "page" | "reading" | "focus"] as View[K];
    }
    const view = state.views[id];
    if (view !== undefined) return view[key];
    // Not started yet: the lead's, until it has its own.
    if (key === "info")
      return (state.library.status === "ready" ? state.library.info : null) as View[K];
    if (key === "books") return NO_BOOKS as View[K];
    return state[key as "page" | "reading" | "focus"] as View[K];
  });
}

/** Whether this pane is the one being read in. */
export function useIsLead(): boolean {
  const pane = useContext(PaneContext)?.id ?? null;
  return useReader((state) => pane === null || pane === state.lead);
}

/** The settings of the text pane this is in; alone, the lead's. */
export function useTextTab(): TextTab | null {
  const pane = useContext(PaneContext)?.id ?? null;
  return useWorkspace((state) => {
    const tab = state.tabs[pane ?? state.lead];
    return isText(tab) ? tab : null;
  });
}

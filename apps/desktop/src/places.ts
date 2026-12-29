import {
  BookMarked,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Compass,
  House,
  Lightbulb,
  type LucideIcon,
  Play,
} from "lucide-react";
import { type HomePlace, homePlace, type Page, useReader, viewOf } from "./store";

/** The places across the top of the window: home's, and the text. */
export type PlaceId = HomePlace | "read";

export interface PlaceInfo {
  id: PlaceId;
  name: string;
  /** Words the palette finds it by. */
  words: string;
  icon: LucideIcon;
}

/** In the order they stand in. */
export const PLACES: readonly PlaceInfo[] = [
  { id: "today", name: "Today", words: "home start day verse", icon: House },
  { id: "read", name: "Read", words: "text bible chapter continue", icon: BookOpen },
  {
    id: "learn",
    name: "Learn",
    words: "questions christianity believe faith meaning ideas",
    icon: Lightbulb,
  },
  { id: "watch", name: "Watch", words: "films film listen hear chapters", icon: Play },
  {
    id: "explore",
    name: "Explore",
    words: "study themes people places map recall hebrew greek words",
    icon: Compass,
  },
  { id: "plans", name: "Plans", words: "reading plan year days", icon: CalendarDays },
  {
    id: "stats",
    name: "Stats",
    words: "statistics your reading progress streak days chapters year",
    icon: ChartNoAxesColumn,
  },
  { id: "yours", name: "Yours", words: "favourites starred notes", icon: BookMarked },
];

/** The place a page belongs to. A book's own page is part of reading. */
export const placeOf = (page: Page): PlaceId => homePlace(page) ?? "read";

export const placeName = (id: PlaceId): string =>
  PLACES.find((place) => place.id === id)?.name ?? id;

/** Goes to a place in a pane, the lead by default. Read is the text where the reader last was. */
export function showPlace(id: PlaceId, pane?: string): void {
  const reader = useReader.getState();
  const at = pane ?? reader.lead;
  if (id !== "read") {
    reader.showHome(at, id);
    return;
  }
  const view = viewOf(reader, at);
  if (view !== undefined && view.page.kind !== "text") {
    void reader.goTo(view.reading.location, true, at);
  }
}

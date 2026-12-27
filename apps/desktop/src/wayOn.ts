import { neighbours } from "./navigation";
import { useNotes } from "./notes";
import { countedIn, type PlanStep, planName, stepFrom, usePlans } from "./plans";
import { useReader } from "./store";
import type { Book, Location } from "./types";

/** Where a chapter leads. */
export interface WayOn {
  /** The plan's next reading after a chapter of its current day, else the next chapter. */
  next: Location | null;
  /** That is somewhere other than the next chapter. */
  elsewhere: boolean;
  planName: string;
  /** Where the chapter stands in the plan followed, if it is one of its day's. */
  step: PlanStep | null;
  /** That day is the plan's last. */
  lastDay: boolean;
}

/** The way on from `here`: where the plan followed goes, or on through the book. */
export function useWayOn(books: readonly Book[], here: Location): WayOn {
  const { read, plan: followed, minutes } = useNotes((state) => state.progress);
  const active = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : null,
  );
  const plan = usePlans(followed === null ? null : active, minutes)?.find(
    (candidate) => candidate.id === followed?.plan,
  );
  const step =
    plan === undefined || followed === null
      ? null
      : stepFrom(plan, countedIn(followed, read), here);
  const following = neighbours(books, here).next;
  const planned = step?.next ?? null;
  const next = books.some((book) => book.code === planned?.book) ? planned : following;
  return {
    next,
    elsewhere: next?.book !== following?.book || next?.chapter !== following?.chapter,
    planName: planName(plan?.id ?? "", minutes),
    step,
    lastDay: step !== null && step.day + 1 === plan?.days.length,
  };
}

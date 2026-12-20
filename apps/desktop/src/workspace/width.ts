import type { Width } from "../appearance";

/*
 * How wide the text runs in a pane. The reader knows four widths (narrow to full); dragging the
 * handles on the text's margins snaps to them and can stop anywhere between. A width is kept in
 * rem, so it means the same at every size of type, or as "full" for no cap at all.
 */

export type TextWidth = number | "full";

/** The widths the reader knows, narrowest first, in rem. Full has no cap. */
export const STOPS: readonly { name: Exclude<Width, "full">; rem: number }[] = [
  { name: "narrow", rem: 44 },
  { name: "medium", rem: 52 },
  { name: "wide", rem: 68 },
];

/** The narrowest the handles go: the narrow width. */
export const MIN_REM = 44;
/** How close to a width (in rem) the handles must come to snap to it. */
export const SNAP_REM = 1.5;

/** A named width as rem, or "full". */
export function widthOf(width: Width): TextWidth {
  return width === "full" ? "full" : (STOPS.find((stop) => stop.name === width)?.rem ?? 52);
}

/** The name of a width, if it is one of the four; null if it lies between them. */
export function nameOf(width: TextWidth): Width | null {
  if (width === "full") return "full";
  return STOPS.find((stop) => Math.abs(stop.rem - width) < 0.01)?.name ?? null;
}

/** The CSS value for a width: what `--measure` is set to. */
export function measureOf(width: TextWidth): string {
  return width === "full" ? "none" : `${round(width)}rem`;
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * The width a drag of the text's margins asks for. `span` is how far apart the handles are
 * (the column's width, in px), `room` how wide it may grow in the pane before it is full, and
 * `rem` the size of a rem in px.
 *
 * Near one of the four widths it snaps to it; at the room's edge it is full; below narrow it
 * stays narrow; anywhere else it stops where it is.
 */
export function snapWidth(span: number, room: number, rem = 16): TextWidth {
  const wanted = span / rem;
  const roomRem = room / rem;
  if (wanted >= roomRem - SNAP_REM) return "full";
  for (const stop of STOPS) {
    if (Math.abs(wanted - stop.rem) <= SNAP_REM) return stop.rem;
  }
  return round(Math.max(MIN_REM, wanted));
}

/** The width one step narrower or wider, as the arrow keys on a handle go. */
export function stepWidth(width: TextWidth, step: -1 | 1, room: number, rem = 16): TextWidth {
  const now = width === "full" ? room / rem : width;
  if (step === 1) {
    const next = STOPS.find((stop) => stop.rem > now + 0.01);
    return next === undefined || next.rem * rem >= room ? "full" : next.rem;
  }
  if (width === "full") {
    const below = [...STOPS].reverse().find((stop) => stop.rem * rem < room);
    return below?.rem ?? MIN_REM;
  }
  const below = [...STOPS].reverse().find((stop) => stop.rem < now - 0.01);
  return below?.rem ?? MIN_REM;
}

/** A width read back from storage, or null if it is not one. */
export function readWidth(value: unknown): TextWidth | null {
  if (value === "full") return "full";
  if (typeof value === "number" && Number.isFinite(value) && value >= MIN_REM) return value;
  return null;
}

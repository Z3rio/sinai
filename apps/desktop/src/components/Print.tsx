import type { CSSProperties } from "react";

/**
 * The block prints, one to a book and one to a milestone (scripts/prints.py makes them): two
 * masks each, the ink for light paper and the paper left around it (`-dark`) for dark. They hold
 * no colour of their own. A book's is named by its code, a milestone's by its id.
 */
const FILES = import.meta.glob<string>("../art/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** A book's print as a mask, for light paper or dark; undefined for a book without one. */
export const printOf = (book: string, dark: boolean): string | undefined =>
  FILES[`../art/${book}${dark ? "-dark" : ""}.webp`];

/**
 * A book's block print, in the colour of its part of the Bible; nothing for a book without one.
 * A milestone's (`className="milestone-print"`) takes the colour of where it stands, and is
 * without it while the milestone is still `ahead`.
 */
export function Print({
  book,
  className = "",
  ahead = false,
}: {
  book: string;
  className?: string;
  ahead?: boolean;
}) {
  const ink = printOf(book, false);
  if (ink === undefined) return null;
  const masks = {
    "--print-ink": `url(${ink})`,
    "--print-paper": `url(${printOf(book, true)})`,
  } as CSSProperties;
  return (
    <span
      className={`print ${className}`}
      style={masks}
      data-ahead={ahead ? "" : undefined}
      aria-hidden="true"
    />
  );
}

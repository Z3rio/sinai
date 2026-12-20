import { useEffect, useRef } from "react";
import { bookName, neighbours } from "../navigation";
import { useReader } from "../store";
import type { Book, Location, ModuleInfo } from "../types";
import { ChapterText } from "./ChapterText";

export function Reader({ info, books }: { info: ModuleInfo; books: readonly Book[] }) {
  const reading = useReader((state) => state.reading);
  const goTo = useReader((state) => state.goTo);
  const scroller = useRef<HTMLDivElement>(null);
  const { location } = reading;
  const title = `${bookName(books, location.book)} ${location.chapter}`;
  const { previous, next } = neighbours(books, location);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new chapter starts at the top
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [location]);

  return (
    <main ref={scroller} className="min-w-0 flex-1 overflow-y-auto">
      <article className="mx-auto max-w-[700px] px-14 pt-11 pb-36">
        <div className="mb-1.5 text-[12.5px] text-faint">{info.name}</div>
        <h1 className="mb-6 font-bold text-[34px] text-ink leading-[1.15] tracking-[-0.022em]">
          {title}
        </h1>

        {reading.status === "loading" ? (
          <p className="quiet-loading text-faint">Loading…</p>
        ) : reading.status === "error" ? (
          <div role="alert" className="text-muted">
            <p className="font-medium text-ink">{title} could not be shown.</p>
            <p className="mt-1">{reading.message}</p>
          </div>
        ) : (
          <ChapterText verses={reading.chapter.verses} />
        )}

        <nav
          aria-label="Chapters"
          className="mt-9 flex justify-between border-line border-t pt-3.5"
        >
          <NavButton target={previous} books={books} direction="previous" onGo={goTo} />
          <NavButton target={next} books={books} direction="next" onGo={goTo} />
        </nav>
      </article>
    </main>
  );
}

function NavButton({
  target,
  books,
  direction,
  onGo,
}: {
  target: Location | null;
  books: readonly Book[];
  direction: "previous" | "next";
  onGo: (location: Location) => Promise<void>;
}) {
  if (target === null) return <span />;
  const label = `${bookName(books, target.book)} ${target.chapter}`;
  return (
    <button
      type="button"
      onClick={() => void onGo(target)}
      aria-label={`${direction === "previous" ? "Previous" : "Next"} chapter: ${label}`}
      className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-muted hover:bg-hover hover:text-ink"
    >
      {direction === "previous" ? <Arrow d="M9.5 4L5.5 8l4 4" /> : null}
      {label}
      {direction === "next" ? <Arrow d="M6.5 4l4 4-4 4" /> : null}
    </button>
  );
}

function Arrow({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

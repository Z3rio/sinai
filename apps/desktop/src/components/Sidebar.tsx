import { Check, ChevronRight, Cloud, CloudOff, House, Search } from "lucide-react";
import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import { useCompact } from "../compact";
import { useNotes } from "../notes";
import { SECTIONS, type Section, sectionOf } from "../sections";
import { useReader } from "../store";
import { useSync } from "../sync";
import type { Book } from "../types";
import { useAbout } from "./AboutDialog";
import { SearchPanel } from "./SearchPanel";
import { Shortcut } from "./Shortcut";
import { SinaiMark } from "./SinaiMark";

export function Sidebar({ books }: { books: readonly Book[] }) {
  const open = useReader((state) => state.sidebarOpen);
  const view = useReader((state) => state.sidebarView);
  const searchKey = useReader((state) => state.search.key);
  const setPaletteOpen = useReader((state) => state.setPaletteOpen);
  const loadProgress = useNotes((state) => state.loadProgress);
  const compact = useCompact();

  // The chapters read are marked in the list; marking one read afterwards updates them.
  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  if (view === "search") {
    return (
      <aside className="sidebar" inert={!open}>
        {/* Started again from outside, such as from the palette, the panel takes up the search. */}
        <SearchPanel key={searchKey} books={books} />
      </aside>
    );
  }

  return (
    <aside className="sidebar" inert={!open}>
      <div className="sidebar-head" data-tauri-drag-region>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex h-8 w-full items-center gap-2 rounded-lg border border-line bg-pane/60 pr-1.5 pl-2.5 text-left text-faint transition-colors hover:border-line-strong hover:text-muted"
        >
          <Search size={14} strokeWidth={2} aria-hidden="true" />
          <span className="flex-1">Go to or search…</span>
          <Shortcut keys="K" />
        </button>
      </div>
      <nav aria-label="Books" className="book-list min-h-0 flex-1 overflow-y-auto px-2 pb-6">
        <HomeRow />
        {SECTIONS.map((section) => (
          <SectionGroup
            key={section.id}
            section={section}
            books={books.filter((book) => sectionOf(book).id === section.id)}
          />
        ))}
      </nav>
      <div className="sidebar-foot">
        <button
          type="button"
          aria-label="About Sinai"
          title="About Sinai"
          onClick={() => useAbout.getState().setOpen(true)}
        >
          <SinaiMark width={24} className="-translate-y-0.5" />
          Sinai
        </button>
        {compact ? <SyncFoot /> : null}
      </div>
    </aside>
  );
}

/** On a phone, the way into sync; a computer has the cloud in the window bar. */
function SyncFoot() {
  const on = useSync((state) => state.status?.server != null);
  const problem = useSync((state) => state.problem);
  const Icon = on && problem === null ? Cloud : CloudOff;
  return (
    <button
      type="button"
      className="ml-auto"
      title={problem ?? undefined}
      onClick={() => useSync.getState().setDialogOpen(true)}
    >
      <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
      {on ? "Sync" : "Set up sync"}
    </button>
  );
}

function HomeRow() {
  const home = useReader((state) => state.page.kind === "home");
  const showHome = useReader((state) => state.showHome);
  return (
    <button
      type="button"
      aria-current={home ? "page" : undefined}
      onClick={() => showHome()}
      className={`mt-1 flex h-[30px] w-full items-center gap-2 rounded-md px-2 text-left transition-colors ${
        home ? "bg-active font-medium text-ink" : "text-muted hover:bg-hover hover:text-ink"
      }`}
    >
      <House size={14} strokeWidth={1.9} aria-hidden="true" className="flex-none" />
      Home
    </button>
  );
}

function SectionGroup({ section, books }: { section: Section; books: readonly Book[] }) {
  const open = useReader((state) => state.collapsedSections[section.id] !== true);
  const toggleSection = useReader((state) => state.toggleSection);
  if (books.length === 0) return null;

  // Each section wears its own colour, whatever the reader is currently in.
  const colour = { "--accent-h": section.hue, "--accent-c": section.chroma } as CSSProperties;

  return (
    <section className="tint" style={colour}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => toggleSection(section.id)}
        className="group mt-3 flex h-7 w-full items-center gap-2 rounded-md px-2 text-left font-medium text-[11.5px] text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
        <span className="flex-1 truncate">{section.label}</span>
        <ChevronRight
          size={13}
          strokeWidth={2}
          aria-hidden="true"
          className={`text-faint opacity-0 transition-[transform,opacity] duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 ${
            open ? "rotate-90" : ""
          }`}
        />
      </button>
      {open ? (
        <ul className="reveal">
          {books.map((book) => (
            <BookRow key={book.code} book={book} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function BookRow({ book }: { book: Book }) {
  const open = useReader((state) => state.openBook === book.code);
  const reading = useReader((state) => state.reading.location);
  const page = useReader((state) => state.page);
  const toggleBook = useReader((state) => state.toggleBook);
  const showBook = useReader((state) => state.showBook);
  const goTo = useReader((state) => state.goTo);
  const record = useNotes((state) => state.progress.read);
  const read = useMemo(
    () => new Set(record.filter((entry) => entry.book === book.code).map((entry) => entry.chapter)),
    [record, book.code],
  );
  const finished = book.chapters.every((chapter) => read.has(chapter));
  const onPage = page.kind === "book" && page.book === book.code;
  // The book being read is marked while its text or its own page is showing.
  const current = onPage || (page.kind === "text" && reading.book === book.code);
  const row = useRef<HTMLLIElement>(null);

  // Jumping to a far-off book should bring it into view in the list, with its neighbours
  // around it. A book that is already in view stays where it is.
  useEffect(() => {
    const item = row.current;
    const list = item?.closest("nav");
    if (!current || !item || !list) return;
    const box = item.getBoundingClientRect();
    const frame = list.getBoundingClientRect();
    if (box.top < frame.top + 16 || box.bottom > frame.bottom - 16) {
      item.scrollIntoView?.({ block: box.height > frame.height * 0.8 ? "start" : "center" });
    }
  }, [current]);

  return (
    <li ref={row}>
      <button
        type="button"
        aria-expanded={open}
        aria-current={onPage ? "page" : undefined}
        // The first press opens the book's page; pressing it again there folds its chapters.
        onClick={() => (onPage ? toggleBook(book.code) : showBook(book.code))}
        className={`flex h-[30px] w-full items-center gap-2 rounded-md pr-2 pl-[23px] text-left transition-colors ${
          current
            ? "bg-accent-soft font-medium text-ink"
            : "text-muted hover:bg-hover hover:text-ink"
        }`}
      >
        <span className="truncate">{book.name}</span>
        {finished ? (
          <span className="ml-auto flex items-center gap-1 text-[11.5px] text-accent tabular-nums">
            <Check size={12} strokeWidth={2.25} aria-label="read" />
            {book.chapters.length}
          </span>
        ) : (
          <span className="ml-auto text-[11.5px] text-faint tabular-nums">
            {read.size > 0 ? (
              <span className="text-accent">
                {read.size}
                <span className="text-faint">/</span>
              </span>
            ) : null}
            {book.chapters.length}
          </span>
        )}
      </button>
      {open ? (
        <div className="reveal grid grid-cols-7 gap-0.5 py-1.5 pr-1 pl-[17px]">
          {book.chapters.map((chapter) => {
            const selected =
              page.kind === "text" && reading.book === book.code && reading.chapter === chapter;
            return (
              <button
                key={chapter}
                type="button"
                aria-label={`${book.name} ${chapter}${read.has(chapter) ? ", read" : ""}`}
                aria-current={selected ? "page" : undefined}
                data-read={read.has(chapter) ? "" : undefined}
                onClick={() => void goTo({ book: book.code, chapter })}
                className={`h-7 rounded-md text-center text-[12px] tabular-nums transition-colors ${
                  selected
                    ? "bg-accent font-semibold text-accent-ink"
                    : read.has(chapter)
                      ? "bg-accent-soft font-semibold text-accent hover:bg-hover"
                      : "text-muted hover:bg-hover hover:text-ink"
                }`}
              >
                {chapter}
              </button>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}

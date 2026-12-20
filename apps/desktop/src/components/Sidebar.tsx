import { useReader } from "../store";
import type { Book, BookGroup } from "../types";

const GROUPS: { group: BookGroup; label: string }[] = [
  { group: "old_testament", label: "Old Testament" },
  { group: "new_testament", label: "New Testament" },
  { group: "deuterocanon", label: "Apocrypha" },
];

export function Sidebar({ books }: { books: readonly Book[] }) {
  const collapsed = useReader((state) => state.collapsedGroups);
  const toggleGroup = useReader((state) => state.toggleGroup);

  return (
    <nav
      aria-label="Books"
      className="flex w-[244px] flex-none flex-col overflow-y-auto border-line border-r bg-sidebar px-1.5 pt-2 pb-4"
    >
      {GROUPS.map(({ group, label }) => {
        const members = books.filter((book) => book.group === group);
        if (members.length === 0) return null;
        const open = !collapsed[group];
        return (
          <section key={group} className="mb-1">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => toggleGroup(group)}
              className="mt-3 mb-1 flex h-7 w-full items-center rounded-md px-2 text-left font-medium text-[11.5px] text-faint hover:bg-hover hover:text-muted"
            >
              {label}
              <Chevron open={open} />
            </button>
            {open ? (
              <ul>
                {members.map((book) => (
                  <BookRow key={book.code} book={book} />
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </nav>
  );
}

function BookRow({ book }: { book: Book }) {
  const open = useReader((state) => state.openBook === book.code);
  const reading = useReader((state) => state.reading.location);
  const toggleBook = useReader((state) => state.toggleBook);
  const goTo = useReader((state) => state.goTo);
  const current = reading.book === book.code;

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => toggleBook(book.code)}
        className={`flex h-[30px] w-full items-center gap-2 rounded-md px-2 text-left ${
          current ? "bg-active font-medium text-ink" : "text-muted hover:bg-hover"
        }`}
      >
        <span className="truncate">{book.name}</span>
        <span className="ml-auto text-[12px] text-faint tabular-nums">{book.chapters.length}</span>
      </button>
      {open ? (
        <div className="grid grid-cols-7 gap-0.5 py-1 pr-2 pl-6">
          {book.chapters.map((chapter) => {
            const selected = current && reading.chapter === chapter;
            return (
              <button
                key={chapter}
                type="button"
                aria-label={`${book.name} ${chapter}`}
                aria-current={selected ? "page" : undefined}
                onClick={() => void goTo({ book: book.code, chapter })}
                className={`h-6 rounded-[5px] text-center text-[12px] tabular-nums ${
                  selected ? "bg-ink font-medium text-canvas" : "text-muted hover:bg-hover"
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

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`ml-auto size-3.5 transition-transform ${open ? "rotate-90" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6.5 4l4 4-4 4" />
    </svg>
  );
}

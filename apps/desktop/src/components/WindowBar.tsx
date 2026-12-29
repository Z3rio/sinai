import { ChevronRight, CloudOff, Download, PanelLeft, Search } from "lucide-react";
import { chapterBook } from "../navigation";
import { sectionOf } from "../sections";
import { useSettings } from "../settings";
import { useReader } from "../store";
import { useSync } from "../sync";
import { useUpdates } from "../updates";
import { runCommand } from "../workspace/registry";
import { AppearanceMenu } from "./AppearanceMenu";
import { Places } from "./Places";
import { ReadAloudButton } from "./ReadAloud";
import { StudyMenu } from "./StudyTools";

/**
 * The window's own bar, above the panes: what belongs to the whole window. The book list, the
 * places (Today, Read, Learn, Watch, Explore, Plans, Stats, Yours) and, while reading, the place being
 * read (which opens Go to) at the left; at the right three things to do, each with its name: read aloud, study
 * (every tool, in a menu) and the view. Anything else is there only
 * while it is of use: search while the book list and its field are away, a newer version, sync
 * when it fails. Its empty parts drag the window; the window controls sit at its right end.
 */
export function WindowBar() {
  const sidebarOpen = useReader((state) => state.sidebarOpen);
  const toggleSidebar = useReader((state) => state.toggleSidebar);
  const setPaletteOpen = useReader((state) => state.setPaletteOpen);
  const books = useReader((state) =>
    state.library.status === "ready" ? state.library.books : null,
  );
  const page = useReader((state) => state.page);
  const location = useReader((state) => state.reading.location);
  const book = books?.find(
    (candidate) => candidate.code === (page.kind === "book" ? page.book : location.book),
  );
  const place =
    page.kind === "book"
      ? (book?.name ?? page.book)
      : `${chapterBook(books ?? [], location.book)} ${location.chapter}`;

  return (
    <header className="windowbar" data-tauri-drag-region>
      <button
        type="button"
        className="icon-button"
        aria-label={sidebarOpen ? "Hide the book list" : "Show the book list"}
        aria-pressed={sidebarOpen}
        onClick={toggleSidebar}
      >
        <PanelLeft size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <Places />

      {/* Home's places name themselves; the text says where in it the reader is. */}
      {page.kind === "home" ? null : <span aria-hidden="true" className="bar-rule" />}
      {page.kind === "home" ? null : (
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label={`Go to another place. Now reading ${place}`}
          title={place}
          className="bar-place flex h-7 min-w-0 items-center gap-2 rounded-md px-2 text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
          {book === undefined ? null : (
            <>
              <span className="topbar-section truncate">{sectionOf(book).label}</span>
              <ChevronRight
                size={12}
                strokeWidth={2}
                aria-hidden="true"
                className="topbar-section flex-none text-faint"
              />
            </>
          )}
          <span className="truncate font-medium text-ink">{place}</span>
        </button>
      )}

      <div className="ml-auto flex flex-none items-center gap-0.5">
        <UpdateButton />
        <SyncProblem />
        {sidebarOpen ? null : (
          <button
            type="button"
            className="bar-button"
            aria-label="Search"
            onClick={() => runCommand("search")}
          >
            <Search size={15} strokeWidth={1.75} aria-hidden="true" />
            <span className="bar-word">Search</span>
          </button>
        )}
        <ReadAloudButton named onStart={() => runCommand("read-aloud")} />
        <StudyMenu />
        <AppearanceMenu desk />
      </div>
    </header>
  );
}

/**
 * A newer version, found on start: one press installs it and starts it again. Where the bar is
 * tight its words give way to the arrow (today.css), so it keeps its name for a screen reader.
 */
function UpdateButton() {
  const available = useUpdates((state) => state.available);
  const installing = useUpdates((state) => state.installing);
  const message = useUpdates((state) => state.message);
  if (available === null) return null;
  const name = installing ? "Updating…" : `Update to ${available.version}`;
  return (
    <button
      type="button"
      className="update-button"
      aria-label={name}
      title={message ?? `Install Sinai ${available.version} and start it again`}
      disabled={installing}
      onClick={() => void useUpdates.getState().install()}
    >
      <Download size={14} strokeWidth={1.75} aria-hidden="true" className="update-icon" />
      <span className="update-word">{name}</span>
    </button>
  );
}

/** Sync that fails says so, and opens its settings; while it works there is nothing to say. */
function SyncProblem() {
  const on = useSync((state) => state.status?.server != null);
  const problem = useSync((state) => state.problem);
  if (!on || problem === null) return null;
  return (
    <button
      type="button"
      className="bar-button sync-problem"
      aria-label="Not synced"
      title={problem}
      onClick={() => useSettings.getState().show("sync")}
    >
      <CloudOff size={15} strokeWidth={1.75} aria-hidden="true" />
      <span className="bar-word">Not synced</span>
    </button>
  );
}

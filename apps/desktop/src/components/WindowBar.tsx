import {
  BookOpen,
  BookOpenText,
  ChevronRight,
  Cloud,
  CloudOff,
  Columns2,
  type LucideIcon,
  PanelLeft,
  PanelsTopLeft,
  Search,
  TextSearch,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { chapterBook } from "../navigation";
import { sectionOf } from "../sections";
import { useSettings } from "../settings";
import { useReader } from "../store";
import { useSync } from "../sync";
import { useUpdates } from "../updates";
import { runCommand } from "../workspace/registry";
import { AppearanceMenu } from "./AppearanceMenu";
import { ReadAloudButton } from "./ReadAloud";
import { StudyPaneButton, StudyToolsMenu } from "./StudyTools";

/**
 * The window's own bar, above the panes: what belongs to the whole window. The book list, the
 * place being read (which opens Go to), search and read aloud; the study tools (notes,
 * commentary, people and places, map), each a pane; the panes' arrangement, sync and the look.
 * Its empty parts drag the window; the window controls sit at its right end. Where the bar is
 * narrow, the commentary, people and places and map fold into one menu (`workspace.css`).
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
    page.kind === "home"
      ? "Home"
      : page.kind === "book"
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

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-label={`Go to another place. Now reading ${place}`}
        className="ml-1 flex h-7 min-w-0 items-center gap-2 rounded-md px-2 text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <span aria-hidden="true" className="size-[7px] flex-none rounded-full bg-accent" />
        {book === undefined || page.kind === "home" ? null : (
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

      <div className="ml-auto flex flex-none items-center gap-0.5">
        <button
          type="button"
          className="icon-button"
          aria-label="Search"
          title="Search the Bible"
          onClick={() => runCommand("search")}
        >
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <ReadAloudButton onStart={() => runCommand("read-aloud")} />
        <span className="bar-rule" aria-hidden="true" />
        {/* biome-ignore lint/a11y/useSemanticElements: a group of buttons, not a form's fieldset */}
        <div role="group" aria-label="Study tools" className="study-tools">
          <StudyPaneButton kind="notes" />
          <div className="study-wide">
            <StudyPaneButton kind="commentary" />
            <StudyPaneButton kind="references" />
            <StudyPaneButton kind="themes" />
            <StudyPaneButton kind="words" />
            <StudyPaneButton kind="people" />
            <StudyPaneButton kind="map" />
          </div>
          <StudyToolsMenu />
        </div>
        <span className="bar-rule" aria-hidden="true" />
        <ArrangeMenu />
        <UpdateButton />
        <SyncButton />
        <AppearanceMenu />
      </div>
    </header>
  );
}

interface Arrangement {
  command: string;
  label: string;
  detail: string;
  icon: LucideIcon;
}

const ARRANGEMENTS: Arrangement[] = [
  {
    command: "preset-study",
    label: "Study",
    detail: "The text, a second translation and notes",
    icon: BookOpenText,
  },
  {
    command: "preset-compare",
    label: "Compare",
    detail: "Two translations side by side",
    icon: Columns2,
  },
  { command: "preset-reading", label: "Just reading", detail: "The text alone", icon: BookOpen },
];

/** The panes' arrangements, one click each, and ways to add a pane. */
function ArrangeMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (command: string) => {
    setOpen(false);
    runCommand(command);
  };

  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        className="icon-button"
        aria-label="Arrange panes"
        title="Arrange panes"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <PanelsTopLeft size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 z-10 flex w-[264px] origin-top-right flex-col gap-0.5 rounded-xl border border-line-strong bg-raised p-1.5 shadow-[var(--shadow-pop)]">
          <p className="px-2 pt-1 pb-1.5 font-medium text-[11.5px] text-faint">Arrange</p>
          {ARRANGEMENTS.map((arrangement) => (
            <button
              key={arrangement.command}
              type="button"
              className="translation-row"
              onClick={() => choose(arrangement.command)}
            >
              <arrangement.icon
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="flex-none text-muted"
              />
              <span className="flex min-w-0 flex-col items-start">
                <span className="truncate text-[13px] text-ink">{arrangement.label}</span>
                <span className="truncate text-[11.5px] text-faint">{arrangement.detail}</span>
              </span>
            </button>
          ))}
          <div className="my-1 h-px bg-line" />
          <button type="button" className="arrange-row" onClick={() => choose("open-beside")}>
            <Columns2 size={15} strokeWidth={1.75} aria-hidden="true" />
            Open the text beside
          </button>
          <button type="button" className="arrange-row" onClick={() => choose("search-pane")}>
            <TextSearch size={15} strokeWidth={1.75} aria-hidden="true" />
            Search in a pane
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** A newer version, found on start: one press installs it and starts it again. */
function UpdateButton() {
  const available = useUpdates((state) => state.available);
  const installing = useUpdates((state) => state.installing);
  const message = useUpdates((state) => state.message);
  if (available === null) return null;
  return (
    <button
      type="button"
      className="update-button"
      title={message ?? `Install Sinai ${available.version} and start it again`}
      disabled={installing}
      onClick={() => void useUpdates.getState().install()}
    >
      {installing ? "Updating…" : `Update to ${available.version}`}
    </button>
  );
}

/** How sync stands, as a cloud; it opens the sync settings. */
function SyncButton() {
  const status = useSync((state) => state.status);
  const problem = useSync((state) => state.problem);
  const running = useSync((state) => state.running);
  const on = status?.server != null;
  const Icon = on && problem === null ? Cloud : CloudOff;
  const label = !on
    ? "Set up sync"
    : running
      ? "Syncing…"
      : problem !== null
        ? `Not synced: ${problem}`
        : "Sync";
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      data-problem={on && problem !== null ? "" : undefined}
      onClick={() => useSettings.getState().show("sync")}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

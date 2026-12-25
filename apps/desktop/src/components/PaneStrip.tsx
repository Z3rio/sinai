import { ChevronLeft, ChevronRight, Columns2, Link2, Link2Off, Type, X } from "lucide-react";
import {
  type CSSProperties,
  createContext,
  type PointerEvent,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useGlide } from "../motion";
import { bookName, chapterBook, neighbours } from "../navigation";
import { PLACES, placeName, placeOf } from "../places";
import { sectionOf } from "../sections";
import { homePlace, useReader, viewOf } from "../store";
import type { ModuleInfo } from "../types";
import { paneKind } from "../workspace/registry";
import { isText, type TextTab, useWorkspace } from "../workspace/store";
import type { Group } from "../workspace/tree";
import { tabsOf } from "../workspace/tree";
import { nameOf, widthOf } from "../workspace/width";
import { setLinked } from "../workspace/wiring";
import { Choice, LAYOUTS, WIDTHS } from "./AppearanceMenu";
import { TranslationMenu } from "./TranslationMenu";
import { widthName } from "./WidthHandles";

/** Starts dragging a tab, from the press on it. Given by the workspace. */
export const DragContext = createContext<(tab: string, label: string, event: PointerEvent) => void>(
  () => {},
);

const NO_MODULES: readonly ModuleInfo[] = [];

/** What a tab is called, and the book it is about (for its colour), from its pane's view. */
function useTabLabel(id: string): { label: string; book: string | null } {
  const kind = useWorkspace((state) => state.tabs[id]?.kind ?? "");
  const label = useReader((state) => {
    if (kind !== "text") return paneKind(kind)?.title ?? kind;
    const view = viewOf(state, id);
    if (view === undefined) return "Loading";
    if (view.page.kind === "home") return placeName(placeOf(view.page));
    if (view.page.kind === "book") return bookName(view.books, view.page.book);
    const { book, chapter } = view.reading.location;
    return `${chapterBook(view.books, book)} ${chapter}`;
  });
  const book = useReader((state) => {
    if (kind !== "text") return null;
    const view = viewOf(state, id);
    if (view === undefined || view.page.kind === "home") return null;
    return view.page.kind === "book" ? view.page.book : view.reading.location.book;
  });
  return { label, book };
}

/**
 * Whether a pane shows nothing but one of home's places, with no other text beside it: the
 * window's bar already names the place, so the pane's strip has no tab to show.
 */
function useNamedAbove(group: Group): boolean {
  const alone = useWorkspace(
    (state) =>
      group.tabs.length === 1 &&
      tabsOf(state.root).filter((other) => isText(state.tabs[other])).length === 1,
  );
  const home = useReader((state) => {
    const view = viewOf(state, group.active);
    return view !== undefined && homePlace(view.page) !== null;
  });
  return alone && home;
}

/**
 * A pane's tab strip: its tabs, which are dragged to another pane or to an edge to split, and
 * what belongs to the pane being shown: for the text, its place, translation, layout and width.
 */
export function PaneStrip({ group, floating }: { group: Group; floating: boolean }) {
  const active = useWorkspace((state) => state.tabs[group.active]);
  const named = useNamedAbove(group);
  const tabs = useRef<HTMLDivElement>(null);
  useGlide(tabs, '[aria-selected="true"]');
  return (
    <div className="pane-strip" data-floating={floating ? "" : undefined}>
      {named ? (
        <div className="pane-tabs" />
      ) : (
        <div ref={tabs} role="tablist" aria-label="Tabs" className="pane-tabs glides">
          {group.tabs.map((id) => (
            <PaneTab key={id} id={id} selected={id === group.active} />
          ))}
        </div>
      )}
      <div className="pane-actions">{isText(active) ? <TextActions tab={active} /> : null}</div>
    </div>
  );
}

function PaneTab({ id, selected }: { id: string; selected: boolean }) {
  const tab = useWorkspace((state) => state.tabs[id]);
  const lead = useWorkspace((state) => state.lead === id);
  const texts = useWorkspace(
    (state) => tabsOf(state.root).filter((other) => isText(state.tabs[other])).length,
  );
  const startDrag = useContext(DragContext);
  const { label, book } = useTabLabel(id);
  const kind = tab === undefined ? undefined : paneKind(tab.kind);
  const section = book === null ? null : sectionOf({ code: book });
  const colour =
    section === null
      ? undefined
      : ({ "--accent-h": section.hue, "--accent-c": section.chroma } as CSSProperties);
  if (tab === undefined) return null;
  const text = isText(tab);
  // The last text cannot be closed: the workspace always has the Bible open somewhere.
  const closable = !text || texts > 1;
  const Icon = text
    ? book === null
      ? (PLACES.find((place) => place.name === label)?.icon ?? null)
      : null
    : (kind?.icon ?? null);

  return (
    <div
      role="tab"
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      className="pane-tab tint"
      style={colour}
      data-tab={id}
      data-lead={lead && texts > 1 ? "" : undefined}
      title={label}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        if ((event.target as Element).closest("button")) return;
        useWorkspace.getState().focusTab(id);
        startDrag(id, label, event);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          useWorkspace.getState().focusTab(id);
        } else if ((event.key === "Delete" || event.key === "w") && closable && !event.altKey) {
          if (event.key === "w" && !(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          useWorkspace.getState().close(id);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          const strip = event.currentTarget.parentElement;
          const tabs = Array.from(strip?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []);
          const at = tabs.indexOf(event.currentTarget);
          const next = tabs[at + (event.key === "ArrowLeft" ? -1 : 1)];
          if (next === undefined) return;
          event.preventDefault();
          next.focus();
          const nextId = next.dataset.tab;
          if (nextId !== undefined) useWorkspace.getState().focusTab(nextId);
        }
      }}
    >
      {Icon === null ? (
        <span aria-hidden="true" className="size-[6px] flex-none rounded-full bg-accent" />
      ) : (
        <Icon size={13} strokeWidth={1.9} aria-hidden="true" className="flex-none text-faint" />
      )}
      <span className="pane-tab-label">{label}</span>
      {text && texts > 1 ? (
        <button
          type="button"
          className="pane-tab-button"
          data-on={tab.linked ? "" : undefined}
          aria-pressed={tab.linked}
          aria-label={tab.linked ? `Unlink ${label}` : `Link ${label} to the text being read`}
          title={
            tab.linked
              ? "Linked: follows the text being read. Click to unlink"
              : "Not linked. Click to follow the text being read"
          }
          onClick={() => setLinked(id, !tab.linked)}
        >
          {tab.linked ? (
            <Link2 size={13} strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Link2Off size={13} strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      ) : null}
      {closable ? (
        <button
          type="button"
          className="pane-tab-button pane-tab-close"
          aria-label={`Close ${label}`}
          title="Close"
          onClick={() => useWorkspace.getState().close(id)}
        >
          <X size={13} strokeWidth={1.9} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** What belongs to a text pane: going on and back, the translation, layout and width. */
function TextActions({ tab }: { tab: TextTab }) {
  const view = useReader((state) => viewOf(state, tab.id)?.page.kind ?? "text");
  const location = useReader((state) => viewOf(state, tab.id)?.reading.location ?? null);
  const info = useReader((state) => {
    const found = viewOf(state, tab.id);
    return found?.info ?? null;
  });
  const books = useReader((state) => viewOf(state, tab.id)?.books);
  const modules = useReader((state) =>
    state.library.status === "ready" ? state.library.modules : NO_MODULES,
  );
  const texts = useWorkspace(
    (state) => tabsOf(state.root).filter((other) => isText(state.tabs[other])).length,
  );
  const { previous, next } =
    location === null || books === undefined
      ? { previous: null, next: null }
      : neighbours(books, location);
  const name = (place: { book: string; chapter: number }) =>
    `${chapterBook(books ?? [], place.book)} ${place.chapter}`;
  const go = (place: { book: string; chapter: number }) =>
    void useReader.getState().goTo(place, true, tab.id);

  return (
    <>
      {view === "text" ? (
        <>
          <button
            type="button"
            className="icon-button"
            aria-label={
              previous === null ? "Previous chapter" : `Previous chapter: ${name(previous)}`
            }
            title={previous === null ? undefined : name(previous)}
            disabled={previous === null}
            onClick={() => previous !== null && go(previous)}
          >
            <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={next === null ? "Next chapter" : `Next chapter: ${name(next)}`}
            title={next === null ? undefined : name(next)}
            disabled={next === null}
            onClick={() => next !== null && go(next)}
          >
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </>
      ) : null}
      {info === null ? null : <TranslationMenu info={info} modules={modules} />}
      {/* One text alone is laid out under View, in the window's bar. */}
      {texts > 1 ? <TextOptions tab={tab} /> : null}
      <button
        type="button"
        className="icon-button"
        aria-label="Open beside"
        title="Open beside"
        onClick={() => useWorkspace.getState().openBeside("text", tab.id)}
      >
        <Columns2 size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </>
  );
}

/** The pane's own layout and width, in a small menu. */
function TextOptions({ tab }: { tab: TextTab }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: globalThis.PointerEvent) => {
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

  const set = useWorkspace((state) => state.setText);
  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        className="icon-button"
        aria-label="Text options"
        title={`Text: ${tab.layout === "verses" ? "verse by verse" : "paragraphs"}, ${widthName(tab.width).toLowerCase()}`}
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <Type size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open ? (
        <div className="pop absolute top-9 right-0 z-10 flex w-[272px] origin-top-right flex-col gap-3 rounded-xl border border-line-strong bg-raised p-3 shadow-[var(--shadow-pop)]">
          <Choice
            label="Text"
            options={LAYOUTS}
            value={tab.layout}
            onChange={(value) => set(tab.id, { layout: value })}
          />
          <Choice
            label={
              nameOf(tab.width) === null ? `Text width (${widthName(tab.width)})` : "Text width"
            }
            options={WIDTHS}
            value={nameOf(tab.width)}
            onChange={(value) => set(tab.id, { width: widthOf(value) })}
          />
          <p className="text-[11.5px] text-faint leading-[1.4]">
            Or drag the handles at the edges of the text.
          </p>
        </div>
      ) : null}
    </div>
  );
}

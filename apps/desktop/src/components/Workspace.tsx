import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppearance } from "../appearance";
import { mark } from "../motion";
import { useReader } from "../store";
import { PaneContext, usePane, useView } from "../workspace/pane";
import { paneKind } from "../workspace/registry";
import { isText, type Tab, useWorkspace } from "../workspace/store";
import {
  type Border,
  findGroup,
  findSplit,
  type Group,
  groups,
  layout,
  type Rect,
  type Target,
} from "../workspace/tree";
import { connectWorkspace } from "../workspace/wiring";
import { BookPage } from "./BookPage";
import { HomePage } from "./HomePage";
import { DragContext, PaneStrip } from "./PaneStrip";
import { Reader } from "./Reader";

/*
 * The workspace of panes, on a computer: panes side by side and above one another, each with
 * tabs. A tab dragged to a pane's edge opens a new pane there; dropped on a tab strip it joins
 * that pane. The borders between panes are dragged to resize. See docs/workspace.md.
 */

/** A tab being dragged, and where it would go. */
interface Drag {
  tab: string;
  label: string;
  x: number;
  y: number;
  target: Target | null;
  /** Where the drop would land, to show it. */
  box: { left: number; top: number; width: number; height: number } | null;
}

/** How close to a pane's edge (as a share of it) a drop opens a new pane there. */
const EDGE = 0.28;
/** How far the pointer moves before a press on a tab becomes a drag. */
const DRAG_START = 5;

/** Where a tab dropped at `x`, `y` would go, and the area to show for it. */
function dropAt(x: number, y: number, tab: string): Pick<Drag, "target" | "box"> | null {
  const under = document.elementFromPoint?.(x, y) ?? null;
  const pane = under?.closest<HTMLElement>("[data-group]") ?? null;
  const id = pane?.dataset.group;
  if (pane === null || id === undefined || under === null) return null;
  const { root } = useWorkspace.getState();
  const group = findGroup(root, id);
  if (group === null) return null;
  const rect = pane.getBoundingClientRect();

  // On a tab strip: into that pane's tabs, before the first tab whose middle is further on.
  const strip = under.closest<HTMLElement>(".pane-strip");
  if (strip !== null) {
    const tabs = Array.from(strip.querySelectorAll<HTMLElement>("[data-tab]")).filter(
      (element) => element.dataset.tab !== tab,
    );
    const index = tabs.filter((element) => {
      const box = element.getBoundingClientRect();
      return box.left + box.width / 2 < x;
    }).length;
    const box = strip.getBoundingClientRect();
    return {
      target: { kind: "join", group: id, index },
      box: { left: box.left, top: box.top, width: box.width, height: box.height },
    };
  }

  const across = (x - rect.left) / Math.max(1, rect.width);
  const down = (y - rect.top) / Math.max(1, rect.height);
  const half = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  const alone = group.tabs.length === 1 && group.tabs[0] === tab;
  if (!alone) {
    if (across < EDGE) {
      return {
        target: { kind: "split", group: id, side: "left" },
        box: { ...half, width: rect.width / 2 },
      };
    }
    if (across > 1 - EDGE) {
      return {
        target: { kind: "split", group: id, side: "right" },
        box: { ...half, left: rect.left + rect.width / 2, width: rect.width / 2 },
      };
    }
    if (down < EDGE) {
      return {
        target: { kind: "split", group: id, side: "top" },
        box: { ...half, height: rect.height / 2 },
      };
    }
    if (down > 1 - EDGE) {
      return {
        target: { kind: "split", group: id, side: "bottom" },
        box: { ...half, top: rect.top + rect.height / 2, height: rect.height / 2 },
      };
    }
  }
  if (group.tabs.includes(tab)) return null;
  return { target: { kind: "join", group: id }, box: half };
}

/** Which panes there are, to tell when one has opened or closed. */
const panesOf = (root: Parameters<typeof groups>[0]) =>
  groups(root)
    .map((group) => group.id)
    .join(" ");

export function Workspace() {
  const root = useWorkspace((state) => state.root);
  const tabs = useWorkspace((state) => state.tabs);
  const look = useAppearance((state) => state.look);
  const [drag, setDrag] = useState<Drag | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  // While the workspace is shown, the notes and the search find their places in it.
  useEffect(() => connectWorkspace(), []);

  useLayoutEffect(() => {
    const box = frame.current;
    if (box === null) return;
    const measure = () => setSize({ width: box.clientWidth, height: box.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);

  // A pane opening or closing: the others glide to their new places (workspace.css). They are
  // told before they are drawn anew, to glide from where they stand; while a border or the
  // window's edge is dragged they follow at once.
  useEffect(
    () =>
      useWorkspace.subscribe((state, was) => {
        if (frame.current !== null && panesOf(state.root) !== panesOf(was.root)) {
          mark([frame.current], "data-settling", "", 400);
        }
      }),
    [],
  );

  // A pane that holds a tab which was not there fades in.
  const drawn = useRef(Object.keys(tabs));
  useLayoutEffect(() => {
    const were = drawn.current;
    drawn.current = Object.keys(tabs);
    const alone = groups(root).flatMap((group) => (group.tabs.length === 1 ? group.tabs : []));
    const fresh = alone.filter((tab) => !were.includes(tab));
    if (frame.current === null || fresh.length === 0) return;
    mark(
      [...frame.current.querySelectorAll<HTMLElement>(":scope > .pane-slot")].filter((slot) =>
        fresh.includes(slot.dataset.holds ?? ""),
      ),
      "data-arriving",
      "",
      400,
    );
  });

  // Inset floats each pane as a card with the ground between; Edge divides them by hairlines.
  const gap = look === "inset" ? 8 : 1;
  const { panes, borders } = useMemo(
    () => layout(root, size.width, size.height, gap),
    [root, size.width, size.height, gap],
  );
  const owners = useMemo(() => {
    const found = new Map<string, Group>();
    for (const group of groups(root)) for (const id of group.tabs) found.set(id, group);
    return found;
  }, [root]);

  const startDrag = useCallback((tab: string, label: string, event: PointerEvent) => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    const from = { x: event.clientX, y: event.clientY };
    let moving = false;
    let target: Target | null = null;
    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      delete document.documentElement.dataset.dragging;
    };
    const onMove = (move: globalThis.PointerEvent) => {
      if (!moving && Math.hypot(move.clientX - from.x, move.clientY - from.y) < DRAG_START) return;
      moving = true;
      document.documentElement.dataset.dragging = "";
      const found = dropAt(move.clientX, move.clientY, tab);
      target = found?.target ?? null;
      setDrag({ tab, label, x: move.clientX, y: move.clientY, target, box: found?.box ?? null });
    };
    const onUp = () => {
      stop();
      if (moving && target !== null) useWorkspace.getState().move(tab, target);
      setDrag(null);
    };
    const onCancel = () => {
      stop();
      setDrag(null);
    };
    const onKey = (key: globalThis.KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.preventDefault();
      key.stopPropagation();
      onCancel();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  }, []);

  return (
    <DragContext.Provider value={startDrag}>
      <div className="workspace">
        <div ref={frame} className="workspace-frame">
          {/*
            Every tab is drawn flat, by its id and in the order the tabs were made, wherever its
            pane is: moving it, or rearranging the panes, keeps it as it was.
          */}
          {Object.values(tabs).map((tab) => {
            const group = owners.get(tab.id);
            const rect = group === undefined ? undefined : panes.get(group.id);
            if (group === undefined || rect === undefined) return null;
            return (
              <Slot
                key={tab.id}
                tab={tab}
                group={group}
                rect={rect}
                shown={tab.id === group.active}
              />
            );
          })}
          {borders.map((border) => (
            <Splitter key={`${border.split} ${border.index}`} border={border} />
          ))}
        </div>
      </div>
      {drag === null ? null : (
        <>
          {drag.box === null ? null : (
            <div
              className="drop-preview"
              aria-hidden="true"
              data-join={drag.target?.kind === "join" ? "" : undefined}
              style={{
                left: drag.box.left,
                top: drag.box.top,
                width: drag.box.width,
                height: drag.box.height,
              }}
            />
          )}
          <div className="drag-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>
            {drag.label}
          </div>
        </>
      )}
    </DragContext.Provider>
  );
}

/** The border between two panes, dragged (or moved with the arrow keys) to share the room. */
function Splitter({ border }: { border: Border }) {
  const { split, index, direction, rect, room } = border;
  const start = useRef<{ at: number; share: number } | null>(null);
  const row = direction === "row";
  const share = useWorkspace((state) => findSplit(state.root, split)?.sizes[index] ?? 0.5);
  const shareOf = () => findSplit(useWorkspace.getState().root, split)?.sizes[index] ?? 0.5;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    start.current = { at: row ? event.clientX : event.clientY, share: shareOf() };
    document.documentElement.dataset.resizing = row ? "row" : "column";
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const begun = start.current;
    if (begun === null) return;
    const moved = ((row ? event.clientX : event.clientY) - begun.at) / Math.max(1, room);
    useWorkspace.getState().resize(split, index, begun.share + moved - shareOf());
  };
  const onPointerUp = () => {
    start.current = null;
    delete document.documentElement.dataset.resizing;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const less = row ? "ArrowLeft" : "ArrowUp";
    const more = row ? "ArrowRight" : "ArrowDown";
    if (event.key === less || event.key === more) {
      event.preventDefault();
      useWorkspace.getState().resize(split, index, event.key === more ? 0.02 : -0.02);
    } else if (event.key === "Enter") {
      event.preventDefault();
      useWorkspace.getState().even(split, index);
    }
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a border that is dragged, not a rule between sections
    <div
      role="separator"
      aria-orientation={row ? "vertical" : "horizontal"}
      aria-label="Resize the panes"
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      className="ws-splitter"
      data-direction={direction}
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => useWorkspace.getState().even(split, index)}
      onKeyDown={onKeyDown}
    />
  );
}

/** One tab's content, placed where its pane is; only the pane's shown tab is visible. */
function Slot({ tab, group, rect, shown }: { tab: Tab; group: Group; rect: Rect; shown: boolean }) {
  const focused = useWorkspace((state) => state.focused === group.id);
  // Pressing anywhere in a pane, or moving the focus into it, makes it the one in use.
  const use = () => useWorkspace.getState().focusTab(group.active);
  return (
    <div
      className="pane-slot"
      data-group={group.id}
      data-holds={tab.id}
      data-focused={focused ? "" : undefined}
      hidden={!shown}
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
      onPointerDownCapture={use}
      onFocusCapture={use}
    >
      <PaneContext.Provider value={{ id: tab.id, docked: true }}>
        {isText(tab) ? <TextPane group={group} /> : <PlainPane tab={tab} group={group} />}
      </PaneContext.Provider>
    </div>
  );
}

/** A text pane: home, a book's page or a chapter, in its own translation. */
function TextPane({ group }: { group: Group }) {
  const page = useView("page");
  const info = useView("info");
  const books = useView("books");
  const { id: pane } = usePane();
  const started = useReader((state) => state.lead === pane || state.views[pane] !== undefined);
  const ready = useReader((state) => state.library.status === "ready");

  useEffect(() => {
    if (!started && ready) void useReader.getState().openView(pane);
  }, [started, ready, pane]);

  const strip = <PaneStrip group={group} floating />;
  if (!started || info === null) {
    return (
      <div className="pane">
        {strip}
        <p className="quiet-loading px-14 pt-[108px] text-faint">Loading…</p>
      </div>
    );
  }
  if (page.kind === "home") return <HomePage info={info} books={books} strip={strip} />;
  if (page.kind === "book") {
    return <BookPage key={page.book} info={info} books={books} code={page.book} strip={strip} />;
  }
  return <Reader info={info} books={books} strip={strip} />;
}

/** Notes, search, and any other kind of pane a feature registered. */
function PlainPane({ tab, group }: { tab: Tab; group: Group }) {
  const kind = paneKind(tab.kind);
  return (
    <section className="pane pane-plain" aria-label={kind?.title ?? tab.kind} data-kind={tab.kind}>
      <PaneStrip group={group} floating={false} />
      <div className="pane-body">{kind?.render(tab) ?? null}</div>
    </section>
  );
}

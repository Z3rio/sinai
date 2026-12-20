import { type KeyboardEvent, type PointerEvent, useLayoutEffect, useRef, useState } from "react";
import { useWorkspace } from "../workspace/store";
import {
  MIN_REM,
  measureOf,
  nameOf,
  snapWidth,
  stepWidth,
  type TextWidth,
} from "../workspace/width";

const NAMES: Record<string, string> = {
  narrow: "Narrow",
  medium: "Medium",
  wide: "Wide",
  full: "Full",
};

/** What a width is called: "Medium", or "58 rem" between the four. */
export function widthName(width: TextWidth): string {
  const name = nameOf(width);
  return name === null ? `${Math.round(width as number)} rem` : (NAMES[name] ?? name);
}

/** The pane, its scrolling text and the column of text, from the handles' holder. */
function partsOf(holder: HTMLElement | null) {
  const root = holder?.parentElement ?? null;
  const scroller = root?.querySelector<HTMLElement>(":scope > .scroller") ?? null;
  const article = scroller?.querySelector<HTMLElement>("article.page") ?? null;
  return { root, scroller, article };
}

/** Full, as a number for assistive technology: wider than any width with a cap. */
const FULL = 100;
/** The least room between a handle and the pane's edge, in px. */
const EDGE_ROOM = 14;

const remPx = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/**
 * Handles on the margins of a pane's text, as on a ruler: drag either one to make the column
 * narrower or wider. They snap to the four widths and stop anywhere between; the width is the
 * pane's own and is remembered.
 */
export function WidthHandles({ pane, width }: { pane: string; width: TextWidth }) {
  const holder = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<{ left: number; right: number } | null>(null);
  const [dragging, setDragging] = useState<TextWidth | null>(null);
  const drag = useRef<{ centre: number; room: number; rem: number; width: TextWidth } | null>(null);

  const parts = () => partsOf(holder.current);

  // Where the text's margins are, kept up to date as the pane and the text change size.
  useLayoutEffect(() => {
    const { root, scroller, article } = partsOf(holder.current);
    if (root === null || scroller === null || article === null) return;
    const measure = () => {
      const frame = root.getBoundingClientRect();
      const box = article.getBoundingClientRect();
      // At full width the margins are the pane's edges: the handles keep off the scrollbar.
      setEdges(
        box.width === 0
          ? null
          : {
              left: Math.max(EDGE_ROOM, box.left - frame.left),
              right: Math.min(frame.width - EDGE_ROOM - 4, box.right - frame.left),
            },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(scroller);
    watcher.observe(article);
    return () => watcher.disconnect();
  }, []);

  const apply = (next: TextWidth) => {
    const { root } = parts();
    root?.style.setProperty("--measure", measureOf(next));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const { scroller, article } = parts();
    if (scroller === null || article === null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const box = article.getBoundingClientRect();
    drag.current = {
      centre: (box.left + box.right) / 2,
      room: scroller.clientWidth,
      rem: remPx(),
      width,
    };
    setDragging(width);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    if (now === null) return;
    const next = snapWidth(Math.abs(event.clientX - now.centre) * 2, now.room, now.rem);
    if (next === now.width) return;
    now.width = next;
    apply(next);
    setDragging(next);
  };

  const finish = () => {
    const now = drag.current;
    drag.current = null;
    setDragging(null);
    if (now !== null) useWorkspace.getState().setText(pane, { width: now.width });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, side: "left" | "right") => {
    const { scroller } = parts();
    if (scroller === null) return;
    const outward = side === "left" ? "ArrowLeft" : "ArrowRight";
    const inward = side === "left" ? "ArrowRight" : "ArrowLeft";
    if (event.key !== outward && event.key !== inward) return;
    event.preventDefault();
    const next = stepWidth(width, event.key === outward ? 1 : -1, scroller.clientWidth, remPx());
    useWorkspace.getState().setText(pane, { width: next });
  };

  const shown = dragging ?? width;
  const value = shown === "full" ? FULL : Math.round(shown);
  return (
    <div ref={holder} className="width-handles" data-dragging={dragging === null ? undefined : ""}>
      {edges === null
        ? null
        : (["left", "right"] as const).map((side) => (
            // biome-ignore lint/a11y/useSemanticElements: a draggable margin, not a rule between sections
            <div
              key={side}
              role="separator"
              aria-orientation="vertical"
              aria-label={`Text width, ${side} margin`}
              aria-valuetext={widthName(shown)}
              aria-valuenow={value}
              aria-valuemin={MIN_REM}
              aria-valuemax={FULL}
              tabIndex={0}
              className="width-handle"
              data-side={side}
              style={{ left: side === "left" ? edges.left : edges.right }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={finish}
              onPointerCancel={finish}
              onDoubleClick={() => useWorkspace.getState().setText(pane, { width: 52 })}
              onKeyDown={(event) => onKeyDown(event, side)}
              title="Drag to make the text narrower or wider"
            />
          ))}
      {dragging === null ? null : (
        <span className="width-label" aria-hidden="true">
          {widthName(dragging)}
        </span>
      )}
    </div>
  );
}

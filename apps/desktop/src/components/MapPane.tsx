import { Globe, LocateFixed, Minus, Plus } from "lucide-react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { placesOnMap } from "../api";
import {
  between,
  clampView,
  frameBounds,
  framePlaces,
  inSight,
  LAND_OF_ISRAEL,
  mapNames,
  nearest,
  PAN_STEP,
  panBy,
  reframe,
  type Size,
  type Spot,
  spotsOn,
  todayNames,
  type View,
  ZOOM_STEP,
  zoomAt,
} from "../map";
import { reducedMotion } from "../motion";
import { chapterBook } from "../navigation";
import { useChapterNames } from "../people";
import { recall, remember } from "../remember";
import { translationId, useReader } from "../store";
import type { Book, Location, MapPlace, VerseRef } from "../types";
import { type Lands, loadLands } from "./BibleMap";
import { PeoplePlacesCard } from "./PeoplePlacesCard";

/** How long the map takes to move to a chapter's places, and to a step of the keys or buttons. */
const FRAME_TIME = 650;
const STEP_TIME = 200;
/** How far the pointer may move and still press rather than drag, and reach for a dot. */
const PRESS_SLOP = 4;
const REACH = 11;

let loading: Promise<MapPlace[]> | null = null;

/** Every place with a point, loaded the first time the map is shown and kept. */
function loadPlaces(): Promise<MapPlace[]> {
  loading ??= placesOnMap().then(
    (found) => (Array.isArray(found) ? found : []),
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

/** What a press on the map is doing: a press, a drag, or (with two fingers) a pinch. */
interface Gesture {
  start: [number, number];
  moved: boolean;
}

/**
 * The map of the Bible lands, as a pane: every place the people and places know, the ones named
 * in the chapter being read marked, and the card of a place a press away. It pans by dragging
 * and the arrow keys, zooms by the wheel, a pinch, the buttons and + and −, and moves by itself
 * only to bring a new chapter's places into sight.
 */
export function MapPane({
  place,
  onGo,
  books,
}: {
  /** The chapter being read. */
  place: Location;
  /** A verse was picked to go to, from a place's card. */
  onGo: (at: VerseRef) => void;
  /** The translation's books, to name the chapter with. */
  books?: readonly Book[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const hint = useId();
  const [lands, setLands] = useState<Lands | null>(null);
  const [places, setPlaces] = useState<MapPlace[] | "error" | null>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [view, setViewState] = useState<View | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // Today's borders and countries, as a guide to where the places are now: on unless turned off.
  const [today, setToday] = useState(() => recall<boolean>("map-today") !== false);
  const toggleToday = () =>
    setToday((now) => {
      remember("map-today", !now);
      return !now;
    });

  useEffect(() => {
    let live = true;
    void loadLands().then((loaded) => {
      if (live) setLands(loaded);
    });
    loadPlaces().then(
      (found) => {
        if (live) setPlaces(found);
      },
      () => {
        if (live) setPlaces("error");
      },
    );
    return () => {
      live = false;
    };
  }, []);

  // The pane's size: nothing is drawn while it is hidden behind another tab.
  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const measure = (width: number, height: number) =>
      setSize((now) => (now.width === width && now.height === height ? now : { width, height }));
    measure(element.clientWidth, element.clientHeight);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect !== undefined) measure(rect.width, rect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const spots = useMemo(
    () =>
      lands === null || places === null ? null : spotsOn(lands, places === "error" ? [] : places),
    [lands, places],
  );

  const mentions = useChapterNames(place, useReader(translationId));
  // The chapter's places on the map, each once, in the order the chapter names them.
  const chapterSpots = useMemo(() => {
    if (mentions === null || spots === null) return null;
    const byId = new Map(spots.map((spot) => [spot.id, spot]));
    const found = new Map<string, Spot>();
    for (const mention of mentions) {
      const spot = mention.kind === "place" ? byId.get(mention.id) : undefined;
      if (spot === undefined || found.has(spot.id)) continue;
      found.set(spot.id, mention.about ? { ...spot, about: mention.about } : spot);
    }
    return [...found.values()];
  }, [mentions, spots]);
  const chapterName = `${chapterBook(books ?? [], place.book)} ${place.chapter}`;
  // While the next chapter's names are on their way, the last chapter's stay, so the marks and
  // the list change once rather than blinking out and back.
  const settled = useRef<{ name: string; spots: Spot[] } | null>(null);
  if (chapterSpots !== null) settled.current = { name: chapterName, spots: chapterSpots };
  const shown = settled.current;
  const marked = useMemo(() => new Set(shown?.spots.map((spot) => spot.id) ?? []), [shown?.spots]);

  // What the handlers need, without making new handlers every frame.
  const current = useRef({ lands, size, spots });
  current.current = { lands, size, spots };
  const viewNow = useRef<View | null>(null);
  const frame = useRef<number | null>(null);

  const apply = (next: View) => {
    const { lands: map, size: room } = current.current;
    if (map === null) return;
    const clamped = clampView(map, room, next);
    viewNow.current = clamped;
    setViewState(clamped);
  };
  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };
  /** Moves the map to `next`, gliding unless the reader wants less motion. */
  const show = (next: View, time: number) => {
    stop();
    const { lands: map, size: room } = current.current;
    const from = viewNow.current;
    if (map === null) return;
    const to = clampView(map, room, next);
    if (from === null || time === 0 || reducedMotion()) {
      apply(to);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = (now - start) / time;
      apply(between(from, to, t, current.current.size));
      frame.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    frame.current = requestAnimationFrame(step);
  };
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  // A pane made larger or smaller keeps its middle and stays within the map.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the size changes
  useEffect(() => {
    if (lands !== null && viewNow.current !== null && size.width > 0) apply(viewNow.current);
  }, [size, lands]);

  // A new chapter brings its places into sight, if they are not; the first opens on the land
  // of Israel, or on the chapter's places if they lie elsewhere.
  const chapter = `${place.book} ${place.chapter}`;
  const framed = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: framed once for each chapter
  useEffect(() => {
    if (lands === null || chapterSpots === null || size.width === 0 || size.height === 0) return;
    if (framed.current === chapter) return;
    const first = viewNow.current === null;
    framed.current = chapter;
    const from = viewNow.current ?? frameBounds(lands, size, LAND_OF_ISRAEL);
    const moved = reframe(lands, size, from, chapterSpots);
    if (first) show(moved ?? from, 0);
    else if (moved !== null) show(moved, FRAME_TIME);
  }, [lands, chapterSpots, chapter, size.width, size.height]);

  // The wheel zooms where the pointer is; it has to be held from scrolling the window, which a
  // listener React adds cannot do.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the handlers read what they need
  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const onWheel = (event: WheelEvent) => {
      const now = viewNow.current;
      if (now === null) return;
      event.preventDefault();
      stop();
      const lines = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      // A pinch on a touchpad comes as the wheel with Ctrl, in smaller steps.
      const factor = Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.002));
      apply(zoomAt(now, current.current.size, factor, local(event)));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  /** Where an event is in the pane. */
  const local = (event: { clientX: number; clientY: number }): [number, number] => {
    const rect = box.current?.getBoundingClientRect();
    return [event.clientX - (rect?.left ?? 0), event.clientY - (rect?.top ?? 0)];
  };

  const pointers = useRef(new Map<number, [number, number]>());
  const gesture = useRef<Gesture | null>(null);
  const hit = (at: [number, number]) => {
    const { spots: all, size: room } = current.current;
    const now = viewNow.current;
    return all === null || now === null ? null : nearest(all, now, room, at, REACH);
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    stop();
    const at = local(event);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A pointer the system no longer counts as down; the drag simply ends at the pane's edge.
    }
    pointers.current.set(event.pointerId, at);
    if (pointers.current.size === 1) gesture.current = { start: at, moved: false };
    else if (gesture.current !== null) gesture.current.moved = true;
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const at = local(event);
    const before = pointers.current.get(event.pointerId);
    const now = viewNow.current;
    if (before === undefined || now === null) {
      if (event.pointerType === "mouse") setHovered(hit(at)?.id ?? null);
      return;
    }
    pointers.current.set(event.pointerId, at);
    const room = current.current.size;
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (other !== undefined) {
      // Two fingers: the map follows their middle and scales with the distance between them.
      const was = Math.hypot(before[0] - other[0], before[1] - other[1]);
      const is = Math.hypot(at[0] - other[0], at[1] - other[1]);
      const middle: [number, number] = [(at[0] + other[0]) / 2, (at[1] + other[1]) / 2];
      const moved = panBy(now, (at[0] - before[0]) / 2, (at[1] - before[1]) / 2);
      apply(zoomAt(moved, room, was > 0 ? is / was : 1, middle));
      return;
    }
    const press = gesture.current;
    if (press === null) return;
    if (!press.moved) {
      if (Math.hypot(at[0] - press.start[0], at[1] - press.start[1]) < PRESS_SLOP) return;
      press.moved = true;
      setDragging(true);
      setHovered(null);
    }
    apply(panBy(now, at[0] - before[0], at[1] - before[1]));
  };

  const onPointerUp = (event: ReactPointerEvent<SVGSVGElement>, cancelled = false) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size > 0) return;
    const press = gesture.current;
    gesture.current = null;
    setDragging(false);
    if (cancelled || press === null || press.moved) return;
    const found = hit(local(event));
    if (found !== null) setPicked(found.id);
  };

  const zoomBy = (factor: number) => {
    const now = viewNow.current;
    if (now === null) return;
    const room = current.current.size;
    show(zoomAt(now, room, factor, [room.width / 2, room.height / 2]), STEP_TIME);
  };

  /** Shows the chapter's places whole, or the land of Israel when it names none. */
  const frameChapter = () => {
    const { lands: map, size: room } = current.current;
    if (map !== null) show(framePlaces(map, room, settled.current?.spots ?? []), FRAME_TIME);
  };

  const closeCard = () => {
    setPicked(null);
    box.current?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && picked !== null) {
      event.preventDefault();
      closeCard();
      return;
    }
    // The keys move the map only while it has the focus itself, not a button over it.
    if (event.target !== box.current) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const now = viewNow.current;
    if (now === null) return;
    const step = event.shiftKey ? PAN_STEP * 3 : PAN_STEP;
    switch (event.key) {
      case "ArrowLeft":
        show(panBy(now, step, 0), STEP_TIME);
        break;
      case "ArrowRight":
        show(panBy(now, -step, 0), STEP_TIME);
        break;
      case "ArrowUp":
        show(panBy(now, 0, step), STEP_TIME);
        break;
      case "ArrowDown":
        show(panBy(now, 0, -step), STEP_TIME);
        break;
      case "+":
      case "=":
        zoomBy(ZOOM_STEP);
        break;
      case "-":
      case "_":
        zoomBy(1 / ZOOM_STEP);
        break;
      case "0":
        frameChapter();
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  /** Picks a place from the list, bringing it into sight if it is not. */
  const pick = (spot: Spot) => {
    setPicked(spot.id);
    const now = viewNow.current;
    const room = current.current.size;
    if (now !== null && !inSight(now, room, spot.at, 40)) {
      show({ ...now, x: spot.at[0], y: spot.at[1] }, FRAME_TIME);
    }
  };

  const zoom = view?.zoom ?? 1;
  // The dots are drawn on the map itself, so panning moves them without drawing them again.
  const dots = useMemo(
    () =>
      spots?.map((spot) =>
        marked.has(spot.id) ? null : (
          <circle
            key={spot.id}
            className="map-dot"
            data-near={spot.near ? "" : undefined}
            cx={spot.at[0]}
            cy={spot.at[1]}
            r={(spot.near ? 2.25 : 2.5) / zoom}
          />
        ),
      ),
    [spots, marked, zoom],
  );

  const pinned = useMemo(
    () => new Set([picked, hovered].filter((id): id is string => id !== null)),
    [picked, hovered],
  );
  const modern = useMemo(() => (lands === null ? [] : todayNames(lands)), [lands]);
  const { places: labels, today: todays } =
    spots === null || lands === null || view === null || size.width === 0
      ? { places: [], today: [] }
      : mapNames(spots, modern, lands, view, size, marked, pinned, today);

  const spotOf = (id: string | null) =>
    id === null ? undefined : spots?.find((spot) => spot.id === id);
  const pickedSpot = spotOf(picked);
  const hoveredSpot = spotOf(hovered);

  const frameLabel =
    shown !== null && shown.spots.length > 0
      ? `Show the places in ${shown.name}`
      : "Show the land of Israel";
  const ready = lands !== null && view !== null && size.width > 0;
  const placed =
    view === null
      ? undefined
      : `translate(${size.width / 2 - view.x * zoom} ${size.height / 2 - view.y * zoom}) scale(${zoom})`;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape closes a card from anywhere in the pane
    <div className="map-pane" onKeyDown={onKeyDown}>
      {/* biome-ignore lint/a11y/useSemanticElements: a map has no element of its own */}
      <div
        ref={box}
        className="map-surface"
        role="group"
        aria-roledescription="map"
        aria-label="Map of the Bible lands"
        aria-describedby={hint}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the map is moved with the keys
        tabIndex={0}
        data-dragging={dragging ? "" : undefined}
        data-over={hovered === null ? undefined : ""}
      >
        <p id={hint} className="sr-only">
          The arrow keys move the map, plus and minus zoom in and out, and 0 shows the places in the
          chapter.
        </p>
        {ready ? (
          <svg
            className="map-svg"
            width={size.width}
            height={size.height}
            aria-hidden="true"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(event) => onPointerUp(event)}
            onPointerCancel={(event) => onPointerUp(event, true)}
            onPointerLeave={() => setHovered(null)}
            onDoubleClick={(event) => {
              const now = viewNow.current;
              if (now !== null) show(zoomAt(now, size, 2, local(event)), STEP_TIME);
            }}
          >
            <g transform={placed}>
              <rect className="map-sea" x={0} y={0} width={lands.width} height={lands.height} />
              <path className="map-land" d={lands.land} />
              <path className="map-water" d={lands.lakes} />
              <path className="map-river" d={lands.rivers} />
              {today ? <path className="map-border" d={lands.borders} /> : null}
            </g>
            <g className="map-today">
              {todays.map((label) => (
                <text
                  key={label.name}
                  className="map-today-label"
                  data-kind={label.kind}
                  x={label.x}
                  y={label.y}
                  opacity={label.opacity}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {label.kind === "country" ? label.name.toLocaleUpperCase("en") : label.name}
                </text>
              ))}
            </g>
            <g transform={placed}>
              <g>{dots}</g>
              {shown?.spots.map((spot) => (
                <g key={spot.id}>
                  <circle className="map-halo" cx={spot.at[0]} cy={spot.at[1]} r={10 / zoom} />
                  <circle
                    className="map-dot-marked"
                    cx={spot.at[0]}
                    cy={spot.at[1]}
                    r={4.5 / zoom}
                  />
                </g>
              ))}
              {hoveredSpot === undefined || marked.has(hoveredSpot.id) ? null : (
                <circle
                  className="map-dot-over"
                  cx={hoveredSpot.at[0]}
                  cy={hoveredSpot.at[1]}
                  r={3.5 / zoom}
                />
              )}
              {pickedSpot === undefined ? null : (
                <circle
                  className="map-ring"
                  cx={pickedSpot.at[0]}
                  cy={pickedSpot.at[1]}
                  r={9 / zoom}
                />
              )}
            </g>
            <g className="map-labels">
              {labels.map((label) => (
                <text
                  key={label.id}
                  className="map-label"
                  data-strong={label.strong ? "" : undefined}
                  x={label.x}
                  y={label.y}
                  textAnchor={label.left ? "end" : "start"}
                  dominantBaseline="central"
                >
                  {label.name}
                </text>
              ))}
            </g>
          </svg>
        ) : null}
      </div>

      {picked !== null ? (
        <div className="map-panel map-card pop">
          <PeoplePlacesCard id={picked} onGo={onGo} onClose={closeCard} map={false} />
        </div>
      ) : places === "error" ? (
        <section className="map-panel map-legend pop" aria-label="Places">
          <p className="map-legend-empty">The places could not be loaded.</p>
        </section>
      ) : shown === null ? null : (
        <section className="map-panel map-legend pop" aria-label={`Places in ${shown.name}`}>
          {shown.spots.length === 0 ? (
            <p className="map-legend-empty">{shown.name} names no place on the map.</p>
          ) : (
            <>
              <h2 className="map-legend-title">Places in {shown.name}</h2>
              <ul className="map-legend-list">
                {shown.spots.map((spot) => (
                  <li key={spot.id}>
                    <button
                      type="button"
                      className="map-legend-place"
                      onClick={() => pick(spot)}
                      onPointerEnter={() => setHovered(spot.id)}
                      onPointerLeave={() => setHovered(null)}
                    >
                      <span className="map-legend-dot" aria-hidden="true" />
                      {spot.name}
                      {spot.about ? <span className="map-legend-about">{spot.about}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <div className="map-controls">
        <button
          type="button"
          className="icon-button"
          aria-label="Zoom in"
          title="Zoom in (+)"
          onClick={() => zoomBy(ZOOM_STEP)}
        >
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Zoom out"
          title="Zoom out (−)"
          onClick={() => zoomBy(1 / ZOOM_STEP)}
        >
          <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <span className="map-controls-rule" aria-hidden="true" />
        <button
          type="button"
          className="icon-button"
          aria-label={frameLabel}
          title={`${frameLabel} (0)`}
          onClick={frameChapter}
        >
          <LocateFixed size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <span className="map-controls-rule" aria-hidden="true" />
        <button
          type="button"
          className="icon-button"
          aria-label="Today's countries"
          aria-pressed={today}
          title={today ? "Hide today's countries" : "Show today's countries"}
          onClick={toggleToday}
        >
          <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

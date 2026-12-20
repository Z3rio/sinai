import type { Lands } from "./components/BibleMap";
import { project } from "./components/BibleMap";
import type { MapPlace } from "./types";

/*
 * The arithmetic of the map pane (components/MapPane.tsx): where the map is looked at, how it
 * pans and zooms, which places get their names written, and when it should move to show the
 * chapter being read. Plain functions on plain numbers, so they can be tested without a screen.
 *
 * Map units are those of `bible-lands.json` (see `Lands`); screen units are CSS pixels in the
 * pane, measured from its top left.
 */

/** The pane's size on the screen. */
export interface Size {
  width: number;
  height: number;
}

/** Where the map is looked at: the point at the middle of the pane, and pixels to a map unit. */
export interface View {
  x: number;
  y: number;
  zoom: number;
}

/** A box on the map in degrees. */
export interface Bounds {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** A place where the map draws it. */
export interface Spot extends MapPlace {
  /** Where it falls on the map, in map units. */
  at: [number, number];
}

/** A name written on the map, in screen units: `x` and `y` are where the text starts. */
export interface Label {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Written to the left of its dot, for want of room on the right. */
  left: boolean;
  /** Named in the chapter being read, or picked: written larger. */
  strong: boolean;
}

/** From Dan to Beersheba and a little beyond: the land the map opens on. */
export const LAND_OF_ISRAEL: Bounds = { west: 34.15, east: 36.45, south: 30.85, north: 33.45 };

/** The closest the map comes, in pixels to a map unit: about a thousand pixels to a degree. */
export const MAX_ZOOM = 60;
/** When the map moves to the places in a chapter, it shows at least this many degrees across. */
const FRAME_DEGREES = 2.2;

/** How far a step of the arrow keys pans, in pixels, and how much the keys and buttons zoom. */
export const PAN_STEP = 64;
export const ZOOM_STEP = 1.5;

/** The closest a place's dot may be to the pane's edge and still count as in sight. */
const IN_SIGHT = 28;

/** The places that fall within the map's cut, where it draws them. */
export function spotsOn(map: Lands, places: readonly MapPlace[]): Spot[] {
  return places
    .filter(
      (place) =>
        place.longitude >= map.west &&
        place.longitude <= map.east &&
        place.latitude >= map.south &&
        place.latitude <= map.north,
    )
    .map((place) => ({ ...place, at: project(map, place.longitude, place.latitude) }));
}

/** The farthest out the map goes: the whole cut, filling the pane. */
export function minZoom(map: Lands, size: Size): number {
  return Math.max(size.width / map.width, size.height / map.height);
}

/** `view` brought within bounds: not too far out or in, and never past the edge of the map. */
export function clampView(map: Lands, size: Size, view: View): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(minZoom(map, size), view.zoom));
  const halfWidth = size.width / 2 / zoom;
  const halfHeight = size.height / 2 / zoom;
  const within = (value: number, half: number, length: number) =>
    half * 2 >= length ? length / 2 : Math.min(length - half, Math.max(half, value));
  return {
    x: within(view.x, halfWidth, map.width),
    y: within(view.y, halfHeight, map.height),
    zoom,
  };
}

/** Where a point on the map falls on the screen. */
export function toScreen(view: View, size: Size, at: readonly [number, number]): [number, number] {
  return [
    (at[0] - view.x) * view.zoom + size.width / 2,
    (at[1] - view.y) * view.zoom + size.height / 2,
  ];
}

/** Which point on the map is under a point on the screen. */
export function toMap(view: View, size: Size, at: readonly [number, number]): [number, number] {
  return [
    (at[0] - size.width / 2) / view.zoom + view.x,
    (at[1] - size.height / 2) / view.zoom + view.y,
  ];
}

/** The view moved by a distance on the screen: dragged right, the map shows more of the west. */
export function panBy(view: View, dx: number, dy: number): View {
  return { ...view, x: view.x - dx / view.zoom, y: view.y - dy / view.zoom };
}

/** The view zoomed by `factor`, keeping the point under `at` (on the screen) where it is. */
export function zoomAt(
  view: View,
  size: Size,
  factor: number,
  at: readonly [number, number],
): View {
  const [x, y] = toMap(view, size, at);
  const zoom = view.zoom * factor;
  return {
    x: x - (at[0] - size.width / 2) / zoom,
    y: y - (at[1] - size.height / 2) / zoom,
    zoom,
  };
}

/** A box in degrees as a box on the map: left, top, right, bottom. */
function boxOf(map: Lands, bounds: Bounds): [number, number, number, number] {
  const [left, top] = project(map, bounds.west, bounds.north);
  const [right, bottom] = project(map, bounds.east, bounds.south);
  return [left, top, right, bottom];
}

/** The box around some points on the map. */
function boxAround(
  points: readonly (readonly [number, number])[],
): [number, number, number, number] {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const [x, y] of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return [left, top, right, bottom];
}

/** The view that shows a box on the map whole, `padding` pixels in from the pane's edges. */
function fitBox(
  map: Lands,
  size: Size,
  [left, top, right, bottom]: readonly [number, number, number, number],
  padding: number,
  closest = MAX_ZOOM,
): View {
  const room = (length: number) => Math.max(1, length - padding * 2);
  const zoom = Math.min(
    closest,
    room(size.width) / Math.max(right - left, 1e-6),
    room(size.height) / Math.max(bottom - top, 1e-6),
  );
  return clampView(map, size, { x: (left + right) / 2, y: (top + bottom) / 2, zoom });
}

/** The view that shows a land whole. */
export function frameBounds(map: Lands, size: Size, bounds: Bounds, padding = 16): View {
  return fitBox(map, size, boxOf(map, bounds), padding);
}

/** The closest the map comes when it frames places by itself: a few degrees across. */
function frameZoom(map: Lands, size: Size): number {
  return size.width / (FRAME_DEGREES * map.xScale);
}

/**
 * The view that shows some places, with room around them, and never so close that a single
 * place fills the pane. With none, the land of Israel.
 */
export function framePlaces(map: Lands, size: Size, spots: readonly Spot[]): View {
  if (spots.length === 0) return frameBounds(map, size, LAND_OF_ISRAEL);
  return fitBox(map, size, boxAround(spots.map((spot) => spot.at)), 56, frameZoom(map, size));
}

/** Whether a point on the map is on the screen, `margin` pixels in from the edges. */
export function inSight(
  view: View,
  size: Size,
  at: readonly [number, number],
  margin = 0,
): boolean {
  const [x, y] = toScreen(view, size, at);
  return x >= margin && x <= size.width - margin && y >= margin && y <= size.height - margin;
}

/**
 * Where the map should go to show the places of a new chapter, or null to stay: it stays while
 * they are all in sight. Otherwise it moves the least it can: across, at the same zoom, when
 * they fit there; out just far enough when they do not. It never zooms in by itself.
 */
export function reframe(map: Lands, size: Size, view: View, spots: readonly Spot[]): View | null {
  if (spots.length === 0) return null;
  if (spots.every((spot) => inSight(view, size, spot.at, IN_SIGHT))) return null;
  const fitted = fitBox(map, size, boxAround(spots.map((spot) => spot.at)), 56, view.zoom);
  return clampView(map, size, fitted);
}

/** The ease the app moves by (`--ease-out`), near enough: fast at first, settling slowly. */
export function easeOut(t: number): number {
  return 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;
}

/**
 * A view part of the way from one to another. The zoom changes evenly in scale, not in size; and
 * on a long way it first draws back, so that halfway both ends are in sight and the reader sees
 * where the map is going rather than a blur of sea.
 */
export function between(from: View, to: View, t: number, size: Size): View {
  const k = easeOut(t);
  const zoomAt = (part: number) => from.zoom * (to.zoom / from.zoom) ** part;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const widest = (Math.min(size.width, size.height) * 0.8) / Math.max(distance, 1e-9);
  const dip = Math.min(1, widest / zoomAt(0.5));
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    zoom: zoomAt(k) * dip ** Math.sin(Math.PI * k),
  };
}

/** The place whose dot is nearest a point on the screen, within `radius` pixels, if any. */
export function nearest(
  spots: readonly Spot[],
  view: View,
  size: Size,
  at: readonly [number, number],
  radius: number,
): Spot | null {
  let found: Spot | null = null;
  let best = radius * radius;
  for (const spot of spots) {
    const [x, y] = toScreen(view, size, spot.at);
    const distance = (x - at[0]) ** 2 + (y - at[1]) ** 2;
    // Of two at the same distance (one place shown at another's point), the more named.
    if (distance < best || (distance === best && found !== null && spot.verses > found.verses)) {
      best = distance;
      found = spot;
    }
  }
  return found;
}

/** The sizes the names are written at, in pixels. */
export const LABEL_SIZE = 12;
export const STRONG_LABEL_SIZE = 13.5;

/** About how wide a name is written: the map does not measure text, it estimates it. */
function labelWidth(name: string, size: number): number {
  return name.length * size * 0.56 + 2;
}

/**
 * The names to write, by importance: the places pinned (picked, or pointed at), then those in
 * the chapter, then the most named. Each goes to the right of its dot, or else to the left, and only where it does not
 * run into a name already written, so the map writes more names the closer it is.
 */
export function placeLabels(
  spots: readonly Spot[],
  view: View,
  size: Size,
  marked: ReadonlySet<string>,
  pinned: ReadonlySet<string> = new Set(),
): Label[] {
  const rank = (spot: Spot) => (pinned.has(spot.id) ? 2 : marked.has(spot.id) ? 1 : 0);
  const order = spots
    .filter((spot) => inSight(view, size, spot.at))
    .sort((a, b) => rank(b) - rank(a) || b.verses - a.verses);
  const taken: [number, number, number, number][] = [];
  const free = (box: [number, number, number, number]) =>
    taken.every(
      ([left, top, right, bottom]) =>
        box[2] <= left || box[0] >= right || box[3] <= top || box[1] >= bottom,
    );
  const labels: Label[] = [];
  for (const spot of order) {
    const strong = rank(spot) > 0;
    const textSize = strong ? STRONG_LABEL_SIZE : LABEL_SIZE;
    const width = labelWidth(spot.name, textSize);
    const gap = strong ? 9 : 6;
    const [x, y] = toScreen(view, size, spot.at);
    const top = y - textSize * 0.62;
    const bottom = y + textSize * 0.62;
    const right: [number, number, number, number] = [x + gap - 2, top, x + gap + width + 2, bottom];
    const left: [number, number, number, number] = [x - gap - width - 2, top, x - gap + 2, bottom];
    // A name that would leave the pane on the right goes on the left first.
    const prefer = right[2] > size.width ? [left, right] : [right, left];
    const box = prefer.find((candidate) => free(candidate));
    if (box === undefined) continue;
    taken.push(box);
    const onLeft = box === left;
    labels.push({
      id: spot.id,
      name: spot.name,
      x: onLeft ? x - gap : x + gap,
      y,
      left: onLeft,
      strong,
    });
  }
  return labels;
}

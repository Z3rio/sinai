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
  /** Which of two places of one name in the chapter this is. */
  about?: string;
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

/** Room left around the whole map at the farthest out, in pixels. */
const SHEET_MARGIN = 20;

/** The farthest out the map goes: the whole cut in sight, a little room around it. */
export function minZoom(map: Lands, size: Size): number {
  const room = (length: number) => Math.max(1, length - SHEET_MARGIN * 2);
  return Math.min(room(size.width) / map.width, room(size.height) / map.height);
}

/** How many degrees of longitude the pane shows across. */
export function degreesAcross(map: Lands, view: View, size: Size): number {
  return size.width / (view.zoom * map.xScale);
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

/** A box on the screen: left, top, right, bottom. */
type Box = [number, number, number, number];

/** The room names take on the screen, so that no name is written over another. */
class Room {
  private readonly taken: Box[] = [];

  free(box: Box): boolean {
    return this.taken.every(
      ([left, top, right, bottom]) =>
        box[2] <= left || box[0] >= right || box[3] <= top || box[1] >= bottom,
    );
  }

  take(box: Box): void {
    this.taken.push(box);
  }
}

/** Writes the names of some places where there is room, in the order given. */
function writePlaces(
  order: readonly Spot[],
  strong: (spot: Spot) => boolean,
  view: View,
  size: Size,
  room: Room,
): Label[] {
  const labels: Label[] = [];
  for (const spot of order) {
    const isStrong = strong(spot);
    const textSize = isStrong ? STRONG_LABEL_SIZE : LABEL_SIZE;
    const width = labelWidth(spot.name, textSize);
    const gap = isStrong ? 9 : 6;
    const [x, y] = toScreen(view, size, spot.at);
    const top = y - textSize * 0.62;
    const bottom = y + textSize * 0.62;
    const right: Box = [x + gap - 2, top, x + gap + width + 2, bottom];
    const left: Box = [x - gap - width - 2, top, x - gap + 2, bottom];
    // A name that would leave the pane on the right goes on the left first.
    const prefer = right[2] > size.width ? [left, right] : [right, left];
    const box = prefer.find((candidate) => room.free(candidate));
    if (box === undefined) continue;
    room.take(box);
    const onLeft = box === left;
    labels.push({
      id: spot.id,
      name: spot.name,
      x: onLeft ? x - gap : x + gap,
      y,
      left: onLeft,
      strong: isStrong,
    });
  }
  return labels;
}

/** The places in sight, by importance: pinned, then in the chapter, then the most named. */
function placeOrder(
  spots: readonly Spot[],
  view: View,
  size: Size,
  marked: ReadonlySet<string>,
  pinned: ReadonlySet<string>,
): { order: Spot[]; strong: (spot: Spot) => boolean } {
  const rank = (spot: Spot) => (pinned.has(spot.id) ? 2 : marked.has(spot.id) ? 1 : 0);
  const order = spots
    .filter((spot) => inSight(view, size, spot.at))
    .sort((a, b) => rank(b) - rank(a) || b.verses - a.verses);
  return { order, strong: (spot) => rank(spot) > 0 };
}

/**
 * The names to write, by importance: the places pinned (picked, or pointed at), then those in
 * the chapter, then the most named. Each goes to the right of its dot, or else to the left, and
 * only where it does not run into a name already written, so the map writes more names the
 * closer it is.
 */
export function placeLabels(
  spots: readonly Spot[],
  view: View,
  size: Size,
  marked: ReadonlySet<string>,
  pinned: ReadonlySet<string> = new Set(),
): Label[] {
  const { order, strong } = placeOrder(spots, view, size, marked, pinned);
  return writePlaces(order, strong, view, size, new Room());
}

/*
 * Today's world, for orientation: the names of today's countries and seas, written quietly
 * behind the places. Countries and seas are named while the map shows a wide stretch, and fade
 * as it comes close, where the places take over; the two small lakes of the land of Israel are
 * named the other way round.
 */

/** A name of today's world, to write on the map. */
export interface Today {
  name: string;
  /** Where the name is centred, in map units. */
  at: [number, number];
  kind: "country" | "sea" | "lake";
  /** The order to write them in where they would collide: lower first. */
  rank: number;
}

/** A name of today's world as written, in screen units, centred on `x` and `y`. */
export interface TodayLabel {
  name: string;
  kind: Today["kind"];
  x: number;
  y: number;
  /** How strongly it is written, 0 to 1, by how close the map is. */
  opacity: number;
}

/** Today's seas and the lakes of the land of Israel, where their names are written. */
export const SEAS: readonly {
  name: string;
  longitude: number;
  latitude: number;
  kind: "sea" | "lake";
}[] = [
  { name: "Mediterranean Sea", longitude: 18.6, latitude: 34.1, kind: "sea" },
  { name: "Black Sea", longitude: 34.6, latitude: 43.2, kind: "sea" },
  { name: "Aegean Sea", longitude: 25.1, latitude: 39.1, kind: "sea" },
  { name: "Red Sea", longitude: 38.6, latitude: 20.9, kind: "sea" },
  { name: "Persian Gulf", longitude: 50.9, latitude: 27.3, kind: "sea" },
  { name: "Caspian Sea", longitude: 50.9, latitude: 41.6, kind: "sea" },
  { name: "Dead Sea", longitude: 35.48, latitude: 31.27, kind: "lake" },
  { name: "Sea of Galilee", longitude: 35.59, latitude: 32.735, kind: "lake" },
];

/** Every name of today's world the map has, countries first, by rank. */
export function todayNames(map: Lands): Today[] {
  const countries: Today[] = map.countries.map((country) => ({
    name: country.name,
    at: [country.x, country.y],
    kind: "country",
    rank: country.rank,
  }));
  const seas: Today[] = SEAS.map((sea) => ({
    name: sea.name,
    at: project(map, sea.longitude, sea.latitude),
    kind: sea.kind,
    // Seas are written after the largest countries and before the small ones.
    rank: sea.kind === "sea" ? 2.6 : 1,
  }));
  return [...countries, ...seas].sort((a, b) => a.rank - b.rank);
}

/** 0 at `from` and below, 1 at `to` and above (or the other way round), smoothly between. */
export function fade(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The degrees across over which countries and seas fade out as the map comes closer. */
export const TODAY_FADE: readonly [number, number] = [4, 8];

/** How strongly a kind of name is written when the pane shows `across` degrees. */
export function todayOpacity(kind: Today["kind"], across: number): number {
  const [near, far] = TODAY_FADE;
  return kind === "lake" ? 1 - fade(across, 5, 9) : fade(across, near, far);
}

/** The sizes today's names are written at, in pixels. */
export const COUNTRY_SIZE = 10;
export const SEA_SIZE = 11;

/** About how wide a name of today is written: countries in spaced capitals, seas lightly spaced. */
function todayWidth(today: Pick<Today, "name" | "kind">): number {
  return today.kind === "country"
    ? today.name.length * COUNTRY_SIZE * 0.84
    : today.name.length * SEA_SIZE * 0.6;
}

/** Where else a name of today may go when its own place is taken: a little to a side, or a line
 * or two up or down, in pixels. */
const TODAY_SHIFTS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -14],
  [0, 14],
  [-28, 0],
  [28, 0],
  [0, -28],
  [0, 28],
];

/** The largest countries (by Natural Earth's rank) are named before all but the strong places. */
const MAJOR_COUNTRY = 3;

/** How many places' dots a name of today may lie over: more, and it gives way to them. */
const TODAY_OVER_DOTS = 2;

/**
 * Writes names of today's world where there is room, in the order given: within the map and
 * the pane, clear of every name already written, and over no more than a couple of dots.
 */
function writeToday(
  names: readonly Today[],
  across: number,
  view: View,
  size: Size,
  room: Room,
  sheet: Box,
  dots: readonly (readonly [number, number])[],
): TodayLabel[] {
  const within: Box = [
    Math.max(0, sheet[0]),
    Math.max(0, sheet[1]),
    Math.min(size.width, sheet[2]),
    Math.min(size.height, sheet[3]),
  ];
  const over = (box: Box) =>
    dots.filter(([x, y]) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]).length;
  const labels: TodayLabel[] = [];
  for (const today of names) {
    const opacity = todayOpacity(today.kind, across);
    if (opacity < 0.02) continue;
    const [x, y] = toScreen(view, size, today.at);
    const half = todayWidth(today) / 2 + 4;
    const height = (today.kind === "country" ? COUNTRY_SIZE : SEA_SIZE) * 0.75 + 3;
    // A country's name may move a line or two to find room; a sea's stays on its water.
    const shifts = today.kind === "country" ? TODAY_SHIFTS : TODAY_SHIFTS.slice(0, 1);
    for (const [dx, dy] of shifts) {
      const box: Box = [x + dx - half, y + dy - height, x + dx + half, y + dy + height];
      // Written whole within the map and the pane, or not at all.
      if (box[0] < within[0] || box[2] > within[2] || box[1] < within[1] || box[3] > within[3]) {
        continue;
      }
      // A lake's shores are lined with places; its name is written over them, in the water.
      if (!room.free(box) || (today.kind !== "lake" && over(box) > TODAY_OVER_DOTS)) continue;
      room.take(box);
      labels.push({ name: today.name, kind: today.kind, x: x + dx, y: y + dy, opacity });
      break;
    }
  }
  return labels;
}

/** The names written on the map: the places', and today's world's. */
export interface Names {
  places: Label[];
  today: TodayLabel[];
}

/**
 * Every name to write on the map, none over another. The chapter's places and the one pinned
 * come first; then, while the map shows a wide stretch, the largest of today's countries, and
 * close in the Dead Sea and the Sea of Galilee, so the reader can tell where the lands are now;
 * then the other places by how often they are named; then the seas and the smaller countries
 * where there is room. A name of today also
 * gives way where the places' dots crowd. Countries are left out unless `countries` is set.
 */
export function mapNames(
  spots: readonly Spot[],
  names: readonly Today[],
  map: Lands,
  view: View,
  size: Size,
  marked: ReadonlySet<string>,
  pinned: ReadonlySet<string> = new Set(),
  countries = true,
): Names {
  const room = new Room();
  const across = degreesAcross(map, view, size);
  const { order, strong } = placeOrder(spots, view, size, marked, pinned);
  const sheet: Box = [
    ...toScreen(view, size, [0, 0]),
    ...toScreen(view, size, [map.width, map.height]),
  ];
  const dots = order.map((spot) => toScreen(view, size, spot.at));
  const shown = names.filter((today) => countries || today.kind !== "country");
  const major = (today: Today) =>
    (today.kind === "lake" || (today.kind === "country" && today.rank <= MAJOR_COUNTRY)) &&
    todayOpacity(today.kind, across) >= 0.5;
  const strongPlaces = writePlaces(order.filter(strong), strong, view, size, room);
  const majorToday = writeToday(shown.filter(major), across, view, size, room, sheet, dots);
  const otherPlaces = writePlaces(
    order.filter((spot) => !strong(spot)),
    strong,
    view,
    size,
    room,
  );
  const otherToday = writeToday(
    shown.filter((today) => !major(today)),
    across,
    view,
    size,
    room,
    sheet,
    dots,
  );
  return { places: [...strongPlaces, ...otherPlaces], today: [...majorToday, ...otherToday] };
}

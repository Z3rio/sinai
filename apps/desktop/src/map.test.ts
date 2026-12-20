import { describe, expect, it } from "vitest";
import { type Lands, project } from "./components/BibleMap";
import lands from "./content/bible-lands.json";
import {
  between,
  clampView,
  degreesAcross,
  fade,
  frameBounds,
  framePlaces,
  inSight,
  LAND_OF_ISRAEL,
  type Label,
  MAX_ZOOM,
  mapNames,
  minZoom,
  nearest,
  panBy,
  placeLabels,
  reframe,
  type Spot,
  spotsOn,
  todayNames,
  todayOpacity,
  toMap,
  toScreen,
  type View,
  zoomAt,
} from "./map";
import type { MapPlace } from "./types";

const map = lands as Lands;
const size = { width: 800, height: 600 };

const place = (
  id: string,
  longitude: number,
  latitude: number,
  verses = 1,
  near = false,
): MapPlace => ({ id, name: id, longitude, latitude, verses, near });

const jerusalem = place("Jerusalem", 35.23, 31.78, 800);
const bethlehem = place("Bethlehem", 35.2, 31.7, 41);
const bethany = place("Bethany", 35.26, 31.77, 11);
const capernaum = place("Capernaum", 35.57, 32.88, 16);
const rome = place("Rome", 12.48, 41.89, 9);
const malta = place("Malta", 14.4, 35.9, 1);
const tarshish = place("Tarshish", -6.9, 37.3, 25);
const sheba = place("Sheba", 44.2, 15.3, 8);
const india = place("India", 67.4, 24.0, 2);

const [jerusalemSpot, bethlehemSpot, bethanySpot, capernaumSpot, romeSpot, maltaSpot] = spotsOn(
  map,
  [jerusalem, bethlehem, bethany, capernaum, rome, malta],
) as [Spot, Spot, Spot, Spot, Spot, Spot];

/** Whether two names written on the map run into each other, by the estimate the map uses. */
function overlap(a: Label, b: Label, size: number): boolean {
  const width = (label: Label) => label.name.length * size * 0.56;
  const span = (label: Label) =>
    label.left ? [label.x - width(label), label.x] : [label.x, label.x + width(label)];
  const [a0, a1] = span(a) as [number, number];
  const [b0, b1] = span(b) as [number, number];
  return a0 < b1 && b0 < a1 && Math.abs(a.y - b.y) < size;
}

describe("the map's view", () => {
  it("draws only the places inside the map's cut, where they fall on it", () => {
    // The cut reaches Spain, which Paul hoped to see (Rom 15:24), and Sheba; not India.
    const spots = spotsOn(map, [jerusalem, tarshish, sheba, india]);
    expect(spots.map((spot) => spot.id)).toEqual(["Jerusalem", "Tarshish", "Sheba"]);
    const [x, y] = spots[0]?.at ?? [0, 0];
    expect(x).toBeCloseTo((35.23 - map.west) * map.xScale);
    expect(y).toBeCloseTo((map.north - 31.78) * map.scale);
  });

  it("keeps within the map: never past its edge, never farther out than the whole of it", () => {
    const out = clampView(map, size, { x: -500, y: -500, zoom: 0.01 });
    expect(out.zoom).toBeCloseTo(minZoom(map, size));
    // At the farthest out the whole map is in sight, in the middle, with room around it.
    const [left, top] = toScreen(out, size, [0, 0]);
    const [right, bottom] = toScreen(out, size, [map.width, map.height]);
    expect(left).toBeGreaterThanOrEqual(19.9);
    expect(right).toBeLessThanOrEqual(size.width - 19.9);
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(size.height);
    expect(left + right).toBeCloseTo(size.width);
    expect(top + bottom).toBeCloseTo(size.height);
    expect(degreesAcross(map, out, size)).toBeGreaterThan(70);
    expect(clampView(map, size, { x: 300, y: 300, zoom: 10_000 }).zoom).toBe(MAX_ZOOM);

    const close = clampView(map, size, { x: map.width + 100, y: 250, zoom: 10 });
    expect(toScreen(close, size, [map.width, 0])[0]).toBeCloseTo(size.width);
  });

  it("zooms about the pointer, leaving the point under it where it was", () => {
    const view: View = { x: 400, y: 250, zoom: 4 };
    const at: [number, number] = [620, 140];
    const under = toMap(view, size, at);
    const zoomed = zoomAt(view, size, 2.5, at);
    expect(zoomed.zoom).toBe(10);
    const after = toScreen(zoomed, size, under);
    expect(after[0]).toBeCloseTo(at[0]);
    expect(after[1]).toBeCloseTo(at[1]);
  });

  it("pans the way the hand moves the map", () => {
    const view: View = { x: 400, y: 250, zoom: 4 };
    const moved = panBy(view, 40, -20);
    expect(moved.x).toBeCloseTo(390);
    expect(moved.y).toBeCloseTo(255);
  });

  it("opens on the land of Israel, Jerusalem and Capernaum in sight and Rome not", () => {
    const view = frameBounds(map, size, LAND_OF_ISRAEL);
    expect(inSight(view, size, jerusalemSpot.at)).toBe(true);
    expect(inSight(view, size, capernaumSpot.at)).toBe(true);
    expect(inSight(view, size, romeSpot.at)).toBe(false);
  });

  it("glides from one view to another, zooming evenly in scale", () => {
    const from: View = { x: 100, y: 100, zoom: 2 };
    const to: View = { x: 110, y: 105, zoom: 32 };
    expect(between(from, to, 0, size)).toEqual(from);
    expect(between(from, to, 1, size)).toEqual(to);
    expect(between(from, to, 2, size)).toEqual(to);
    const halfway = between(from, to, 0.5, size);
    expect(halfway.x).toBeGreaterThan(105);
    expect(halfway.zoom).toBeGreaterThan(8);
  });

  it("draws back on a long way, so that halfway both ends are in sight", () => {
    const israel = frameBounds(map, size, LAND_OF_ISRAEL);
    const atRome: View = { ...israel, x: romeSpot.at[0], y: romeSpot.at[1] };
    const end = between(israel, atRome, 1, size);
    expect(end.zoom).toBeCloseTo(israel.zoom);
    // The eased halfway point, where the draw back is deepest.
    const t = 1 - 0.5 ** (1 / 4);
    const halfway = between(israel, atRome, t, size);
    expect(halfway.zoom).toBeLessThan(israel.zoom / 4);
    expect(inSight(halfway, size, [israel.x, israel.y])).toBe(true);
    expect(inSight(halfway, size, romeSpot.at)).toBe(true);
  });
});

describe("following the chapter", () => {
  const israel = frameBounds(map, size, LAND_OF_ISRAEL);

  it("stays where it is while the chapter's places are all in sight", () => {
    expect(reframe(map, size, israel, [jerusalemSpot, bethanySpot])).toBeNull();
    expect(reframe(map, size, israel, [])).toBeNull();
  });

  it("goes to them when they are not, never closer than it was", () => {
    const moved = reframe(map, size, israel, [romeSpot, maltaSpot]);
    expect(moved).not.toBeNull();
    if (moved === null) return;
    expect(moved.zoom).toBeLessThanOrEqual(israel.zoom);
    expect(inSight(moved, size, romeSpot.at)).toBe(true);
    expect(inSight(moved, size, maltaSpot.at)).toBe(true);
  });

  it("pans without zooming when they fit at the zoom it is at", () => {
    const elsewhere: View = { ...israel, x: israel.x - 200 };
    const moved = reframe(map, size, elsewhere, [bethlehemSpot]);
    expect(moved?.zoom).toBeCloseTo(israel.zoom);
    expect(moved && inSight(moved, size, bethlehemSpot.at)).toBe(true);
  });

  it("frames a single place with a few degrees around it, and nothing as the land of Israel", () => {
    const one = framePlaces(map, size, [bethlehemSpot]);
    const across = size.width / one.zoom / map.xScale;
    expect(across).toBeGreaterThan(2);
    expect(framePlaces(map, size, [])).toEqual(israel);
  });
});

describe("names on the map", () => {
  const israel = frameBounds(map, size, LAND_OF_ISRAEL);
  const crowd = spotsOn(map, [jerusalem, bethany, bethlehem, capernaum]);

  it("writes the most named first and leaves out a name that would run into it", () => {
    const labels = placeLabels(crowd, israel, size, new Set());
    expect(labels[0]?.id).toBe("Jerusalem");
    for (const [index, a] of labels.entries()) {
      for (const b of labels.slice(index + 1)) expect(overlap(a, b, 12)).toBe(false);
    }

    // Three places a tenth of a degree apart, north to south: far out, one dot's name goes to
    // the right, the next to the left, and there is no room for the third; closer in, all three.
    const row = spotsOn(map, [
      place("Gibeah", 35.2, 31.9, 40),
      place("Ramah", 35.2, 31.8, 30),
      place("Nob", 35.2, 31.7, 5),
    ]);
    const far = placeLabels(row, { ...israel, zoom: minZoom(map, size) }, size, new Set());
    expect(far.map((label) => [label.id, label.left])).toEqual([
      ["Gibeah", false],
      ["Ramah", true],
    ]);
    const closer = placeLabels(row, israel, size, new Set());
    expect(closer.map((label) => label.id)).toEqual(["Gibeah", "Ramah", "Nob"]);
  });

  it("writes the chapter's places, and the one picked, before the most named", () => {
    const labels = placeLabels(crowd, israel, size, new Set(["Bethany"]), new Set(["Bethlehem"]));
    expect(labels[0]).toMatchObject({ id: "Bethlehem", strong: true });
    expect(labels[1]).toMatchObject({ id: "Bethany", strong: true });
    expect(labels.find((label) => label.id === "Capernaum")?.strong).toBe(false);
  });

  it("writes nothing for places out of sight, and turns a name left at the pane's right edge", () => {
    expect(placeLabels([romeSpot], israel, size, new Set())).toEqual([]);
    const atRight: View = {
      ...israel,
      x: jerusalemSpot.at[0] - (size.width / 2 - 10) / israel.zoom,
    };
    const [label] = placeLabels([jerusalemSpot], atRight, size, new Set());
    expect(label?.left).toBe(true);
  });

  it("finds the place under the pointer, within reach", () => {
    const [x, y] = toScreen(israel, size, capernaumSpot.at);
    expect(nearest(crowd, israel, size, [x + 3, y - 2], 10)?.id).toBe("Capernaum");
    expect(nearest(crowd, israel, size, [x + 40, y], 10)).toBeNull();
  });
});

describe("today's world", () => {
  const names = todayNames(map);
  const israel = frameBounds(map, size, LAND_OF_ISRAEL);
  const far = clampView(map, size, { x: map.width / 2, y: map.height / 2, zoom: 0 });
  // Paul's journeys, from Rome to Antioch: about eighteen degrees across.
  const [actsX, actsY] = project(map, 25, 37);
  const acts: View = { x: actsX, y: actsY, zoom: size.width / (18 * map.xScale) };
  const today = (view: View) => mapNames([], names, map, view, size, new Set()).today;

  it("knows today's countries and seas, the largest first", () => {
    const named = names.map((today) => today.name);
    for (const name of ["Israel", "Palestine", "Jordan", "Egypt", "Turkey", "Greece", "Italy"]) {
      expect(named).toContain(name);
    }
    expect(named).toContain("Mediterranean Sea");
    expect(named).not.toContain("Vatican");
    expect(named.indexOf("Egypt")).toBeLessThan(named.indexOf("Lebanon"));
  });

  it("fades countries and seas out as the map comes close, and the lakes in", () => {
    expect(fade(2, 4, 8)).toBe(0);
    expect(fade(10, 4, 8)).toBe(1);
    expect(fade(6, 4, 8)).toBeCloseTo(0.5);
    expect(todayOpacity("country", 20)).toBe(1);
    expect(todayOpacity("country", 2.5)).toBe(0);
    expect(todayOpacity("lake", 2.5)).toBe(1);
    expect(todayOpacity("lake", 20)).toBe(0);

    const wide = today(acts);
    expect(wide.some((label) => label.name === "Greece")).toBe(true);
    expect(wide.some((label) => label.name === "Dead Sea")).toBe(false);
    const close = today(israel);
    expect(close.some((label) => label.kind === "country")).toBe(false);
    expect(close.some((label) => label.name === "Dead Sea")).toBe(true);
  });

  it("leaves out the countries when they are turned off", () => {
    const off = mapNames([], names, map, acts, size, new Set(), new Set(), false).today;
    expect(off.some((label) => label.kind === "country")).toBe(false);
    expect(off.some((label) => label.kind === "sea")).toBe(true);
  });

  it("gives way to the chapter's places, and makes the most named give way to a large country", () => {
    const greece = today(acts).find((label) => label.name === "Greece");
    expect(greece).toBeDefined();
    if (greece === undefined) return;
    // A place whose name is written across where Greece's goes, and two more above and below it.
    const at = (dy: number) => toMap(acts, size, [greece.x - 30, greece.y + dy]);
    const crowd = [-28, -14, 0, 14, 28].map(
      (dy, index): Spot => ({ ...place(`Place ${index}`, 0, 0, 500), at: at(dy) }),
    );
    const marked = new Set(crowd.map((spot) => spot.id));
    const strong = mapNames(crowd, names, map, acts, size, marked);
    expect(strong.today.some((label) => label.name === "Greece")).toBe(false);
    expect(strong.places).toHaveLength(5);
    // Named often but not in the chapter, they give way: Greece is written, and some of them not.
    const plain = mapNames(crowd, names, map, acts, size, new Set());
    expect(plain.today.some((label) => label.name === "Greece")).toBe(true);
    expect(plain.places.length).toBeLessThan(5);
  });

  it("writes no two of today's names over each other, and none past the pane's edge", () => {
    const labels = today(far);
    expect(labels.length).toBeGreaterThan(5);
    for (const label of labels) {
      expect(label.x).toBeGreaterThan(0);
      expect(label.x).toBeLessThan(size.width);
    }
    for (const [index, a] of labels.entries()) {
      for (const b of labels.slice(index + 1)) {
        expect(Math.abs(a.x - b.x) > 20 || Math.abs(a.y - b.y) > 8).toBe(true);
      }
    }
  });
});

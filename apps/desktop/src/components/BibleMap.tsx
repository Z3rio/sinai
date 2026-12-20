import { useEffect, useState } from "react";

/** The Bible lands, cut from Natural Earth by `bible build-map`: path data in map units. */
export interface Lands {
  west: number;
  east: number;
  south: number;
  north: number;
  /** Map units to a degree of latitude, and to a degree of longitude. */
  scale: number;
  xScale: number;
  width: number;
  height: number;
  land: string;
  lakes: string;
  rivers: string;
  /** Today's borders on land, drawn only as a guide. */
  borders: string;
  /** Today's countries, where Natural Earth writes their names, in map units. */
  countries: { name: string; x: number; y: number; rank: number }[];
}

/** How many degrees of longitude the small map shows across. */
const ACROSS = 7;
/** Its width to its height. */
const ASPECT = 2;

let lands: Promise<Lands> | null = null;

/** The map's shapes, loaded the first time a map is drawn and kept. */
export function loadLands(): Promise<Lands> {
  lands ??= import("../content/bible-lands.json").then((module) => module.default as Lands);
  return lands;
}

/** Where a point in degrees falls on the map. */
export function project(map: Lands, longitude: number, latitude: number): [number, number] {
  return [(longitude - map.west) * map.xScale, (map.north - latitude) * map.scale];
}

/** The part of the map to show around a point, kept inside the map. */
export function around(map: Lands, x: number, y: number): [number, number, number, number] {
  const width = ACROSS * map.xScale;
  const height = width / ASPECT;
  const left = Math.max(0, Math.min(x - width / 2, map.width - width));
  const top = Math.max(0, Math.min(y - height / 2, map.height - height));
  return [left, top, width, height];
}

/**
 * A small map of the lands around a place, with the place marked. Drawn from shapes in the app,
 * so it needs no network. It leaves out today's borders: at this size they would only clutter.
 */
export function BibleMap({
  longitude,
  latitude,
  label,
}: {
  longitude: number;
  latitude: number;
  label: string;
}) {
  const [map, setMap] = useState<Lands | null>(null);
  useEffect(() => {
    let current = true;
    void loadLands().then((loaded) => {
      if (current) setMap(loaded);
    });
    return () => {
      current = false;
    };
  }, []);

  if (map === null) return <div className="name-map" aria-hidden="true" />;
  const [x, y] = project(map, longitude, latitude);
  const view = around(map, x, y);
  // A dot of the same size on the screen whatever part of the map is shown.
  const unit = view[2] / 300;
  return (
    <svg
      className="name-map"
      viewBox={view.join(" ")}
      role="img"
      aria-label={`Map: ${label}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <rect className="name-map-sea" x={0} y={0} width={map.width} height={map.height} />
      <path className="name-map-land" d={map.land} />
      <path className="name-map-water" d={map.lakes} />
      <path className="name-map-river" d={map.rivers} />
      <circle className="name-map-halo" cx={x} cy={y} r={unit * 9} />
      <circle className="name-map-point" cx={x} cy={y} r={unit * 4} />
    </svg>
  );
}

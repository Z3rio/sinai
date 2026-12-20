//! Cuts the small map of the Bible lands out of Natural Earth's land, lakes and rivers.
//!
//! The map is drawn once, at build time: the shapes are read from Natural Earth's shapefiles,
//! cut to a box around the lands of the Bible (Rome to Persia, Egypt to Asia Minor), projected,
//! simplified and written as SVG path data. The app draws them itself, in its own colours, with
//! no tiles and no network. Only physical layers are used: modern borders are needless here and
//! disputed. The coastlines and lakes are today's, which is fine for a map that shows where a
//! place was.
//!
//! Made with Natural Earth (public domain).

use std::collections::HashMap;
use std::fmt::Write as _;

use crate::Error;

/// The box the map covers, in degrees.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Bounds {
    /// Western edge (longitude).
    pub west: f64,
    /// Eastern edge (longitude).
    pub east: f64,
    /// Southern edge (latitude).
    pub south: f64,
    /// Northern edge (latitude).
    pub north: f64,
}

/// The Bible lands: Rome to Persia, Egypt to Asia Minor.
pub const BIBLE_LANDS: Bounds = Bounds {
    west: 10.0,
    east: 55.0,
    south: 20.0,
    north: 45.0,
};

/// Map units for one degree of latitude.
pub const SCALE: f64 = 20.0;

/// How far, in map units, a simplified line may stray from the coast it follows.
const TOLERANCE: f64 = 0.25;

/// A point in degrees: longitude, latitude.
pub type Degrees = (f64, f64);

/// One shape read from a shapefile: the rings of a polygon or the parts of a line.
#[derive(Debug, Clone, PartialEq)]
pub struct Shape {
    /// Each ring or part as a run of points.
    pub parts: Vec<Vec<Degrees>>,
}

/// Reads the polygons or lines of a shapefile's `.shp`. Shapes of other kinds (points) and
/// empty shapes come back with no parts, so the shapes still line up with the `.dbf` records.
pub fn read_shapes(bytes: &[u8]) -> Result<Vec<Shape>, Error> {
    let damaged = |what: &str| Error::Damaged(format!("shapefile: {what}"));
    let little = |at: usize| -> Option<i32> {
        Some(i32::from_le_bytes(bytes.get(at..at + 4)?.try_into().ok()?))
    };
    let big = |at: usize| -> Option<i32> {
        Some(i32::from_be_bytes(bytes.get(at..at + 4)?.try_into().ok()?))
    };
    let float = |at: usize| -> Option<f64> {
        Some(f64::from_le_bytes(bytes.get(at..at + 8)?.try_into().ok()?))
    };
    if big(0) != Some(9994) {
        return Err(damaged("not a shapefile"));
    }
    let mut shapes = Vec::new();
    let mut at = 100;
    while at + 8 <= bytes.len() {
        let length = big(at + 4).ok_or_else(|| damaged("record header"))?;
        let length = usize::try_from(length).map_err(|_| damaged("record length"))? * 2;
        let content = at + 8;
        at = content + length;
        let kind = little(content).ok_or_else(|| damaged("record"))?;
        // 3 is a line, 5 a polygon; the M and Z kinds (23, 25, 13, 15) start the same way.
        if !matches!(kind, 3 | 5 | 13 | 15 | 23 | 25) {
            shapes.push(Shape { parts: Vec::new() });
            continue;
        }
        let count = |offset: usize| -> Result<usize, Error> {
            let value = little(content + offset).ok_or_else(|| damaged("record"))?;
            usize::try_from(value).map_err(|_| damaged("a negative count"))
        };
        let parts = count(36)?;
        let points = count(40)?;
        let starts = (0..parts)
            .map(|part| count(44 + part * 4))
            .collect::<Result<Vec<_>, _>>()?;
        let first_point = content + 44 + parts * 4;
        let mut shape = Shape { parts: Vec::new() };
        for (index, start) in starts.iter().enumerate() {
            let end = starts.get(index + 1).copied().unwrap_or(points);
            if *start > end || end > points {
                return Err(damaged("a part runs past its points"));
            }
            let run = (*start..end)
                .map(|point| {
                    let offset = first_point + point * 16;
                    Some((float(offset)?, float(offset + 8)?))
                })
                .collect::<Option<Vec<_>>>()
                .ok_or_else(|| damaged("points run past the end"))?;
            shape.parts.push(run);
        }
        shapes.push(shape);
    }
    Ok(shapes)
}

/// Reads the records of a shapefile's `.dbf`: each record's fields by name, as trimmed text.
pub fn read_records(bytes: &[u8]) -> Result<Vec<HashMap<String, String>>, Error> {
    let damaged = || Error::Damaged("shapefile attributes".into());
    let word = |at: usize| -> Option<usize> {
        Some(usize::from(u16::from_le_bytes(
            bytes.get(at..at + 2)?.try_into().ok()?,
        )))
    };
    let count = bytes
        .get(4..8)
        .and_then(|four| four.try_into().ok())
        .map(u32::from_le_bytes)
        .and_then(|count| usize::try_from(count).ok())
        .ok_or_else(damaged)?;
    let header = word(8).ok_or_else(damaged)?;
    let size = word(10).ok_or_else(damaged)?;
    let mut fields = Vec::new();
    let mut at = 32;
    while bytes.get(at).is_some_and(|&byte| byte != 0x0d) {
        let descriptor = bytes.get(at..at + 32).ok_or_else(damaged)?;
        let name: String = descriptor[..11]
            .iter()
            .take_while(|&&byte| byte != 0)
            .map(|&byte| char::from(byte))
            .collect();
        fields.push((name, usize::from(descriptor[16])));
        at += 32;
    }
    let mut records = Vec::with_capacity(count);
    for index in 0..count {
        let start = header + index * size;
        let record = bytes.get(start..start + size).ok_or_else(damaged)?;
        let mut values = HashMap::new();
        let mut offset = 1;
        for (name, length) in &fields {
            let value = record.get(offset..offset + length).ok_or_else(damaged)?;
            values.insert(
                name.clone(),
                // Padded with spaces or with NULs, depending on the file.
                String::from_utf8_lossy(value)
                    .trim_matches(|c: char| c == '\0' || c.is_whitespace())
                    .to_owned(),
            );
            offset += length;
        }
        records.push(values);
    }
    Ok(records)
}

/// Cuts a closed ring to the box, keeping what lies inside (Sutherland and Hodgman's way). A
/// ring that leaves the box comes back running along the box's edge where it was cut.
pub fn clip_ring(ring: &[Degrees], bounds: Bounds) -> Vec<Degrees> {
    type Inside = fn(Degrees, Bounds) -> bool;
    type Cross = fn(Degrees, Degrees, Bounds) -> Degrees;
    let edges: [(Inside, Cross); 4] = [
        (|p, b| p.0 >= b.west, |a, c, b| at_longitude(a, c, b.west)),
        (|p, b| p.0 <= b.east, |a, c, b| at_longitude(a, c, b.east)),
        (|p, b| p.1 >= b.south, |a, c, b| at_latitude(a, c, b.south)),
        (|p, b| p.1 <= b.north, |a, c, b| at_latitude(a, c, b.north)),
    ];
    let mut points: Vec<Degrees> = ring.to_vec();
    if points.first() == points.last() {
        points.pop();
    }
    for (inside, cross) in edges {
        let Some(&last) = points.last() else {
            return Vec::new();
        };
        let mut kept = Vec::with_capacity(points.len());
        let mut previous = last;
        for &point in &points {
            match (inside(previous, bounds), inside(point, bounds)) {
                (true, true) => kept.push(point),
                (true, false) => kept.push(cross(previous, point, bounds)),
                (false, true) => {
                    kept.push(cross(previous, point, bounds));
                    kept.push(point);
                }
                (false, false) => {}
            }
            previous = point;
        }
        points = kept;
    }
    points
}

fn at_longitude(a: Degrees, b: Degrees, longitude: f64) -> Degrees {
    let t = (longitude - a.0) / (b.0 - a.0);
    (longitude, a.1 + t * (b.1 - a.1))
}

fn at_latitude(a: Degrees, b: Degrees, latitude: f64) -> Degrees {
    let t = (latitude - a.1) / (b.1 - a.1);
    (a.0 + t * (b.0 - a.0), latitude)
}

/// Cuts a line to the box. A line that leaves and comes back becomes several lines.
pub fn clip_line(line: &[Degrees], bounds: Bounds) -> Vec<Vec<Degrees>> {
    let mut lines = Vec::new();
    let mut current: Vec<Degrees> = Vec::new();
    for pair in line.windows(2) {
        let (a, b) = (pair[0], pair[1]);
        if let Some((from, to)) = clip_segment(a, b, bounds) {
            if current.last() != Some(&from) {
                if current.len() > 1 {
                    lines.push(std::mem::take(&mut current));
                }
                current.clear();
                current.push(from);
            }
            current.push(to);
            if to != b {
                lines.push(std::mem::take(&mut current));
            }
        } else {
            if current.len() > 1 {
                lines.push(std::mem::take(&mut current));
            }
            current.clear();
        }
    }
    if current.len() > 1 {
        lines.push(current);
    }
    lines
}

/// The part of a segment inside the box (Liang and Barsky's way), if any.
fn clip_segment(a: Degrees, b: Degrees, bounds: Bounds) -> Option<(Degrees, Degrees)> {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let mut low: f64 = 0.0;
    let mut high: f64 = 1.0;
    for (p, q) in [
        (-dx, a.0 - bounds.west),
        (dx, bounds.east - a.0),
        (-dy, a.1 - bounds.south),
        (dy, bounds.north - a.1),
    ] {
        if p.abs() < f64::EPSILON {
            if q < 0.0 {
                return None;
            }
        } else {
            let t = q / p;
            if p < 0.0 {
                low = low.max(t);
            } else {
                high = high.min(t);
            }
        }
    }
    if low > high {
        return None;
    }
    let point = |t: f64| (a.0 + t * dx, a.1 + t * dy);
    Some((
        if low <= 0.0 { a } else { point(low) },
        if high >= 1.0 { b } else { point(high) },
    ))
}

/// Drops points that a line can do without and stay within `tolerance` of where it was
/// (Ramer, Douglas and Peucker's way). The first and last points are always kept.
pub fn simplify(points: &[(f64, f64)], tolerance: f64) -> Vec<(f64, f64)> {
    if points.len() < 3 {
        return points.to_vec();
    }
    let mut keep = vec![false; points.len()];
    keep[0] = true;
    keep[points.len() - 1] = true;
    let mut stack = vec![(0, points.len() - 1)];
    while let Some((first, last)) = stack.pop() {
        let (a, b) = (points[first], points[last]);
        let mut farthest = (0.0, first);
        for (index, &point) in points.iter().enumerate().take(last).skip(first + 1) {
            let distance = distance_to_segment(point, a, b);
            if distance > farthest.0 {
                farthest = (distance, index);
            }
        }
        if farthest.0 > tolerance {
            keep[farthest.1] = true;
            stack.push((first, farthest.1));
            stack.push((farthest.1, last));
        }
    }
    points
        .iter()
        .zip(keep)
        .filter_map(|(point, kept)| kept.then_some(*point))
        .collect()
}

fn distance_to_segment(point: (f64, f64), start: (f64, f64), end: (f64, f64)) -> f64 {
    let (dx, dy) = (end.0 - start.0, end.1 - start.1);
    let length = dx * dx + dy * dy;
    let along = if length < f64::EPSILON {
        0.0
    } else {
        (((point.0 - start.0) * dx + (point.1 - start.1) * dy) / length).clamp(0.0, 1.0)
    };
    let (x, y) = (start.0 + along * dx, start.1 + along * dy);
    ((point.0 - x).powi(2) + (point.1 - y).powi(2)).sqrt()
}

/// How a point in degrees becomes a point on the map: an equirectangular projection true to
/// scale at the box's middle latitude, north up, the box's north-west corner at 0, 0.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Projection {
    /// The box.
    pub bounds: Bounds,
    /// Map units for one degree of latitude.
    pub scale: f64,
}

impl Projection {
    /// Map units for one degree of longitude.
    pub fn x_scale(&self) -> f64 {
        let middle = f64::midpoint(self.bounds.south, self.bounds.north);
        self.scale * middle.to_radians().cos()
    }

    /// The map point of a point in degrees.
    pub fn project(&self, (longitude, latitude): Degrees) -> (f64, f64) {
        (
            (longitude - self.bounds.west) * self.x_scale(),
            (self.bounds.north - latitude) * self.scale,
        )
    }

    /// The width and height of the whole map.
    pub fn size(&self) -> (f64, f64) {
        self.project((self.bounds.east, self.bounds.south))
    }
}

/// Writes runs of map points as SVG path data, each point to a tenth of a unit, every point after
/// a run's first relative to the one before. Closed runs end with `z`.
pub fn path_data(runs: &[Vec<(f64, f64)>], closed: bool) -> String {
    #[allow(
        clippy::cast_possible_truncation,
        reason = "map units are a few hundred at most"
    )]
    let tenths = |value: f64| (value * 10.0).round() as i64;
    let number = |tenths: i64| {
        let sign = if tenths < 0 { "-" } else { "" };
        let (whole, part) = (tenths.abs() / 10, tenths.abs() % 10);
        if part == 0 {
            format!("{sign}{whole}")
        } else {
            format!("{sign}{whole}.{part}")
        }
    };
    let mut data = String::new();
    for run in runs {
        let mut points: Vec<(i64, i64)> =
            run.iter().map(|&(x, y)| (tenths(x), tenths(y))).collect();
        points.dedup();
        if points.len() < 2 {
            continue;
        }
        let mut previous = points[0];
        let _ = write!(data, "M{} {}", number(previous.0), number(previous.1));
        for (index, &(x, y)) in points.iter().enumerate().skip(1) {
            let (dx, dy) = (x - previous.0, y - previous.1);
            let separator = if index == 1 {
                "l"
            } else if dx < 0 {
                ""
            } else {
                " "
            };
            let y_separator = if dy < 0 { "" } else { " " };
            let _ = write!(data, "{separator}{}{y_separator}{}", number(dx), number(dy));
            previous = (x, y);
        }
        if closed {
            data.push('z');
        }
    }
    data
}

/// The map, ready to write: its box and size, and path data for each layer.
#[derive(Debug, Clone, PartialEq)]
pub struct Map {
    /// How degrees became map units.
    pub projection: Projection,
    /// Land, to fill.
    pub land: String,
    /// Lakes, to fill like the sea.
    pub lakes: String,
    /// Rivers, to stroke.
    pub rivers: String,
}

impl Map {
    /// The map as JSON, for the app to import.
    pub fn to_json(&self) -> String {
        let (width, height) = self.projection.size();
        let bounds = self.projection.bounds;
        let quoted = |text: &str| serde_json::Value::from(text).to_string();
        format!(
            concat!(
                "{{\n",
                "  \"source\": \"Made with Natural Earth (public domain), cut to the Bible lands by `bible build-map`.\",\n",
                "  \"west\": {},\n",
                "  \"east\": {},\n",
                "  \"south\": {},\n",
                "  \"north\": {},\n",
                "  \"scale\": {},\n",
                "  \"xScale\": {:.6},\n",
                "  \"width\": {:.1},\n",
                "  \"height\": {:.1},\n",
                "  \"land\": {},\n",
                "  \"lakes\": {},\n",
                "  \"rivers\": {}\n",
                "}}\n"
            ),
            bounds.west,
            bounds.east,
            bounds.south,
            bounds.north,
            self.projection.scale,
            self.projection.x_scale(),
            width,
            height,
            quoted(&self.land),
            quoted(&self.lakes),
            quoted(&self.rivers),
        )
    }
}

/// Natural Earth's three layers, each a shapefile's `.shp` and `.dbf`.
pub struct Layers<'a> {
    /// `ne_10m_land`.
    pub land: (&'a [u8], &'a [u8]),
    /// `ne_10m_lakes`.
    pub lakes: (&'a [u8], &'a [u8]),
    /// `ne_10m_rivers_lake_centerlines`.
    pub rivers: (&'a [u8], &'a [u8]),
}

/// Rivers smaller than this rank (Natural Earth's `scalerank`, 0 for the greatest) are left out.
const SMALLEST_RIVER: f64 = 9.0;

/// Cuts, projects and simplifies the layers.
pub fn cut(layers: &Layers<'_>, bounds: Bounds) -> Result<Map, Error> {
    let projection = Projection {
        bounds,
        scale: SCALE,
    };
    let areas = |shapes: Vec<Shape>, keep: &dyn Fn(usize) -> bool| -> Vec<Vec<(f64, f64)>> {
        let mut runs = Vec::new();
        for (index, shape) in shapes.into_iter().enumerate() {
            if !keep(index) {
                continue;
            }
            for ring in shape.parts {
                let clipped = clip_ring(&ring, bounds);
                if clipped.len() < 3 {
                    continue;
                }
                let projected: Vec<(f64, f64)> =
                    clipped.iter().map(|&p| projection.project(p)).collect();
                let mut closed = projected.clone();
                closed.push(projected[0]);
                let simplified = simplify(&closed, TOLERANCE);
                // Islands and lakes too small to see in a card are left out.
                if simplified.len() >= 4 && extent(&simplified) >= 0.8 {
                    runs.push(simplified);
                }
            }
        }
        runs
    };

    let land = areas(read_shapes(layers.land.0)?, &|_| true);

    let lake_records = read_records(layers.lakes.1)?;
    let lakes = areas(read_shapes(layers.lakes.0)?, &|index| {
        // Reservoirs behind modern dams are left out.
        lake_records
            .get(index)
            .and_then(|record| record.get("featurecla"))
            .is_some_and(|class| !class.contains("Reservoir"))
    });

    let river_records = read_records(layers.rivers.1)?;
    let mut rivers = Vec::new();
    for (index, shape) in read_shapes(layers.rivers.0)?.into_iter().enumerate() {
        let Some(record) = river_records.get(index) else {
            continue;
        };
        // Written as a decimal number ("6.000000") in some editions of the file.
        let rank: f64 = record
            .get("scalerank")
            .and_then(|rank| rank.parse().ok())
            .unwrap_or(f64::MAX);
        let class = record.get("featurecla").map_or("", String::as_str);
        let name = record.get("name").map_or("", String::as_str);
        // Lines through lakes and modern canals are not rivers to draw.
        if rank > SMALLEST_RIVER || class != "River" || name.contains("Canal") {
            continue;
        }
        for part in shape.parts {
            for line in clip_line(&part, bounds) {
                let projected: Vec<(f64, f64)> =
                    line.iter().map(|&p| projection.project(p)).collect();
                let simplified = simplify(&projected, TOLERANCE);
                if extent(&simplified) >= 1.0 {
                    rivers.push(simplified);
                }
            }
        }
    }

    Ok(Map {
        projection,
        land: path_data(&land, true),
        lakes: path_data(&lakes, true),
        rivers: path_data(&rivers, false),
    })
}

/// The larger side of the box around some points.
fn extent(points: &[(f64, f64)]) -> f64 {
    let (mut west, mut east, mut north, mut south) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
    for &(x, y) in points {
        west = west.min(x);
        east = east.max(x);
        north = north.min(y);
        south = south.max(y);
    }
    (east - west).max(south - north)
}

#[cfg(test)]
mod tests {
    use super::*;

    const BOX: Bounds = Bounds {
        west: 0.0,
        east: 10.0,
        south: 0.0,
        north: 10.0,
    };

    #[test]
    fn a_ring_is_cut_to_the_box() {
        // A square reaching out past the east edge.
        let ring = [(5.0, 2.0), (15.0, 2.0), (15.0, 8.0), (5.0, 8.0), (5.0, 2.0)];
        let clipped = clip_ring(&ring, BOX);
        assert_eq!(clipped, [(5.0, 2.0), (10.0, 2.0), (10.0, 8.0), (5.0, 8.0)]);
        // One wholly outside is gone.
        let outside = [(20.0, 20.0), (30.0, 20.0), (30.0, 30.0)];
        assert!(clip_ring(&outside, BOX).is_empty());
    }

    #[test]
    fn a_line_that_leaves_the_box_and_comes_back_is_two_lines() {
        let line = [(2.0, 5.0), (12.0, 5.0), (12.0, 7.0), (2.0, 7.0)];
        let lines = clip_line(&line, BOX);
        assert_eq!(
            lines,
            [vec![(2.0, 5.0), (10.0, 5.0)], vec![(10.0, 7.0), (2.0, 7.0)]]
        );
        assert!(clip_line(&[(20.0, 1.0), (30.0, 1.0)], BOX).is_empty());
    }

    #[test]
    fn points_a_line_can_do_without_are_dropped() {
        let wobbly = [
            (0.0, 0.0),
            (1.0, 0.05),
            (2.0, -0.05),
            (3.0, 2.0),
            (4.0, 0.0),
        ];
        assert_eq!(
            simplify(&wobbly, 0.25),
            [(0.0, 0.0), (2.0, -0.05), (3.0, 2.0), (4.0, 0.0)]
        );
        assert_eq!(simplify(&wobbly, 5.0), [(0.0, 0.0), (4.0, 0.0)]);
    }

    #[test]
    fn the_projection_puts_the_north_west_corner_at_the_origin() {
        let projection = Projection {
            bounds: BIBLE_LANDS,
            scale: SCALE,
        };
        assert_eq!(projection.project((10.0, 45.0)), (0.0, 0.0));
        let (x, y) = projection.project((35.2, 31.8));
        assert!((x - 25.2 * projection.x_scale()).abs() < 1e-9);
        assert!((y - 13.2 * SCALE).abs() < 1e-9);
        let (width, height) = projection.size();
        assert!((height - 500.0).abs() < 1e-9 && width > 700.0 && width < 800.0);
    }

    #[test]
    fn path_data_is_short_and_relative() {
        let runs = vec![vec![(1.0, 2.0), (3.5, 2.0), (3.5, 0.04), (1.0, 2.0)]];
        assert_eq!(path_data(&runs, true), "M1 2l2.5 0 0-2-2.5 2z");
        assert_eq!(path_data(&[vec![(1.0, 1.0)]], false), "");
    }

    #[test]
    fn shapes_and_records_are_read_from_their_files() {
        // A shapefile with one line of two points, and a table with one field.
        let mut shp = vec![0u8; 100];
        shp[..4].copy_from_slice(&9994i32.to_be_bytes());
        let mut content = Vec::new();
        content.extend(3i32.to_le_bytes());
        content.extend([0u8; 32]);
        content.extend(1i32.to_le_bytes());
        content.extend(2i32.to_le_bytes());
        content.extend(0i32.to_le_bytes());
        for value in [35.5, 32.0, 35.6, 31.5] {
            content.extend(f64::to_le_bytes(value));
        }
        shp.extend(1i32.to_be_bytes());
        shp.extend(i32::try_from(content.len() / 2).unwrap().to_be_bytes());
        shp.extend(content);
        let shapes = read_shapes(&shp).unwrap();
        assert_eq!(shapes[0].parts, [vec![(35.5, 32.0), (35.6, 31.5)]]);
        assert!(read_shapes(&[0; 100]).is_err());

        let mut dbf = vec![0u8; 32];
        dbf[4..8].copy_from_slice(&1u32.to_le_bytes());
        dbf[8..10].copy_from_slice(&65u16.to_le_bytes());
        dbf[10..12].copy_from_slice(&8u16.to_le_bytes());
        let mut field = [0u8; 32];
        field[..4].copy_from_slice(b"name");
        field[11] = b'C';
        field[16] = 7;
        dbf.extend(field);
        dbf.push(0x0d);
        dbf.extend(b" Jordan\0");
        let records = read_records(&dbf).unwrap();
        assert_eq!(records[0]["name"], "Jordan");
    }
}

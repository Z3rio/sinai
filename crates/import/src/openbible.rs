//! Reads OpenBible.info's Bible Geocoding Data (`ancient.jsonl`): every place in the Bible, the
//! modern sites it has been identified with, and a point for each.
//!
//! Only points are read. The data also links to shapes drawn from OpenStreetMap, which are under
//! another licence (`ODbL`), and to photographs; neither is used.
//!
//! Bible Geocoding Data by OpenBible.info, CC BY 4.0.

use bible_core::study::Reference;
use serde_json::Value;

use crate::{Error, sword};

/// A place in the Bible and where it most likely was.
#[derive(Debug, Clone, PartialEq)]
pub struct Site {
    /// The name OpenBible.info gives it, such as `Bethel 1`.
    pub name: String,
    /// The unique names STEP Bible's TIPNR gives it, where OpenBible.info links them.
    pub tipnr: Vec<String>,
    /// The likeliest identification's point, as longitude and latitude, if it has one.
    pub point: Option<(f64, f64)>,
    /// The likeliest identification, such as "Tel Avdon", when it is a modern place.
    pub identification: Option<String>,
    /// The verses that name it.
    pub verses: Vec<Reference>,
}

/// Reads `ancient.jsonl`, one place a line.
pub fn parse(text: &str) -> Result<Vec<Site>, Error> {
    let mut sites = Vec::new();
    for (number, line) in text.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        let record: Value = serde_json::from_str(line).map_err(|error| {
            Error::Damaged(format!("ancient.jsonl line {}: {error}", number + 1))
        })?;
        // The file starts with a comment line, which is not a place.
        let Some(name) = record.get("friendly_id").and_then(Value::as_str) else {
            continue;
        };
        let tipnr = record
            .get("linked_data")
            .and_then(Value::as_object)
            .map(|linked| {
                linked
                    .values()
                    .filter_map(|link| link.get("id")?.as_str())
                    .filter(|id| id.contains('@'))
                    .map(str::to_owned)
                    .collect()
            })
            .unwrap_or_default();
        let best = record
            .get("identifications")
            .and_then(Value::as_array)
            .and_then(|all| all.first());
        let point = best
            .and_then(|best| best.get("resolutions")?.as_array())
            .and_then(|resolutions| {
                resolutions
                    .iter()
                    .find_map(|resolution| lonlat(resolution.get("lonlat")?.as_str()?))
            });
        let identification = best
            .filter(|best| best.get("id_source").and_then(Value::as_str) == Some("modern"))
            .and_then(|best| best.get("description")?.as_str())
            .map(strip_tags)
            .filter(|text| !text.is_empty());
        let verses = record
            .get("verses")
            .and_then(Value::as_array)
            .map(|verses| {
                verses
                    .iter()
                    .filter_map(|verse| osis_reference(verse.get("osis")?.as_str()?))
                    .collect()
            })
            .unwrap_or_default();
        sites.push(Site {
            name: name.to_owned(),
            tipnr,
            point,
            identification,
            verses,
        });
    }
    Ok(sites)
}

/// An OSIS reference such as `2Kgs.5.12` (or the first verse of `Gen.1.27-Gen.1.30`).
pub fn osis_reference(text: &str) -> Option<Reference> {
    let first = text.split('-').next()?;
    let mut parts = first.split('.');
    let book = parts.next()?;
    let chapter = parts.next()?.parse().ok()?;
    let verse = parts.next()?.parse().ok()?;
    let &(_, code) = sword::BOOKS.iter().find(|(osis, _)| *osis == book)?;
    Some(Reference {
        book: code.to_owned(),
        chapter,
        verse,
    })
}

/// `"35.161916,33.047692"` as longitude and latitude.
fn lonlat(text: &str) -> Option<(f64, f64)> {
    let (longitude, latitude) = text.split_once(',')?;
    let longitude: f64 = longitude.trim().parse().ok()?;
    let latitude: f64 = latitude.trim().parse().ok()?;
    (longitude.is_finite() && latitude.is_finite()).then_some((longitude, latitude))
}

fn strip_tags(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut inside = false;
    for c in text.chars() {
        match c {
            '<' => inside = true,
            '>' => inside = false,
            _ if !inside => plain.push(c),
            _ => {}
        }
    }
    plain.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_place_has_its_likeliest_point_and_links() {
        let text = concat!(
            r#"{"comment":"Bible Geocoding Data"}"#,
            "\n",
            r#"{"friendly_id":"Abdon","id":"a1","linked_data":{"s1":{"id":"Abdon@Jos.21.30"},"s2":{"id":"Q1"}},"#,
            r#""identifications":[{"id_source":"modern","description":"<modern id=\"m2\">Tel Avdon</modern>","#,
            r#""resolutions":[{"lonlat":"35.161916,33.047692"}]},{"resolutions":[{"lonlat":"1,2"}]}],"#,
            r#""verses":[{"osis":"Josh.21.30"},{"osis":"1Chr.6.74"}]}"#,
            "\n",
            r#"{"friendly_id":"Unknown","id":"a2","identifications":[]}"#,
            "\n",
        );
        let sites = parse(text).unwrap();
        assert_eq!(sites.len(), 2);
        assert_eq!(sites[0].name, "Abdon");
        assert_eq!(sites[0].tipnr, ["Abdon@Jos.21.30"]);
        assert_eq!(sites[0].point, Some((35.161_916, 33.047_692)));
        assert_eq!(sites[0].identification.as_deref(), Some("Tel Avdon"));
        assert_eq!(sites[0].verses.len(), 2);
        assert_eq!(sites[0].verses[1].book, "1CH");
        assert_eq!(sites[1].point, None);
        assert_eq!(
            osis_reference("Gen.1.27-Gen.1.30").map(|at| (at.chapter, at.verse)),
            Some((1, 27))
        );
        assert!(parse("{not json").is_err());
    }
}

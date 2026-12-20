# People and places, prepared

The people and places the Bible names, joined from four sources and written as plain
tab-separated files, so a change shows up line by line in a diff. `pnpm modules` builds the
app's people and places module (`people-places.sqlite`) from these files alone; the sources are
needed only to prepare them again, with `pnpm prepare:people-places`
(see [`data/sources/STUDY-DATA.md`](../../sources/STUDY-DATA.md) for fetching them).

| File          | One line for each                                                         |
| ------------- | ------------------------------------------------------------------------- |
| `people.tsv`  | person: id, name, summary, father, mother, siblings, partners, children, meaning, description |
| `places.tsv`  | place: id, name, summary, longitude, latitude, near, site, meaning, description |
| `mentions.tsv`| person or place and Strong's number: the verses that name them by it      |

Ids are STEP Bible's unique names (`Joseph@Gen.30.24-Rev`). Lists inside a field are separated
by spaces; a tab, a line break or a backslash in a text is written `\t`, `\n` or `\\`. Verses are
written `GEN.30.24`, with USFM book codes.

## Sources and licences

- **Who, where and in which verses:** data created by STEP Bible (www.STEPBible.org) based on
  work at Tyndale House Cambridge: TIPNR, _Translators Individualised Proper Names with all
  References_. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Where a place is:** _Bible Geocoding Data_ by [OpenBible.info](https://www.openbible.info/geo/),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Points only; the shapes taken from
  OpenStreetMap are not used.
- **Descriptions:** _Easton's Bible Dictionary_ (1897), public domain, from the CrossWire Bible
  Society's SWORD module.
- **What a name means:** _Hitchcock's Bible Names Dictionary_ (1869), public domain, from the
  CrossWire Bible Society's SWORD module.

## How the data was changed

These files are not TIPNR or the Geocoding Data as published. To make them:

- Only people and places are kept: TIPNR's other names, its groups ("Total", "Group",
  "Mentioned" forms) and its AI-written articles (`@Brief`, `@Short`, `@Article`) are left out,
  as are references outside the canon the app reads (the Septuagint's extra verses).
- Each person keeps name, STEP Bible's one-line summary, family and the verses that name them,
  by Strong's number. A verse number 0 (a psalm's title) is read as verse 1.
- Each place gets one point from OpenBible.info: the first resolution of its most likely
  identification. A place with no known site is shown at a place nearby, and says so.
- Easton's entry for a name shared by several people is split into its numbered parts, and each
  part given to the person whose verses it cites; shortened at a sentence to about 640 letters.
- Hitchcock's meaning is given to every person and place of that name.

The tool that does this is `bible prepare-people-places` (`crates/import/src/people_places.rs`).

When `pnpm modules` builds the module from these files (`bible build-study`), it also gives each
mention the word the King James Version names them by in that verse, read from the KJV module it
has just built. That is what lets the app find the names in translations without Strong's
numbers; it is not kept in these files, being the KJV's text rather than anything prepared.

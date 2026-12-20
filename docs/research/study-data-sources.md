# Data sources for commentaries, people and places

Research for two features on the roadmap: a commentary that follows the verse being read, and
people and places that can be tapped in the text. Checked on 20 December 2026 against the
publishers' own pages, CrossWire's module configuration files, the datasets' repositories and
their licence files. No data files were downloaded: only pages, CrossWire's `.conf` files, GitHub
file listings, and the first few kilobytes of TIPNR and the Hitchcock CSV as samples.

Sinai's code is GPL-3.0-or-later (`Cargo.toml`, `LICENSE`).

## Recommendation in short

| Feature                                 | Use                                                                                       | Licence       |
| --------------------------------------- | ----------------------------------------------------------------------------------------- | ------------- |
| Commentary                              | CrossWire **MHCC** (Matthew Henry's Concise) first, then **JFB** (Jamieson-Fausset-Brown) | Public domain |
| Cross-references (later)                | OpenBible.info cross-references (TSK plus votes)                                          | CC BY 4.0     |
| Who is this person, which place is this | STEPBible **TIPNR**                                                                       | CC BY 4.0     |
| Where is it (coordinates)               | OpenBible.info **Bible Geocoding Data** (`ancient.jsonl`, `modern.jsonl`)                 | CC BY 4.0     |
| Description of a person or place        | CrossWire **Easton** dictionary                                                           | Public domain |
| Meaning of the name                     | CrossWire **Hitchcock** dictionary                                                        | Public domain |
| Offline map                             | **Natural Earth** 10m land, lakes, rivers, cut to the Bible lands                         | Public domain |
| Linking a word in the text to a person  | Strong's numbers already in the bundled KJV, matched with TIPNR's verse lists             | (no new data) |

Leave out for now: Theographic (CC BY-SA, overlaps TIPNR and OpenBible), John Gill (no open
structured edition), any Swedish commentary (none exists in an open structured form).

## Commentaries

### CrossWire SWORD commentary modules

Downloads come from CrossWire's package folder,
`https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/<Module>.zip` (sizes from
[the directory listing](https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/)). The
module facts below are from each module's configuration file at
`https://www.crosswire.org/ftpmirror/pub/sword/raw/mods.d/<module>.conf` and its
[ModInfo page](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=MHCC).

| Module   | Work                                                                   | Zip    | Installed | Driver               | Markup | Versification               | Licence (`DistributionLicense`)                          |
| -------- | ---------------------------------------------------------------------- | ------ | --------- | -------------------- | ------ | --------------------------- | -------------------------------------------------------- |
| `MHCC`   | Matthew Henry's Concise Commentary, whole Bible                        | 1.7 MB | 2.03 MB¹  | zCom                 | OSIS   | KJV                         | Public Domain ("Public Domain--Copy Freely." in `About`) |
| `JFB`    | Jamieson, Fausset, Brown, _Commentary Critical and Explanatory_ (1871) | 5.4 MB | 5.74 MB¹  | zCom4                | OSIS   | KJV                         | Public Domain                                            |
| `Clarke` | Adam Clarke, _Commentary and critical notes_                           | 8.2 MB | 8.9 MB    | zCom                 | OSIS   | KJV                         | Public Domain (source: Wikisource, rebuilt 2021)         |
| `Barnes` | Barnes' Notes, **New Testament only**                                  | 5.5 MB | 6.1 MB    | zCom, chapter blocks | ThML   | not stated (KJV by default) | Public Domain                                            |
| `Wesley` | John Wesley's Notes on the Bible                                       | 2.7 MB | 3.2 MB    | zCom4                | OSIS   | KJV                         | Public Domain                                            |
| `MHC`    | Matthew Henry's Complete Commentary                                    | 14 MB  | 15.6 MB   | zCom4                | OSIS   | KJV                         | Public Domain                                            |
| `TSK`    | Treasury of Scripture Knowledge (cross-references)                     | 2.5 MB | 2.9 MB    | zCom                 | ThML   | not stated                  | Public Domain                                            |

¹ The `.conf` files of MHCC and JFB both say `InstallSize=440861`, evidently stale; the sizes
shown are from the ModInfo pages.

**John Gill** is not in CrossWire's repository (`gill.conf` does not exist there). The editions
found are SwordSearcher's and Bible-Discovery's own formats, behind their apps. The text is
public domain, but there is no open, verse-keyed edition to take. Skip it.

Public domain means no conditions. A credit line ("Matthew Henry's Concise Commentary, public
domain, from the CrossWire Bible Society") is courtesy, not a requirement.

**Fit.** MHCC is short and covers every book, so it suits a pane beside the text; JFB is the
best-regarded of the free critical commentaries and also covers every book. Both are OSIS,
which the importer already parses for Bibles. Clarke and Wesley can follow with no extra work
once one zCom module works. Barnes and TSK need a ThML parser too, so they come later.

### How a commentary module differs from the Bible modules the importer reads

The importer (`crates/import/src/sword.rs`) reads zText. A zCom module is the same storage:
in SWORD's source `zCom` is built on the same `zVerse` class as `zText`
([zcom.cpp](https://crosswire.org/svn/sword/trunk/src/modules/comments/zcom/zcom.cpp)), with
the same three files per testament (`ot.bzs`, `ot.bzv`, `ot.bzz`) and one index slot per place in
the versification ([zverse.cpp](https://crosswire.org/svn/sword/trunk/src/modules/common/zverse.cpp)).
CrossWire does not document the format apart from the source code
([wiki](https://wiki.crosswire.org/File_Formats)). Differences that matter:

1. **No verse marks in the text.** The Bible importer counts verses from the chapter and verse
   marks inside the OSIS. A commentary entry has none, so a slot's verse comes only from its
   position. The importer needs the KJV versification table (books, chapter count, verses per
   chapter, plus the testament, book and chapter heading slots) to turn a slot number into a
   verse.
2. **Linked entries.** An entry covering several verses is stored once; the following verses'
   index records are copies of the first record (`doLinkEntry` copies the 10-byte record). The
   current `read_testament` decodes each slot on its own and would repeat the text for every
   verse. It needs to return the (block, offset, size) triple, so consecutive equal triples
   become one entry over a verse range.
3. **zCom4** (JFB, Wesley, MHC) has 12-byte index records, the size being 4 bytes instead of 2
   ([zverse4.cpp](https://crosswire.org/svn/sword/trunk/src/modules/common/zverse4.cpp)). The
   current reader assumes 10.
4. **Markup.** MHCC, JFB, Clarke, Wesley: OSIS. Barnes, TSK: ThML (HTML-like), a second parser.
   Scripture references inside the text are marked (`OSISScripref` filter), so they can become
   links.
5. **Rawcom** (uncompressed, `.vss` index plus `.txt`) is not used by any module above.

The versification of all of them is KJV, the same as the bundled KJV. Swedish 1917 is NRSVA
(its `.conf`); following the verse in Swedish needs a mapping table for the few places the two
differ. STEPBible's TVTMS (CC BY 4.0, in the same
[repository](https://github.com/STEPBible/STEPBible-Data)) is that table.

### Cross-references: OpenBible.info instead of TSK

[OpenBible.info cross-references](https://www.openbible.info/labs/cross-references/): about
340,000 references, "Most of the data comes from the public-domain Treasury of Scripture
Knowledge", with reader votes to rank them. One file,
`https://a.openbible.info/data/cross-references.zip`, about 2 MB. Licence, on that page:
"Unless otherwise indicated, all content is licensed under a Creative Commons Attribution
License" (CC BY 4.0). The file format and versification are not stated on the page; check after
download. Better than the TSK module: plain data, ranked, no ThML parsing.

### Swedish

No public-domain Swedish commentary exists in a structured, verse-keyed form. CrossWire's
commentary list has none in Swedish
([list](https://www.crosswire.org/sword/modules/ModDisp.jsp?modType=Commentaries)). The one
Swedish study aid is **`Swe1917Of`**, "Ordförklaringar och sakupplysningar" (word explanations
and notes of fact from the 1917 Bible): a zLD dictionary, version 1.1, Public Domain, zip 60 KB,
installed 77 KB. How its entries are keyed (by word or by reference) is not stated; it would
show after download. P. P. Waldenström's annotated New Testament (1883–1894) is public domain
but was not found digitised as text.

## People and places

### STEPBible TIPNR (identity, verse links, Strong's numbers)

- **File:** `Proper Nouns/TIPNR - Translators Individualised Proper Names with all References - STEPBible.org CC BY.txt`
  in [STEPBible/STEPBible-Data](https://github.com/STEPBible/STEPBible-Data), 8.2 MB
  (8,202,454 bytes), one file, no archive. Pin to commit `be4191f0082aeedddb0eff0c02c966292b2bd641`
  (24 Oct 2026):
  `https://raw.githubusercontent.com/STEPBible/STEPBible-Data/be4191f0082aeedddb0eff0c02c966292b2bd641/Proper%20Nouns/TIPNR%20-%20Translators%20Individualised%20Proper%20Names%20with%20all%20References%20-%20STEPBible.org%20CC%20BY.txt`
- **Format:** tab-separated text. Records start with `$`; sub-records are lines starting with
  `–`. Sections for PERSON, PLACE, PLACE+PERSON, OTHER. A person has a unique name such as
  `Aaron@Exo.4.14-Heb=H0175`, a one-line description, parents, siblings, partners, offspring,
  tribe, then one line per Hebrew or Greek form with its Strong's number and every reference
  (`Exo.4.14; Exo.4.27; …`, with `a`/`b` when a name appears twice in a verse), then
  `@Briefest=`, `@Brief=`, `@Short=` and `@Article=` descriptions. A place has its OpenBible
  name and a Google Maps link instead of family.
- **Keyed by:** Strong's number plus verse. References follow the ESV "(+ differences in KJV &
  NIV)" (file header); the ESV and KJV number verses the same almost everywhere. Strong's
  numbers are zero-padded and "disambiguated" (`H6019G` for one Amram); dropping the trailing
  letter and the zeros gives the plain number the module stores (`H6019`).
- **Licence:** README: "STEPBible Data Repository **CC BY 4.0**". File header: "Data created
  by www.STEPBible.org based on work at Tyndale House Cambridge (CC BY 4.0)".
- **Requires:** credit 'to "STEP Bible" linked to www.STEPBible.org' (README); record any
  changes made to the data and make them available; refer others to the repository as the
  source. The file header also asks "Please do not post copies of this data file elsewhere";
  the README allows a mirror kept up to date with a link back. So: do not commit the raw file to
  Sinai's repository; fetch it at a pinned commit, and commit only what is built from it.
- **Caution:** the README says the per-person descriptions are "created by Claude 3 AI". Use
  `@Brief` at most as a one-line subtitle, and say where it comes from; take the real
  description from Easton.
- **Fit:** the best backbone. It separates people who share a name (the many Josephs, Marys
  and Zechariahs), lists every verse each one appears in, and ties each to the Strong's number
  in the text.

### OpenBible.info Bible Geocoding Data (coordinates)

- **Repository:** [openbibleinfo/Bible-Geocoding-Data](https://github.com/openbibleinfo/Bible-Geocoding-Data),
  last changed 1 Nov 2021, commit `7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f`. Files needed, from
  `https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f/data/`:
  `ancient.jsonl` (11.6 MB), `modern.jsonl` (3.2 MB), `source.jsonl` (0.2 MB).
  Not needed: `image.jsonl` (1.5 MB), the `geometry/` folder (over 1,000 GeoJSON files, over
  30 MB), `thumbnails.zip` (about 180 MB, outside the repository).
- **Format:** JSON Lines. `ancient.jsonl`: each biblical place with its candidate
  identifications and confidence scores and its `verses` (OSIS and USX references, ESV
  versification, with `alternate_verses` where the KJV or another of ten translations differs).
  `modern.jsonl`: the modern sites, `lonlat` as "longitude,latitude" and `precision` in metres.
- **Licence:** README: "This data is licensed under a Creative Commons Attribution 4.0 license."
  It adds: "OpenStreetMap data is licensed under ODbL 1.0, which is similar to CC-BY-SA." Images
  vary, some copyrighted.
- **Requires:** credit to OpenBible.info with a link to CC BY 4.0, note of changes. Use only
  points (`lonlat`), not the OpenStreetMap-derived `precise` or `local` geometries, and no
  images, so nothing ODbL or copyrighted comes along.
- **Fit:** the best open place data, with honest uncertainty (several candidate sites, a
  confidence for each). TIPNR's places already carry the OpenBible name, so the two join by
  that name.
- The older 2007 tab-separated files on [openbible.info/geo](https://www.openbible.info/geo/)
  are superseded by the repository.

### Easton's Bible Dictionary (descriptions)

- **CrossWire `Easton`:** `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/Easton.zip`,
  1.4 MB, installed 1.6 MB. zLD driver (compressed dictionary), TEI markup, version 2.0.1, entries
  keyed by headword (Theographic counts 6,519 entries). `DistributionLicense=Public Domain`, `TextSource=CCEL`. The
  work is Easton's 1897 _Illustrated Bible Dictionary_, 3rd edition.
- **Alternative:** Theographic's `json/easton.json` (6.2 MB), already linked to people and
  places, but under CC BY-SA 4.0 (see below).
- **Fit:** good, human-written, public domain; it is 1897 scholarship, so show it as "Easton's
  Bible Dictionary (1897)", not as plain fact. Joined to TIPNR by name, with care where one
  headword covers several people (Easton numbers them: "Joseph 4").

### Hitchcock's Bible Names Dictionary (meanings)

- **CrossWire `Hitchcock`:** `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/Hitchcock.zip`,
  90 KB, installed 226 KB. zLD, TEI, version 2.0, `DistributionLicense=Public Domain`,
  `TextSource=CCEL`. Keyed by name; about 2,600 names (count from secondary listings), first
  published 1869.
- **Alternative:** `HitchcocksBibleNamesDictionary.csv` in
  [BradyStephenson/bible-data](https://github.com/BradyStephenson/bible-data), 82 KB, two
  columns `Name,Meaning` (for example `Aaron,a teacher; lofty; mountain of strength`). The
  repository is CC BY 4.0 (its `LICENSE`).
- **Fit:** the meanings are 19th-century etymologies, often guesses. Show them as "Hitchcock
  (1869)". The CrossWire module is preferred: public domain, and the same zLD reader then serves
  Easton, Smith and `Swe1917Of`.
- CCEL, the source of both, refused automated reading, so its own rights wording was not
  checked; CCEL's Easton info file says "Public Domain -- Copy Freely".

### Smith's Bible Dictionary (optional)

CrossWire `Smith`: `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/Smith.zip`,
1.2 MB, installed 3.5 MB, RawLD (uncompressed dictionary), ThML, Public Domain. Longer entries
than Easton, ThML instead of TEI. Not needed for the first version. (`ISBE` is 9.5 MB, the same
kind of thing at encyclopedia length.)

### Theographic Bible Metadata (considered, not recommended now)

- [robertrouse/theographic-bible-metadata](https://github.com/robertrouse/theographic-bible-metadata),
  commit `4886c5adb73e2237463cc35d3e97cb4a8614fabd` (28 Nov 2026). JSON per table in `json/`:
  `people.json` 5.1 MB, `places.json` 2.8 MB, `events.json` 2.0 MB, `easton.json` 6.2 MB,
  `verses.json` 37 MB, `geo/bible-places.geojson` 3.2 MB. 3,067 people, 1,298 places, 450
  events.
- **Keyed by:** verse record ids; each verse has an `osisRef` (`Gen.2.8`) and lists the people,
  places and events in it. KJV 1769 text. No Strong's numbers, so it says which people are in a
  verse but not which word is which person.
- **Licence:** README: "This work is free to use and copy under a Creative Commons
  Attribution-ShareAlike 4.0 International License"; `LICENSE` is CC-BY-SA-4.0. It asks users
  to "credit the original sources", listed in
  [docs/data-source-bibliography.md](https://github.com/robertrouse/theographic-bible-metadata/blob/master/docs/data-source-bibliography.md),
  which include TIPNR and OpenBible.
- **Why not now:** its people and places come largely from TIPNR and OpenBible, which are
  CC BY and word-level. Share-alike would make the built people-and-places data CC BY-SA too.
  That is allowed with a GPLv3 app (Creative Commons: "compatibility with the GPLv3 is one-way
  only", [page](https://creativecommons.org/share-your-work/licensing-considerations/compatible-licenses/)),
  but adds an obligation for little gain. Its events timeline and family trees are worth a
  second look when a timeline feature comes.

## Strong's numbers: linking word by word

The bundled eBible KJV (`data/sources/eng-kjv/usfm`) already carries Strong's numbers on the
words of all 66 canonical books, names included: `\w Beth-el|strong="H1008"\w*`,
`\w Abram|strong="H0087"\w*`, `\w Abraham|strong="H0085"\w*`. The Apocrypha books have none.
CrossWire's `KJV` module has the same (and morphology) but adds nothing for this, and its
`.conf` gives `DistributionLicense=GPL`.

So no new Bible is needed. For a word in a verse: take its Strong's number, look up TIPNR's
forms with that number whose references include this verse, and that is the person or place.
This beats spelling: KJV writes "Beth-el" where TIPNR writes "Bethel", one name can be many
people (Joseph is H3130 in 193 places and G2501 in 33, across several men), and a word such as
"Jesus" is once tagged with the pronoun's number (G0846) rather than the name's.

Swedish 1917 has no Strong's numbers. There the honest first step is a list of the people and
places in the verse (from TIPNR's references, mapped from KJV to NRSVA numbering), not tappable
words. Tapping in Swedish would need a Swedish spelling for each name, which no open source
gives.

## Offline map

[Natural Earth](https://www.naturalearthdata.com/), terms of use: "All versions of Natural Earth
raster + vector map data found on this website are in the public domain." and "Crediting the
authors is unnecessary" ([terms](https://www.naturalearthdata.com/about/terms-of-use/)).
Optional credit: "Made with Natural Earth."

From the [10m physical vectors](https://www.naturalearthdata.com/downloads/10m-physical-vectors/)
page (shapefiles in zip; unpacked sizes are not stated):

| File                         | URL                                                                                                                        | Zip     | Version |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------- | ------- |
| Land                         | `https://www.naturalearthdata.com/http//www.naturalearthdata.com/download/10m/physical/ne_10m_land.zip`                    | 3.12 MB | 5.1.1   |
| Lakes                        | `https://www.naturalearthdata.com/http//www.naturalearthdata.com/download/10m/physical/ne_10m_lakes.zip`                   | 2.24 MB | 5.0.0   |
| Rivers and lake centre lines | `https://www.naturalearthdata.com/http//www.naturalearthdata.com/download/10m/physical/ne_10m_rivers_lake_centerlines.zip` | 1.98 MB | 5.0.0   |

Cut once, at build time, to a box around the Bible lands (roughly 10°E to 55°E, 20°N to 45°N:
Rome to Persia, Egypt to Asia Minor), simplify, and ship the result as small GeoJSON or SVG
paths, likely a few hundred KB. Draw it ourselves in SVG with a dot at OpenBible's point; no
tiles, no map library needed. Use physical layers only: modern borders are needless and
contentious in this region. The coastlines and lakes are today's, not those of biblical times; fine
for a locator map.

## Licence obligations for the app

- **Public domain** (MHCC, JFB, Clarke, Wesley, Easton, Hitchcock, Smith, `Swe1917Of`, Natural
  Earth): nothing required. Credit them anyway in an About or Sources page.
- **CC BY 4.0** (TIPNR, OpenBible geocoding, OpenBible cross-references, the Hitchcock CSV if
  used): in the app, and in the repository's notices, give the title, the creator, a link to
  the licence, and say that the data was changed (Sinai rebuilds it into its own format). For
  STEPBible, credit "STEP Bible" linked to www.STEPBible.org. Suggested text:
  - "People and places: TIPNR, by STEP Bible (www.STEPBible.org), based on work at Tyndale House
    Cambridge. CC BY 4.0. Rearranged for Sinai."
  - "Place locations: Bible Geocoding Data, by OpenBible.info. CC BY 4.0. Rearranged for Sinai."
  - "Cross-references: OpenBible.info, from the Treasury of Scripture Knowledge. CC BY 4.0."
- **CC BY-SA 4.0** (only if Theographic is used): the same, and the data built from it must be
  offered under CC BY-SA 4.0 (or GPLv3, one way). Keep it in its own file so the rest stays CC BY.
- **Check before the App Store:** CC BY 4.0 forbids applying technological measures that
  restrict recipients' rights to the licensed material (section 2(a)(5)(C)). Read Creative
  Commons' guidance on app stores together with the GPL question the app already has there.

## Avoid

- **Copyrighted modules in CrossWire's repository**: `NETnotesfree` ("Copyrighted", Biblical
  Studies Press), `KingComments` ("Copyrighted; Free non-commercial distribution", which a GPL
  app cannot promise), Svenska Folkbibeln ("Copyrighted; Permission to distribute granted to
  CrossWire"). Being in CrossWire's repository is not permission for Sinai.
- **Scraping study sites** (StudyLight, Bible Study Tools, Bible Hub, CCEL's HTML): their
  editions carry their own terms, and CCEL refuses automated access.
- **Matching names by spelling alone** in the KJV: wrong for shared names and spelling variants;
  use Strong's numbers.
- **Network map tiles** (OpenStreetMap, Mapbox, Google): break the offline promise, and OSM
  data is ODbL share-alike.
- **TIPNR's AI-written articles as the main description**: unchecked text; Easton is the
  human-written source.
- **Committing the raw TIPNR file**: STEPBible asks that copies not be posted elsewhere.

## Files to download (for the owner's permission)

Needed for the first version:

| File                                 | From                                                                          | Size    |
| ------------------------------------ | ----------------------------------------------------------------------------- | ------- |
| `MHCC.zip`                           | `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/MHCC.zip`      | 1.7 MB  |
| `JFB.zip`                            | `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/JFB.zip`       | 5.4 MB  |
| `Easton.zip`                         | `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/Easton.zip`    | 1.4 MB  |
| `Hitchcock.zip`                      | `https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/Hitchcock.zip` | 90 KB   |
| TIPNR `.txt`                         | STEPBible-Data at commit `be4191f`, URL above                                 | 8.2 MB  |
| `ancient.jsonl`                      | Bible-Geocoding-Data at commit `7eb18a5`, `data/`                             | 11.6 MB |
| `modern.jsonl`                       | same                                                                          | 3.2 MB  |
| `source.jsonl`                       | same                                                                          | 0.2 MB  |
| `ne_10m_land.zip`                    | Natural Earth, URL above                                                      | 3.1 MB  |
| `ne_10m_lakes.zip`                   | Natural Earth                                                                 | 2.2 MB  |
| `ne_10m_rivers_lake_centerlines.zip` | Natural Earth                                                                 | 2.0 MB  |

About 39 MB in all. Later, if wanted: `Clarke.zip` 8.2 MB, `Wesley.zip` 2.7 MB, `Barnes.zip`
5.5 MB, OpenBible `cross-references.zip` 2 MB, `Smith.zip` 1.2 MB, `Swe1917Of.zip` 60 KB.

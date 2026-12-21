# Study data sources

Downloaded on 2026-12-20, as chosen in [docs/research/study-data-sources.md](../../docs/research/study-data-sources.md).
Archives (`*.zip`) are not committed; what they unpack to is, except where noted.

| Folder | What | From | Licence |
| --- | --- | --- | --- |
| `sword-commentaries/MHCC` | Matthew Henry's Concise Commentary (zCom) | crosswire.org, rawzip/MHCC.zip | Public domain |
| `sword-commentaries/JFB` | Jamieson-Fausset-Brown (zCom4) | crosswire.org, rawzip/JFB.zip | Public domain |
| `sword-dictionaries/Easton` | Easton's Bible Dictionary (zLD) | crosswire.org, rawzip/Easton.zip | Public domain |
| `sword-dictionaries/Nave` | Nave's Topical Bible (zLD, TEI), version 3.0 from ccel.org | crosswire.org, rawzip/Nave.zip, 2026-12-21 | Public domain |
| `sword-dictionaries/Hitchcock` | Hitchcock's Bible Names Dictionary (zLD) | crosswire.org, rawzip/Hitchcock.zip | Public domain |
| `stepbible/TIPNR.txt` | Proper names with all references (not committed) | STEPBible-Data at be4191f0082aeedddb0eff0c02c966292b2bd641 | CC BY 4.0, STEP Bible (www.STEPBible.org) |
| `openbible-geocoding` | Places with coordinates (`ancient`, `modern`, `source`) | openbibleinfo/Bible-Geocoding-Data at 7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f | CC BY 4.0, OpenBible.info |
| `openbible-cross-references` | Cross-references, ranked by votes (`cross_references.txt`, from `cross-references.zip`) | a.openbible.info/data/cross-references.zip, 2026-12-21 | CC BY 4.0, OpenBible.info |
| `strongs` | Strong's Hebrew (`StrongHebrewG.xml`) and Greek (`strongsgreek.xml`, from `StrongsGreekDictionaryXML_1.4.zip`) dictionaries | openscriptures/strongs at 0acd2f251c2d35ff8db2dece4e0593979d3ac223, 2026-12-21 | Public domain |
| `glyssen` | Who speaks in each verse (`CharacterVerse.txt`) and its licence | sillsdev/Glyssen at 47b53818f1afe913fba2ab817418473c3973ca7f, GlyssenCharacters/Resources, 2026-12-21 | MIT, Copyright (c) 2014-2020 SIL LSDev and Faith Comes By Hearing |
| `natural-earth` | 10m land, lakes, rivers; 50m countries and land borders (shapefiles not committed) | naciscdn.org/naturalearth/10m/physical, naciscdn.org/naturalearth/50m/cultural | Public domain |

To get the files that are not committed again:

```sh
curl -fsSL -o data/sources/stepbible/TIPNR.txt "https://raw.githubusercontent.com/STEPBible/STEPBible-Data/be4191f0082aeedddb0eff0c02c966292b2bd641/Proper%20Nouns/TIPNR%20-%20Translators%20Individualised%20Proper%20Names%20with%20all%20References%20-%20STEPBible.org%20CC%20BY.txt"
for f in ne_10m_land ne_10m_lakes ne_10m_rivers_lake_centerlines; do curl -fsSL -o data/sources/natural-earth/$f.zip https://naciscdn.org/naturalearth/10m/physical/$f.zip && unzip -o -d data/sources/natural-earth/$f data/sources/natural-earth/$f.zip; done
for f in ne_50m_admin_0_countries ne_50m_admin_0_boundary_lines_land; do curl -fsSL -o data/sources/natural-earth/$f.zip https://naciscdn.org/naturalearth/50m/cultural/$f.zip && unzip -o -d data/sources/natural-earth/$f data/sources/natural-earth/$f.zip; done
```

<p align="center">
  <img src="apps/desktop/src-tauri/icons/128x128@2x.png" width="104" alt="">
</p>

<h1 align="center">Sinai</h1>

<p align="center">
  <strong>A quiet place to read the Bible.</strong><br>
  A free, open-source Bible reader and study app for your computer and your phone.<br>
  It works offline, needs no account, and keeps what you read to itself.
</p>

<p align="center">
  <a href="https://github.com/Z3rio/sinai/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Z3rio/sinai/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Licence: GPL-3.0-or-later" src="https://img.shields.io/badge/licence-GPL--3.0--or--later-1f1d1a"></a>
</p>

<p align="center">
  <a href="https://sinaibible.com">Website</a> ·
  <a href="#download">Download</a> ·
  <a href="docs/guide.md">How to use it</a> ·
  <a href="#build-it-yourself">Build it yourself</a> ·
  <a href="#credits">Credits</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/site/public/screenshots/computer-read-dark.webp">
  <img src="apps/site/public/screenshots/computer-read.webp" alt="Sinai on a computer: John 3 in the King James Version, with the list of books beside it.">
</picture>

<p align="center">
  <img src="apps/site/public/screenshots/phone-home.webp" width="250" alt="The home screen on a phone: the way back into John 3, and the reading so far.">
  &nbsp;
  <img src="apps/site/public/screenshots/phone-read-on.webp" width="250" alt="Reading John 3 on a phone, with verse 16 highlighted and the dock folded down to the minutes left.">
  &nbsp;
  <img src="apps/site/public/screenshots/phone-chapters.webp" width="250" alt="The chapters of John in a sheet over the text, with the books either side.">
</p>

Sinai is named after Mount Sinai. It aims to be pleasant simply to read in, and to grow to match
e-Sword for study: parallel translations, cross-references, Strong's numbers and lexicons,
commentaries, highlights and notes.

## What it does

- **Reads like a book.** Verse by verse or in paragraphs, in four widths, light or dark, set in
  Literata, with headings over the events ("The Baptism of Jesus"), or without. The window takes the colour of the part of the Bible you are in, and it opens where
  you stopped.
- **Study beside the text.** Matthew Henry's Concise Commentary and Jamieson, Fausset and Brown
  on every chapter; a verse in every translation at once; the passages each verse links to, from 340,000 cross-references ranked by
  readers; the Hebrew and Greek word behind each word of the King James Version, with Strong's
  dictionaries and every verse that uses it; themes, what the Bible says on 5,300
  topics, each with its key verses first and each verse leading to its themes; a card for each person and place the text names,
  found by Strong's numbers;
  a map of the Bible lands that works offline; and a short guide at the head of chapters.
- **Verses as pictures.** Pick a verse and make a picture of it to save or share: its words beside
  the book's block print, on light paper, dark paper or the colour of its part of the Bible.
- **Notes and highlights.** Five highlight colours, notes on a verse or a range, study notes of
  their own and favourites, saved as you type.
- **Search.** The whole Bible as you type: words, `"phrases in quotes"` and `start*`, listed in
  the order of the Bible. Ask "what does the Bible say about anger?" and the verses of that
  theme are quoted first, from Nave's index, never in words of the app's own.
- **Read aloud, by a cast.** In English the narrator, Jesus, Peter, the woman at the well and the
  rest each have a voice of their own, while the words fill in on a page made for listening. Sinai
  downloads these voices by itself, once (about 69 MB). In Swedish the device's own voice reads.
  Either way it is read on the device, and nothing you read leaves it. With the phone locked it reads
  on, and is paused from the lock screen.
- **A chapter as a film.** The first four chapters of Genesis, the flood (Genesis 7 and 8), Genesis 22 (Abraham and Isaac), Genesis 37 (Joseph sold by his brothers), Genesis 45 (Joseph makes himself known),
  Exodus 3 (the burning bush), Exodus 14 (through the sea), Joshua 6 (Jericho), 1 Samuel 17 (David and Goliath), 1 Kings 19 (Elijah at Horeb), Job 38 (the LORD answers out of the whirlwind), Psalm 23, Isaiah 53 (the suffering servant), Ezekiel 37 (the valley of dry bones), Daniel 3 (the fiery furnace), Daniel 6 (the den of lions), Jonah 1 and 2 (the storm and the great fish), Matthew 14 (the five thousand and the walking on the sea), Mark 4 (the sower and the storm), Mark 15 (the cross), Luke 2 (the birth of Jesus), Luke 15 (the lost sheep, the piece of silver and the two sons), Luke 24 (the road to Emmaus), John 11 (Lazarus), John 20 (the empty tomb), Acts 2 (Pentecost), Acts 9 (the road to Damascus) and Revelation 21 (the new heaven and the new earth) can be watched: moving block prints, with sounds, while the cast reads. Genesis 1, Psalm 23 and Luke 2 come with the app; the others are fetched the first time you watch them, a few megabytes each, and then play offline. More are to come.
- **Reading plans and progress.** The Bible in a year (a little of each part every day, in the
  order things happened, or cover to cover), the New Testament in 90 days and more, and for
  someone new to the Bible, First steps: a chapter a day for a month, starting with Mark;
  every chapter you read fills in, part by part. Say how long a day may take, 5 to 30 minutes,
  and every plan is spread for it, and the day's list keeps to it. Recall asks which book a verse you read is
  from or who said it, or gives a favourite to say by heart, with no score kept.
- **Verses by heart and a prayer list.** A few verses to go over each day, coming back further
  apart as you know them, with help in steps from the whole text to nothing. A private list of
  prayers, each perhaps on a verse, with the answered ones kept apart. Both sync sealed with
  your notes.
- **Panes on a computer.** Two translations side by side, notes, commentary and the map,
  arranged the way you like. **A dock on a phone** goes between home, the text, the books and
  the study tools, and folds away as you read.
- **Your own Bibles.** The King James Version, the Berean Standard Bible and Svenska 1917 come
  with it; on a computer, add more from e-Sword or CrossWire's SWORD modules.
- **Sync** between your devices through a small server you run. Everything is encrypted on your
  device first; there are no accounts.

How each part works, with the keys, is in the [guide](docs/guide.md).

## Download

| Device            | What to get                                                  | How it updates                       |
| ----------------- | ------------------------------------------------------------ | ------------------------------------ |
| Windows 10 and 11 | `Sinai_<version>_x64-setup.exe` (or the `.msi`)              | By itself                            |
| Mac               | `Sinai_<version>_universal.dmg`                              | By itself                            |
| Linux             | the `.AppImage`, or the `.deb`                               | The AppImage by itself               |
| Android           | `Sinai_<version>_android.apk`                                | Install the next APK over it         |
| iPhone            | TestFlight for now, then the App Store                       | Through TestFlight and the App Store |
| Any browser       | Open [sinaibible.com/read](https://www.sinaibible.com/read/) | Each time it is opened online        |

All but the browser and the iPhone are on the
**[releases page](https://github.com/Z3rio/sinai/releases/latest)**.

The installers are not signed yet, so the first time the system asks. On Windows, SmartScreen warns
about an unknown publisher: **More info**, then **Run anyway**. On a Mac, try to open Sinai once,
then go to System Settings, Privacy & Security, and choose **Open Anyway**.

## Your reading stays yours

Sinai works offline: the Bibles, commentaries, map and typefaces are all in the app. It has no
account and no analytics. The only requests it makes are, on a computer, a look at GitHub for a
new version once a day (Settings, About Sinai turns it off; it sends nothing about you); the
natural voices, once, from Hugging Face (Settings, Read aloud removes them); the drawings of a
film that did not come with the app, once, from Sinai's own site, when you press to watch it and
never before (Settings, Read aloud removes those too); and, if you set it up, sync with your own
server, which only ever receives what it cannot read.

## Build it yourself

You need [Rust](https://rustup.rs) (the exact version is picked up from `rust-toolchain.toml`),
[Node.js](https://nodejs.org) 22 or newer, [pnpm](https://pnpm.io) 9, and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.

```sh
pnpm install
pnpm dev
```

`pnpm dev` first builds the King James module from the source text in `data/sources`, then
starts the app.

| Command        | What it does                                                 |
| -------------- | ------------------------------------------------------------ |
| `pnpm dev`     | Build the module and run the app with live reload            |
| `pnpm build`   | Build the module and a release build of the app              |
| `pnpm modules` | Only build the modules                                       |
| `pnpm check`   | Everything CI checks: lint, formatting, type check and tests |
| `pnpm format`  | Fix formatting                                               |

Sinai on the web, at [sinaibible.com/read](https://www.sinaibible.com/read/), is the
same interface with the app's Rust compiled to WebAssembly and run in a worker. After
`pnpm modules`, `pnpm --filter desktop web` serves it at `http://localhost:1440/read/`, and
`pnpm --filter desktop web:build` builds it into `apps/desktop/dist-web`. It needs clang, which
compiles SQLite for the browser, and `cargo install wasm-bindgen-cli` at the version in
`Cargo.lock`. The built version opens without a connection once it has been opened with one,
which `node apps/desktop/scripts/web-check.mjs` checks in headless Chrome, as CI does. CI puts
each push to `main` online on Vercel ([docs/release.md](docs/release.md)).

Every book and chapter has an address there (`/read/kjv/john/3`, and `#v16` for a verse), and
the address follows the reading. The build writes a page for each of them (`bible build-pages`,
`crates/cli/src/pages.rs`), with the chapter and its guide twice over: as text, for a search
engine or an assistant, and as the answers the app asks for first, so the app itself opens at
once while the engine and the modules are still being fetched. Learn and each of its questions have a
page in the same way (`/read/learn/what-is-hell`). A reader sees only the app,
unless it takes more than three seconds. `robots.txt`, `llms.txt` and the site's own sitemap are in
`apps/site/public`; the sitemap of the chapters is written with the pages.

The installers are built on GitHub by the **Installers** workflow; how a release is made, and
the keys it signs with, are in [docs/release.md](docs/release.md). The landing page is
`apps/site` (`pnpm --filter site dev`), served at [sinaibible.com](https://sinaibible.com) by Vercel,
which builds it again whenever it changes on `main`.

On a Mac the same code builds for the iPhone and the Mac (`pnpm ios:run`, `pnpm mac:build`):
see [iPhone and Mac](docs/apple.md).

## How it is put together

```
crates/core     Rust. Module files, the content model, the canon. Knows nothing about any UI.
crates/import   Rust. Turns Bible texts and commentaries in other formats (USFM, SWORD,
                e-Sword) into module files, and prepares the people and places and the map.
crates/service  Rust. What the app answers its interface, command by command, over the
                modules and notes it holds open: the same on a computer, a phone and the web.
crates/web      Rust. Sinai on the web: the service in WebAssembly, run in a worker in the
                browser (`apps/desktop/src/web`), the modules and notes kept in memory.
crates/cli      Rust. The `bible` command: build, inspect and search modules.
apps/desktop    The desktop app: Tauri 2 shell (Rust) and a React + TypeScript interface.
apps/sync       The sync server: stores sealed notes it cannot read. Runs on Vercel.
apps/site       The landing page: plain HTML and CSS, built with Vite.
data/sources    Source texts the bundled modules are built from.
data/derived    Study data prepared from sources that are not kept as they are.
data/themes     The themes shown first, and the verses chosen for each, written for Sinai.
data/guides     The chapter guides written for Sinai, as Markdown, one folder a language.
docs            The module format and other documentation.
```

Each translation, and each commentary, is one SQLite file, a _module_, in a documented format:
[docs/module-format.md](docs/module-format.md). The core is kept free of interface code so the
same logic can later run on phones and, compiled to WebAssembly, in the browser.

## Roadmap

1. **First slice** (done): the app opens a KJV chapter from a real module file.
2. **Design pass** (done): a look of its own, verse-by-verse and paragraph layouts, and a
   quick way to jump to a book and chapter.
3. **Desktop reader** (done): jumping to an exact verse (`jn 3:16`), full-text search.
4. **Notes** (done): highlights in five colours, notes on a verse or a range, study notes of
   their own, and a list of every note.
5. **Sync** (done): notes and highlights between your devices, end-to-end
   encrypted, through a small server you host on Vercel.
6. **iPhone**, built from the same code with Tauri (on the phone: GitHub builds it, and it is
   put on the phone from Windows; the App Store and the Mac come later). How:
   [docs/apple.md](docs/apple.md).
7. **Parallel translations**, a **module catalogue and importers** (including e-Sword Bibles).
   Done so far: two more bundled translations, Swedish 1917 and the Berean Standard Bible, a
   switcher in the top bar, importers for CrossWire's SWORD Bible modules and for e-Sword
   Bibles, and adding a Bible from a file in the app.
8. **Workspace** on the computer (done): panes you arrange and resize freely, with tabs, so
   two translations, notes, search and later the study tools sit side by side, as in e-Sword. The
   text width set by dragging its margins, as on a ruler. A phone keeps one pane at a time.
   Features are built as parts that plug into the workspace (a pane, a command, a menu entry),
   so a plugin system and themes can follow later. How it works:
   [docs/workspace.md](docs/workspace.md). On a computer a text moves into a window of its
   own, say for a second screen, and notes made there show in the main window at once.
9. **Study panel** (done): Matthew Henry's Concise and Jamieson-Fausset-Brown, imported from
   CrossWire's SWORD commentary modules, OpenBible.info's cross-references, and the Hebrew and
   Greek words with Strong's dictionaries, each in a pane that follows the verse being read.
10. **Android** (an APK with each release; Google Play later, [#3](https://github.com/Z3rio/sinai/issues/3)), and **the web**
    (done: [sinaibible.com/read](https://www.sinaibible.com/read/), with a page of its own for
    every chapter).

Also done: a home screen with reading progress and favourites, a page for every book with an
introduction written for Sinai, a guide at the head of every chapter in English, the Apocrypha's
too, and in Swedish for the 66 books (the rest: [#12](https://github.com/Z3rio/sinai/issues/12)),
and on a phone a dock that goes between home, the text, the books and the study tools.

### Issues

Everything still to do, the bugs we know of and the ideas parked for later are
[GitHub issues](https://github.com/Z3rio/sinai/issues): see the [bugs](https://github.com/Z3rio/sinai/issues?q=is%3Aopen+label%3Abug), the
[ideas](https://github.com/Z3rio/sinai/issues?q=is%3Aopen+label%3Aidea) and what is
[waiting on a decision](https://github.com/Z3rio/sinai/issues?q=is%3Aopen+label%3Adecision). Found something wrong, or wish it
did something? [Open an issue](https://github.com/Z3rio/sinai/issues/new/choose).

## Credits

### The bundled text

The King James Version (1769 standardised text, with Apocrypha and Strong's numbers) comes from
[eBible.org](https://ebible.org/find/details.php?id=eng-kjv), courtesy of the CrossWire Bible
Society. It is in the public domain in most of the world. In the United Kingdom the Crown holds
letters patent over printing it; see
[`data/sources/eng-kjv/usfm/copr.htm`](data/sources/eng-kjv/usfm/copr.htm). Its Apocrypha has some
280 misprints ("Set thy heart upon thy goods" in Sirach 5:1, for "Set not"), which are put right
when the module is built, from the list in
[`corrections.tsv`](data/sources/eng-kjv/usfm/corrections.tsv). They were found by comparing it with
[Wikisource's text](<https://en.wikisource.org/wiki/Bible_(King_James)>) and checked in a scan of the
1772 Oxford edition.

The Berean Standard Bible comes from [eBible.org](https://ebible.org/details.php?id=engbsb),
from the Berean Bible's text, which its publisher placed in the public domain on 30 April 2023
([terms](https://berean.bible/terms.htm)). The Berean Bible asks that a changed text not carry its
name; the words are as published. The USFM is in
[`data/sources/eng-bsb/usfm`](data/sources/eng-bsb/usfm). eBible.org's Strong's numbers for it are
matched by machine and often sit on the wrong word, so they are left out and its people and
places are found by their words. It does not mark the words of Jesus. Its verses are numbered
as the KJV's, less 16 that it gives as footnotes (Matthew 17:21, John 5:4, Acts 8:37 and others).
Its section headings ("The Baptism of Jesus") also stand over the KJV, which has none of its own,
at the same verses; the reader can hide them.

The Swedish 1917 translation (_Gamla och Nya Testamentet_, the Church of Sweden's 1917 Bible,
with the Apocrypha it has) comes from the CrossWire Bible Society's
[Swe1917](https://crosswire.org/sword/modules/ModInfo.jsp?modName=Swe1917) module, from
Projekt Runeberg's text. It is in the public domain. The module is in
[`data/sources/swe-1917/sword`](data/sources/swe-1917/sword); the book names are the 1917
Bible's own, from [`book-names.tsv`](data/sources/swe-1917/book-names.tsv), as the module's
own are uneven. Verse numbers are the 1917 Bible's where the module marks them, otherwise the
module's own (NRSVA). The printed text's footnotes come through as footnotes; a few point to a
glossary (_Ordförklaringar_) that is not included.
Changed: words misread from the page, words and phrases left out, and verses run together are put
right when the module is built, from the list in
[`corrections.tsv`](data/sources/swe-1917/sword/corrections.tsv): about 670 places in the Old and New
Testaments, found by comparing every word with Projekt Runeberg's
[scans of a printed edition](https://runeberg.org/bibeln/), and a full stop lost at the end of 124
verses. The Apocrypha, where the module also leaves out the story of Bel, is put right from Swedish
Wikisource's text and the scans of the edition of 1921.

### The bundled commentaries

Both come from the CrossWire Bible Society's SWORD modules, from the Christian Classics Ethereal
Library's text, and are in the public domain. They are kept in
[`data/sources/sword-commentaries`](data/sources/sword-commentaries) and numbered by the KJV's
verses.

- **Matthew Henry's Concise Commentary on the Whole Bible**, a shortened form of Matthew
  Henry's commentary (1706–1721): CrossWire's
  [MHCC](https://crosswire.org/sword/modules/ModInfo.jsp?modName=MHCC) module.
- **Jamieson, Fausset and Brown**, _Commentary Critical and Explanatory on the Whole Bible_
  (1871), by Robert Jamieson, A. R. Fausset and David Brown: CrossWire's
  [JFB](https://crosswire.org/sword/modules/ModInfo.jsp?modName=JFB) module.

Paragraphs, bold and italic text, titles and references to scripture are kept. Each chapter
outline (a table in Matthew Henry) becomes a paragraph a line, and a reference inside a title
keeps its words but is not a link.

### Cross-references

_Cross References_ by [OpenBible.info](https://www.openbible.info/labs/cross-references/), under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): about 340,000 links between verses,
most of them from the public-domain _Treasury of Scripture Knowledge_, ranked by readers'
votes. The file is in
[`data/sources/openbible-cross-references`](data/sources/openbible-cross-references) as it was
downloaded. Changed: the 3,293 links readers voted down are left out; 3 John 1:15, a verse the
KJV does not have, is its 1:14; and the 18 passages that run on into the next book are cut to
their first verse.

### Hebrew and Greek

James Strong's _A Concise Dictionary of the Words in the Hebrew Bible_ (1894) and _A Concise
Dictionary of the Words in the Greek Testament_ (1890), in the public domain, from the XML of
[Open Scriptures](https://github.com/openscriptures/strongs): the Hebrew prepared by David Troidl,
the Greek by Ulrik Petersen, both public domain. The files are in
[`data/sources/strongs`](data/sources/strongs) as they were downloaded. Changed: the numbers a
definition names carry their transliteration, Strong's × and + in the renderings read [idiom]
and [phrase], a meaning the files begin in the origin is put back together, five misprinted
numbers are corrected, and the Hebrew file's TWOT numbers and sense outline are left out. The Hebrew is
set in [Noto Serif Hebrew](https://fonts.google.com/noto/specimen/Noto+Serif+Hebrew), under the
SIL Open Font License.

### Themes

Orville J. Nave's _Topical Bible_ (1896), in the public domain, from the
[CrossWire Bible Society](https://crosswire.org/sword/modules/ModInfo.jsp?modName=Nave)'s module
(version 3.0, text from the Christian Classics Ethereal Library), in
[`data/sources/sword-dictionaries/Nave`](data/sources/sword-dictionaries/Nave) as it was
downloaded. Changed: the names and headings, in capitals in the source, are set in sentence case,
a word keeping its capital where the King James Version prints it with one; the two entries
for Sin and for Reverence are one topic each; verses that follow on from each other are one
passage; what a line says after its passages ("with 42:12") and 13 passages to verses the KJV
does not have are left out; and a link to a topic Nave does not have by that name leads to the
one it is called by ("Jesus" to "Jesus, the Christ") or is kept as words. Added: the hundred
themes shown first, with the verses chosen for each, in
[`data/themes`](data/themes/en.tsv), a few of them topics of their own, and an order for the
verses of every topic, from OpenBible.info's votes for the cross-references (CC BY 4.0).

### Who said it

Recall's "Who said this?" knows who speaks from Glyssen's list of the characters who speak in
each verse, Copyright (c) 2014-2020 SIL LSDev and Faith Comes By Hearing, under the
[MIT License](data/sources/glyssen/LICENSE), in
[`data/sources/glyssen`](data/sources/glyssen) as it was downloaded (Glyssen at
47b53818f1afe913fba2ab817418473c3973ca7f). `pnpm prepare:speakers` turns it into
`apps/desktop/src/data/speakers.json`: the verses that are wholly one speaker's words, and who
speaks in each book. Changed: names lose what is in brackets and after a comma ("Peter (Simon)"
is Peter, "Solomon, king" is Solomon); lines several speak together, and speakers known only by
a description ("man of God from Judah"), are left out.

The same list gives each speaker a voice when the Bible is read aloud. `pnpm prepare:lines` turns
it into `apps/desktop/src/data/lines`: the cast, and for the Berean Standard Bible and the King
James Version where in each verse someone begins to speak. The list names the speakers of a
verse; from which word they speak was worked out for Sinai, from the quotation marks of the
Berean and, in the King James, by comparing it with the Berean, and the verses where several
speak were read through. Names were made shorter.

### Voices

The natural voices are Phonon by [Gradium](https://huggingface.co/gradium/phonon), a small English
speech model, and sixteen of its voices, under the Apache License 2.0. They do not come with
Sinai: the app downloads them from Hugging Face, once. The speech is made by
a computer; no one recorded it. They speak through Gradium's `ptts` (MIT or Apache-2.0).

### People and places

The people and places are prepared once from four sources into plain files in
[`data/derived/people-places`](data/derived/people-places), which `pnpm modules` builds the
`people-places.sqlite` module from; the sources are only needed to prepare them again
(`pnpm prepare:people-places`; how to fetch them is in
[`data/sources/STUDY-DATA.md`](data/sources/STUDY-DATA.md)). The data was changed in the
preparing: what was left out, joined and shortened is listed in
[that folder's README](data/derived/people-places/README.md).

- **Who, where, family and verses:** STEP Bible's TIPNR (_Translators Individualised Proper Names
  with all References_), data created by [www.STEPBible.org](https://www.STEPBible.org) based on
  work at Tyndale House Cambridge, under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: see above. STEP Bible asks
  that TIPNR not be passed on as it is, so the file itself is not in this repository.
- **Where a place is:** _Bible Geocoding Data_ by [OpenBible.info](https://www.openbible.info/geo/),
  under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: one point is kept for
  each place. The shapes it takes from OpenStreetMap are not used.
- **Descriptions:** _Easton's Bible Dictionary_ (1897), public domain.
- **Meanings of names:** _Hitchcock's Bible Names Dictionary_ (1869), public domain.
- **The map:** made with [Natural Earth](https://www.naturalearthdata.com), public domain: land,
  lakes and rivers (1:10m), and today's countries and land borders (admin 0, 1:50m, Natural
  Earth's default lines), cut to the Bible lands and simplified by `pnpm prepare:map` into
  [`bible-lands.json`](apps/desktop/src/content/bible-lands.json).

The two dictionaries come from the CrossWire Bible Society's SWORD modules, in
[`data/sources/sword-dictionaries`](data/sources/sword-dictionaries). Each card names its
sources as well.

### Block prints

The print each book has was made for Sinai with ChatGPT's image model, to the words in
[`prints.py`](apps/desktop/scripts/prints.py), which then cuts it into the two masks in
[`src/art`](apps/desktop/src/art) that the app colours. The drawings of the
[films](apps/desktop/src/film/art) were made the same way, and their
[sounds](apps/desktop/src/film/sound) for Sinai as well.

## Licence

[GPL-3.0-or-later](LICENSE), the app and the sync server alike. You may use, study, change and
share them, including commercially, as long as what you distribute stays under the same licence
with its source available. Nobody can make a closed-source version. Self-hosting sync is free.

The texts written for Sinai, the chapter guides ([`data/guides`](data/guides)) and the
introductions to the books
([`introductions`](apps/desktop/src/content/introductions)), are under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) instead. You may copy, print,
translate and change them, also in something you sell, as long as you credit Sinai
(www.sinaibible.com), say what you changed, and share your version under the same licence.

Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

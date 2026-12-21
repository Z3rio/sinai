# Sinai

A fast, modern, open-source Bible reader and study app for the desktop, with phone and web to
follow. It is named after Mount Sinai.

The aim is an app that is pleasant to simply read in, and that grows to match e-Sword for study:
parallel translations, cross-references, Strong's numbers and lexicons, commentaries, highlights
and notes. It works fully offline, needs no account, and collects no data about you.

**Status: early.** You can read the King James Version, verse by verse or in paragraphs, and
jump to any book and chapter. Search and the study tools are on the roadmap below.

## Run it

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

Installers for Windows, the Mac and Linux are built on GitHub by the **Installers** workflow
(`gh workflow run release.yml`); a `v…` tag puts them on a draft release. They are not signed
yet, so Windows warns once about an unknown publisher, and on a Mac the app is opened the first
time with right-click, Open.

On a Mac the same code builds for the iPhone and the Mac (`pnpm ios:run`, `pnpm mac:build`):
see [iPhone and Mac](docs/apple.md).

### Keys

| Key                       | What it does                                                    |
| ------------------------- | --------------------------------------------------------------- |
| `Ctrl K` (`⌘ K` on a Mac) | Go to a place (`jn 3`, `jn 3:16`, `jn 3:16-18`) or search words |
| `Ctrl Shift F`            | Search the text                                                 |
| `Ctrl B` (`⌘ B`)          | Hide or show the list of books                                  |
| `Ctrl Shift N`            | Hide or show your notes                                         |
| `Ctrl Shift U`            | Read the chapter aloud; pause and go on                         |
| `Ctrl \`                  | Open the text beside, in a pane of its own                      |
| `Alt ←` and `Alt →`       | Previous and next chapter                                       |

The app opens where you stopped reading. A number alone (`12`, `3:16`) is a place in the book
you are reading; in a book of one chapter, such as Jude, `jude 5` is verse 5.

### Search

Search runs as you type and lists the verses found book by book, in the order of the Bible.

| You type         | It finds                                    |
| ---------------- | ------------------------------------------- |
| `shepherd`       | Verses with the whole word, in any case     |
| `love*`          | Words that start with "love": loved, loveth |
| `faith hope`     | Verses with both words, anywhere in them    |
| `"living water"` | The words next to each other, in that order |

Headings and footnotes are not searched. Accents count: `får` is not `far`.

### Home, books, favourites and reading

The app opens on a home screen: a large card goes back to where you stopped (or on to the next
chapter, if you marked that one read), with how far you have read, a week of reading, the days
in a row, progress through each part of the Bible, your favourites and your latest notes. Each
book has a page of its own, opened from its name in the book list: what it is about, who wrote
it and when, how it goes, well-known passages, and every chapter, with the ones you have read
filled in. The introductions are written for Sinai, in English for now.

At the end of a chapter, **Mark as read** counts it. A star beside the chapter title makes the
whole chapter a favourite; the star in the selection bar does the same for verses.

**Reading plans** spread a part of the Bible over days: the whole Bible in a year, the New
Testament in 90 days, the Gospels in 30 days, or Psalms and Proverbs in a month. Start one from
the bottom of the home screen; its reading for the day then sits beside the way back into the
text, one press from the next chapter. A day is done when its chapters are marked read, so
chapters read before you started count. Fall behind and the app offers to move the plan on, so
the next day is today's; stopping a plan keeps everything you read.

### Panes

On a computer the window is a workspace of panes. Each pane has a slim strip of tabs, with the
translation, layout and width of the text it shows. Drag a tab to the edge of a pane to open it
beside, onto another pane's tabs to join them, and drag the borders between panes to resize them.
**Open beside** (on a pane's strip, in its right-click menu, in the palette or `Ctrl \`) opens
a second text where the first one is. The arrangement button in the top bar lays the panes out in
one click: **Study** (the text, a second translation and notes), **Compare** (two translations)
or **Just reading**.

A second text follows the one you are reading, and two texts at the same chapter scroll together
verse by verse. The link button on its tab lets it go its own way. Whichever pane you last
clicked in is the one being read: Go to, search results, Alt ← and → and reading aloud act on
it. Drag the small handles on the text's margins to set how wide it runs; they snap to the four
widths and can stop anywhere between. Double-click one to go back to medium. The panes, their
places and widths are remembered. On a phone the app stays one page at a time.

### Notes and highlights

Click a verse number to pick that verse, Shift-click another to take in a range, or select
some text. A small bar offers five highlight colours, a note, a star, and copying the verses;
so does right-clicking a verse (or the context-menu key, or Shift F10), which also searches for
the words you selected. Notes sit
beside the text: the notes of the chapter you are reading, or all of them, newest first, with a
filter. A study note stands on its own with a title; references in it such as `jn 3:16` become
links. Everything saves as you type.

Your notes, highlights, favourites, chapters read and reading plan live in `notes.sqlite` in the app's data
folder, apart from the Bible modules.

### People and places

The name of a person or place has a faint dotted line under it. Tap it for a card: what the name
means, a few lines about who or what it was, the family of a person, a small map for a place, and
the verses that name them, to go to. A relative opens in the same card. In the King James
Version the right person is found by the word's Strong's number in that verse, so the Joseph of
Genesis and the Joseph of Matthew each get their own card; a word that names nobody in its verse
is left alone. The map is drawn from shapes in the app, so it works offline, with no modern
borders.

A translation without Strong's numbers, such as Svenska 1917 or a Bible you added, has its names
found by their words instead: the KJV says, verse by verse, who is named and by which word, and
the app learns from the whole translation which of its words names them (`Mose` for Moses,
`Davids` for David's, `Kristus` for Christ), then marks that word in the same verse, or in one
either side where the translation counts verses differently. It is done once for each
translation, the first time a chapter of it is opened (about a fifth of a second), and only in
the app's memory. It would rather leave a name unmarked than mark the wrong one: in Svenska 1917
it finds 95 % of the names the KJV marks, and the ones it misses are mostly peoples, which
Swedish writes in small letters ("araméerna"). `bible check-study <bible> <people-places>`
measures it for any Bible module, and with `--sample 100` prints names it found to read through.
How it works is in [`crates/core/src/study/names.rs`](crates/core/src/study/names.rs).

The chapter's people and places can also be listed beside the text: press the people button in
the window's bar.

The map button in the window's bar (or **Show the map** in the palette) opens a map of the Bible
lands as a pane of its own: every
place with a known site, from Rome to Persia, with the places named in the chapter you are
reading marked and listed. Drag to move it, zoom with the wheel, a pinch, the buttons or `+` and
`−`, and press a place for its card. When you turn to a chapter whose places are out of sight,
the map moves to show them. With the map focused, the arrow keys move it and `0` shows the
chapter's places again.

Where it comes from, and the credits, are [below](#people-and-places-1).

### Read aloud

The headphones button in the top bar reads the chapter aloud with your system's own voices,
verse by verse: from the verse you picked, or from the first verse on screen. Right-clicking a
verse offers **Read aloud from here**. The verse being read is marked, and the page follows it
when it runs off the screen. Controls at the foot of the page pause and go on, step a verse back
or on, and set the speed and the voice; at the end of a chapter reading goes on into the next.

The voice speaks the translation's language: English for the King James, Swedish for Svenska
1917. Only voices that work on the device are used, never the online ones some systems offer,
so nothing you read leaves it. If there is no voice for the language, the app says so (voices
are added in the system's speech settings); where the system has no voices at all, as on many
Linux systems, the button is not shown.

### Commentaries

Two commentaries come with the app: Matthew Henry's Concise Commentary and Jamieson, Fausset
and Brown's _Commentary Critical and Explanatory_. A commentary pane shows what one says on the
chapter being read, with the entry on the verse you are reading marked and scrolled to, and the
references in it as links to their verses. The scroll button in the window's bar opens it beside
the text, and closes it again.

The notes, commentary, people and places and map each have a button in the window's bar, beside
one another; a button is lit while its pane is open. On a phone they share Study, one of the four
places in the dock at the foot of the screen (Home, the chapter being read, Books and Study), one
tab each, and it opens at the one you used last.

### About this chapter

At the head of each chapter, above the first verse, a short block says what the chapter is
about: its point in a sentence or two, what happens in it verse by verse, why it matters, and
words a reader today may not know. It folds away to one line and stays as you leave it. Guides
written for Sinai cover the Gospel of Mark so far, in English and Swedish, and follow the
translation's language. Elsewhere an English translation shows Matthew Henry's outline of the
chapter instead. The guides are Markdown in [`data/guides`](data/guides), built into modules
of their own ([docs/module-format.md](docs/module-format.md#guides)).

### Sync

Sync keeps your notes, highlights, favourites, chapters read and reading plan the same on every device, through a small server of your
own. Everything is encrypted on your device first: the server only ever holds what it cannot
read. There are no accounts; a **sync key** made on your first device lets the others in.

1. Put the server online (once): see [Running a sync server](docs/sync.md#running-a-sync-server).
2. In the app, open the notes (`Ctrl Shift N`), choose **Set up sync** at the bottom, enter the
   server's address and choose **New sync key**. Write the key down.
3. On each other device, enter the same address and choose **Use a key I have**.

The app then syncs by itself: when it opens, a few seconds after you write something, every
few minutes, and when you come back to the window. Until sync is turned on, the only request
the app makes is, on a computer, a look at GitHub for a new version once a day; it sends nothing
about you, and About Sinai turns it off.

The sliders button at the top right sets how the text is laid out (verse by verse or in
paragraphs), how wide it may run, the theme and the window style.

### Adding a Bible

On the desktop, the translation menu in the top bar has **Add a Bible…**. It takes:

- an **e-Sword** Bible: a `.bblx` file (e-Sword 9 and later) or a `.bbli` file made with e-Sword's
  tools;
- a **SWORD** Bible module from CrossWire, as the `.zip` it is downloaded in.

The Bible is turned into a module in the `modules` folder next to `notes.sqlite` (the file you
chose is left as it was), appears in the menu at once, and is searched like the others. A Bible
you added can be removed again from the menu.

What comes across: the text, the words the translators added (italics), the words of Jesus,
Strong's numbers, paragraphs, and an e-Sword 11 file's footnotes and headings. Book names are
English, as e-Sword files carry none. e-Sword's own Bibles are locked (encrypted) so that other
programs cannot read them; such a file is refused with a message saying so. Of SWORD modules,
those stored as `zText` in OSIS can be read so far. On the iPhone a file picker is awkward, so
there is no **Add a Bible…** there.

The `bible` command does the same, for building modules by hand:

```sh
bible build-module --esword kjv+.bblx --out kjvplus.sqlite --license "Public Domain"
```

The id, name, abbreviation and language come from the file unless given (`--id`, `--name`,
`--abbreviation`, `--language`); `--book-names` takes a file of `CODE<tab>Name` lines.
`--sword <folder>` takes an unpacked SWORD module and `--usfm <folder>` a folder of USFM files;
those need every flag.

## How it is put together

```
crates/core     Rust. Module files, the content model, the canon. Knows nothing about any UI.
crates/import   Rust. Turns Bible texts and commentaries in other formats (USFM, SWORD,
                e-Sword) into module files, and prepares the people and places and the map.
crates/cli      Rust. The `bible` command: build, inspect and search modules.
apps/desktop    The desktop app: Tauri 2 shell (Rust) and a React + TypeScript interface.
apps/sync       The sync server: stores sealed notes it cannot read. Runs on Vercel.
data/sources    Source texts the bundled modules are built from.
data/derived    Study data prepared from sources that are not kept as they are.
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
5. **Sync** (done on the desktop): notes and highlights between your devices, end-to-end
   encrypted, through a small server you host on Vercel.
6. **iPhone**, built from the same code with Tauri (on the phone: GitHub builds it, and it is
   put on the phone from Windows; the App Store and the Mac come later). How:
   [docs/apple.md](docs/apple.md).
7. **Parallel translations**, a **module catalogue and importers** (including e-Sword Bibles).
   Done so far: a second bundled translation, Swedish 1917, a switcher in the top bar,
   importers for CrossWire's SWORD Bible modules and for e-Sword Bibles, and adding a Bible
   from a file in the app.
8. **Workspace** on the computer (done): panes you arrange and resize freely, with tabs, so
   two translations, notes, search and later the study tools sit side by side, as in e-Sword. The
   text width set by dragging its margins, as on a ruler. A phone keeps one pane at a time.
   Features are built as parts that plug into the workspace (a pane, a command, a menu entry),
   so a plugin system and themes can follow later. How it works:
   [docs/workspace.md](docs/workspace.md). Still to come: panes in windows of their own.
9. **Study panel**: cross-references, Strong's numbers with a lexicon, a commentary pane.
   Done so far: Matthew Henry's Concise and Jamieson-Fausset-Brown, imported from CrossWire's
   SWORD commentary modules, and a pane that follows the verse being read.
10. **Android**, then **web**.

Also done: a home screen with reading progress and favourites, a page for every book with
an introduction written for Sinai, and a guide at the head of each chapter (written for Sinai
for Mark, in English and Swedish, so far; the rest of the Bible is to follow, a book at a time).

### Smaller things to do

- **Snap layouts** on hovering the maximise button (Windows 11). The title bar is our own now,
  and the web view cannot tell Windows that the button is a maximise button without native
  work; Win+Z gives the same layouts meanwhile.
- **The title bar on macOS**: the system's traffic lights over our own sidebar head
  (`titleBarStyle: "Overlay"`), as [DESIGN.md](DESIGN.md#layout) describes.

### Ideas parked for later

- **Event headings in the text**, such as "The Baptism of Jesus" or "Jesus Calls the First
  Disciples", from a public-domain set of section headings (the KJV has none of its own).
  Belongs with the study panel.
- **Themes**: a list of topics such as temptation or forgiveness, each leading to its verses,
  from a public-domain topical index (Nave's or Torrey's). Belongs with the study panel.
- **Guided reading plans** for people new to the Bible: suggestions for where to start, and
  gentle habit-building in the spirit of Duolingo.
- **Quizzes and recall exercises** to deepen knowledge and memory.
- **Ask a question** ("what verses are there about this?") answered only with quotations from
  the texts you have installed. Optional.
- **iPhone widgets** with a verse of the day.

Not decided yet: code signing on Windows.

## The bundled text

The King James Version (1769 standardised text, with Apocrypha and Strong's numbers) comes from
[eBible.org](https://ebible.org/find/details.php?id=eng-kjv), courtesy of the CrossWire Bible
Society. It is in the public domain in most of the world. In the United Kingdom the Crown holds
letters patent over printing it; see
[`data/sources/eng-kjv/usfm/copr.htm`](data/sources/eng-kjv/usfm/copr.htm).

The Swedish 1917 translation (_Gamla och Nya Testamentet_, the Church of Sweden's 1917 Bible,
with the Apocrypha it has) comes from the CrossWire Bible Society's
[Swe1917](https://crosswire.org/sword/modules/ModInfo.jsp?modName=Swe1917) module, from
Projekt Runeberg's text. It is in the public domain. The module is in
[`data/sources/swe-1917/sword`](data/sources/swe-1917/sword); the book names are the 1917
Bible's own, from [`book-names.tsv`](data/sources/swe-1917/book-names.tsv), as the module's
own are uneven. Verse numbers are the 1917 Bible's where the module marks them, otherwise the
module's own (NRSVA). The printed text's footnotes come through as footnotes; a few point to a
glossary (_Ordförklaringar_) that is not included.

## The bundled commentaries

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

## People and places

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

## Licence

[GPL-3.0-or-later](LICENSE). You may use, study, change and share the app, including
commercially, as long as what you distribute stays under the same licence with its source
available. Nobody can make a closed-source version.

The sync server, when it exists, will be AGPL-3.0. Self-hosting will always be free.

Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

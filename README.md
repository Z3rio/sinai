# Bible app

A fast, modern, open-source Bible reader and study app for the desktop, with phone and web to
follow. The working title is just "Bible app": the real name is not chosen yet.

The aim is an app that is pleasant to simply read in, and that grows to match e-Sword for study:
parallel translations, cross-references, Strong's numbers and lexicons, commentaries, highlights
and notes. It works fully offline, needs no account, and collects no data about you.

**Status: early.** The app opens and shows a chapter of the King James Version, read from a real
module file through the Rust core. Everything else is on the roadmap below.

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
| `pnpm modules` | Only build the module                                        |
| `pnpm check`   | Everything CI checks: lint, formatting, type check and tests |
| `pnpm format`  | Fix formatting                                               |

### Keys

| Key                       | What it does                                 |
| ------------------------- | -------------------------------------------- |
| `Ctrl K` (`⌘ K` on a Mac) | Go to a book and chapter: `jn 3`, `psalm 23` |
| `Ctrl B` (`⌘ B`)          | Hide or show the list of books               |
| `Alt ←` and `Alt →`       | Previous and next chapter                    |

The app opens where you stopped reading.

The sliders button at the top right sets how the text is laid out (verse by verse or in
paragraphs), how wide it may run, the theme and the window style.

## How it is put together

```
crates/core     Rust. Module files, the content model, the canon. Knows nothing about any UI.
crates/import   Rust. Turns Bible texts in other formats (USFM so far) into module files.
crates/cli      Rust. The `bible` command: build and inspect modules.
apps/desktop    The desktop app: Tauri 2 shell (Rust) and a React + TypeScript interface.
data/sources    Source texts the bundled modules are built from.
docs            The module format and other documentation.
```

Each translation is one SQLite file, a _module_, in a documented format:
[docs/module-format.md](docs/module-format.md). The core is kept free of interface code so the
same logic can later run on phones and, compiled to WebAssembly, in the browser.

## Roadmap

1. **First slice** (done): the app opens a KJV chapter from a real module file.
2. **Design pass** (done): a look of its own, verse-by-verse and paragraph layouts, and a
   quick way to jump to a book and chapter.
3. **Desktop reader**: jumping to an exact verse (`jn 3 16`), full-text search.
4. **Highlights, verse notes, parallel translations.**
5. **Module catalogue and importers**, including an importer for e-Sword Bibles, and the Swedish
   1917 translation.
6. **Study panel**: cross-references, Strong's numbers with a lexicon, a commentary pane,
   Markdown study notes.
7. **iPhone**, then **sync** between your devices (end-to-end encrypted, self-hostable), then
   **Android**, then **web**.

### Ideas parked for later

- **People and places you can click**: tap a name such as John or Jeremiah, or a place such as
  Mount Sinai, and get a short explanation of who or what it was. Belongs with the study panel.
- **Guided reading plans** for people new to the Bible: suggestions for where to start, and
  gentle habit-building in the spirit of Duolingo.
- **Quizzes and recall exercises** to deepen knowledge and memory.
- **Ask a question** ("what verses are there about this?") answered only with quotations from
  the texts you have installed. Optional.
- **iPhone widgets** with a verse of the day.

Not decided yet: the name, automatic updates, code signing on Windows, whether there will be a
public sync service.

## The bundled text

The King James Version (1769 standardised text, with Apocrypha and Strong's numbers) comes from
[eBible.org](https://ebible.org/find/details.php?id=eng-kjv), courtesy of the CrossWire Bible
Society. It is in the public domain in most of the world. In the United Kingdom the Crown holds
letters patent over printing it; see
[`data/sources/eng-kjv/usfm/copr.htm`](data/sources/eng-kjv/usfm/copr.htm).

## Licence

[GPL-3.0-or-later](LICENSE). You may use, study, change and share the app, including
commercially, as long as what you distribute stays under the same licence with its source
available. Nobody can make a closed-source version.

The sync server, when it exists, will be AGPL-3.0. Self-hosting will always be free.

Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

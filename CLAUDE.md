# Sinai

Commands, layout and roadmap: [README.md](README.md). Checks and contribution rules:
[CONTRIBUTING.md](CONTRIBUTING.md). Read [docs/module-format.md](docs/module-format.md) before
touching `crates/core/src/module` or anything that reads `verses.content`.

## Commits and pull requests

Write commits and pull request descriptions with the human author only: leave out
`Co-Authored-By: Claude`, "Generated with Claude Code" and any other AI attribution.

## Things the code will not tell you

- **To-dos and bugs are GitHub issues** (`gh issue list`), not lists in the docs. Open one for
  anything left undone or found broken, and close it with the commit that settles it.

- **The app is called Sinai, after Mount Sinai.** Its mark (a mountain, cream and gold on
  ink) is the app icon, made from `apps/desktop/src-tauri/icons/source` with `pnpm icons`. In
  the interface the mark (`components/SinaiMark.tsx`, in the text colour and the section's
  accent, never the icon's cream and gold) appears only where DESIGN.md's "The mark" says: the
  foot of the book list, starting up, and About Sinai. The identifier `dev.sinai.bible` is the
  same on every platform and must not change once the app is on an App Store. The crates and
  the command-line tool keep their plain names (`bible-core`, `bible`), and the local folder
  may still be called `bible-app`.
- **`pnpm modules` must have run before the desktop crate compiles.** `apps/desktop/src-tauri`
  bundles every module in `resources/modules` (generated, gitignored) and the built frontend in
  `apps/desktop/dist`. Without them `cargo clippy --workspace` and `cargo test --workspace` fail
  in `bible-desktop`. `pnpm dev` and `pnpm build` run it for you.
- **Two wire forms for verse content.** On disk a module stores the short form
  (`crates/core/src/module/stored.rs`); the interface receives the long, self-describing `Node`
  JSON (`crates/core/src/content.rs`). TypeScript types in `apps/desktop/src/types.ts` mirror the
  long form by hand: change them together.
- **A book's `chapters` is a list of numbers**, because some books start late or have gaps
  (Greek Esther starts at 10). Step through the list; `1..n` is wrong.
- **The reading surface is hand-written CSS** (`apps/desktop/src/styles/reading.css`). Tailwind
  is for the app chrome around it.
- **Search is an index in memory, not in the module file.** `crates/core/src/search.rs` builds
  it from the verses (about 300 ms for the KJV in a release build); the desktop app builds it on
  a thread at startup. The index and the highlighter share one word splitter, so what matches and
  what gets marked cannot drift apart: change words there, not in one place. Accents count on
  purpose (Swedish å, ä, ö are letters of their own).
- **Notes are made to sync.** The reader's notes, highlights, marks (favourites, chapters
  read, films watched, questions read), verses by heart and prayers live in their own file (`crates/core/src/notes.rs`, `notes.sqlite` in the app data
  folder), never in a module. Rows
  are never deleted: a removal clears the content and keeps the id as a marker. Every change
  sets `dirty` and `updated`, and times come in from the caller (WebAssembly has no clock the
  core can read). Keep to that when adding anything the reader writes; sync depends on it.
- **Offline, except sync, updates, the natural voices and a film's drawings.** Fonts are bundled
  and there is no telemetry. The only network requests are to the reader's own sync server, once
  they have set it up; on a computer, a look at GitHub for a new version at most once a day
  (`apps/desktop/src/updates.ts`; the reader can turn it off in About Sinai, and it sends nothing
  about them); the natural voices, once, from Hugging Face, by itself at the start
  (`fetchVoices` in `apps/desktop/src/naturalVoices.ts`), never again once the reader has removed
  them; and the drawings of a film that did not come with the app, once, from Sinai's own site
  (www.sinaibible.com/read/films), only when the reader presses to watch it and says yes, never
  at the start and never by itself (`apps/desktop/src/film/kept.ts`). It sends nothing about the
  reader. The server (`apps/sync`) must never see a note in the clear: everything is sealed in
  `crates/core/src/sync.rs` first. The protocol is [docs/sync.md](docs/sync.md); change the
  server, the core and that page together.
- **The core must run everywhere.** `crates/core`, `crates/import` and `crates/service` take no
  dependency on Tauri or on anything desktop-only: they will be compiled for phones and
  WebAssembly.
- **The interface's commands are answered in `crates/service`** (`Service::call`, by name with
  JSON arguments), so the desktop and the web answer alike. The desktop's `invoke_handler` hands
  them over; only what needs the shell (the network, threads, files the reader picks, windows,
  voices, updates) is a Tauri command in `apps/desktop/src-tauri`. A new command the web needs
  goes in the service, listed in `COMMANDS`.
- **On the web every chapter has an address and a ready-made page.** The app reads and writes
  the address (`apps/desktop/src/address.ts`); `bible build-pages` (`crates/cli/src/pages.rs`)
  writes a page with the chapter's text and guide for each one into the web build. Readers do not
  see that text (it is for search engines, and shows only after three seconds without the app):
  the page also carries the engine's answers to what the app asks first, which
  `src/web/core.ts` uses, so the app opens at once. A new question asked before the first chapter
  shows belongs among them (`Site::answers`). The two spell addresses and titles
  alike and are tested with the same names: change them together. It is served at
  www.sinaibible.com/read, so everything in the web build is under `/read/`. Learn and its
  questions have pages too (`crates/cli/src/pages/learn.rs`, laid out as `QuestionPage.tsx` lays
  them out): the address is spelled from the question as it is asked, so a question already online
  keeps its words.
- **Reading aloud goes line by line** (`apps/desktop/src/lines.ts`): what the narrator or one
  speaker says in one verse. Who speaks is worked out once by `pnpm prepare:lines` into
  `apps/desktop/src/data/lines`, for the KJV and the Berean, as places in a verse's words: change
  the text of either, or `spokenText`, and it must run again. A voice named in `scripts/casting.mjs`
  must be in the pack (`voices/mod.rs`) and have its pace measured (`CAST` in `voices/engine.rs`).
- **Three films come with the app; the others are fetched.** Genesis 1, Psalm 23 and Luke 2, and
  the cover of every film, are in the app: `apps/desktop/scripts/film-art.ts` names the three and
  reads each cover out of its story. The shell knows drawings and no films: its `build.rs` lists
  every drawing with its size and checksum at each build, and the interface says which of them a
  film is made of beyond the app (`apps/desktop/src/film/kept.ts`). The shell fetches and checks
  them (`apps/desktop/src-tauri/src/films.rs`, with the voices' `download.rs`), and the web build
  puts every drawing on the site under a name that carries the checksum (`scripts/web.mjs`). A
  drawing changed is a new name, so an app from before it finds nothing and says the film needs
  a newer Sinai. A new film needs no step for any of this. `pnpm dev` has every drawing at hand,
  so a film being made is watched before it is on the site; `FILMS=app pnpm dev` leaves out what
  a built app does.
- **The look is designed, not a placeholder.** The window takes the colour of the part of the
  Bible being read (`apps/desktop/src/sections.ts`; tokens in `styles/app.css`). Read
  [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md) before changing how anything looks.
- **How the text is laid out is the reader's choice** (`apps/desktop/src/appearance.ts`): verse
  by verse or paragraphs, four text widths, two window looks, the words of Jesus in red or not,
  section headings shown or hidden. So is its size (`apps/desktop/src/zoom.ts`): a computer's app
  zooms its whole window; everywhere else the text to read grows alone, so a font size there is
  written `calc(… * var(--text-size))`. Anything on the reading surface has to work in every combination, in light and dark.

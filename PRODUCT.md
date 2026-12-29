# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

The interface is drawn with web technology inside a Tauri 2 desktop window (Windows, macOS,
Linux). The iPhone (through TestFlight for now) and Android run the same interface code, and so
does a browser version, which runs the same core compiled to WebAssembly.

## Users

The primary user is a regular reader who also studies: someone who reads most days, switches
between translations, looks things up and takes notes, and already knows their way around the
Bible. They use it at a desk on Windows or macOS, and on a phone.

Newcomers to the Bible matter too, though the reading screen is designed for the regular reader
first. What they get so far: a home screen that, before anything is read, suggests where to
start (First steps, a chapter a day for a month from Mark), and a short guide at the head of
each chapter.

## Product Purpose

A fast, modern, open-source Bible reader and study app: a present-day alternative to e-Sword.
Reading comes first and should feel good; the study tools grow until they match e-Sword
(parallel translations, cross-references, Strong's numbers and lexicons, commentaries,
highlights, notes).

The main aim (the owner, December 2026): that a reader learns something, takes it away and perhaps
puts it into their own life. "I think that will be what actually makes this useful versus just any
other ordinary tool." Reading the raw text does not draw everyone in; a question does ("What is
hell?"), with how Christians have understood it and why they differ.

Success for the reading screen: reading feels good. The page is the thing, and the reader wants
to stay and keep reading, closer to a well-made printed Bible than to a web page.

## Positioning

Free and open source under the GPL, fully offline, no account, no telemetry. One documented
file format for texts. Runs on every desktop system, with phone and web planned.

## Operating Context

- Daily reading and study at a desk, in a resizable desktop window.
- Navigation by sidebar, a command bar (`jn 3:16`) and full-text search. The reader highlights
  verses and writes notes beside the text, and they sync between devices. On a phone the same
  app keeps one pane at a time.
- Three working states are planned: Workspace (sidebar, reading column, side peek), Focus
  (sidebar hidden), Study (translations side by side with an inspector).

## Capabilities and Constraints

- Bundled: the King James Version (with Apocrypha), the Berean Standard Bible and Svenska 1917,
  each a module file, plus study modules (two commentaries, cross-references, Strong's
  dictionaries, Nave's Topical Bible, people and places, chapter guides) and an offline map.
  The text carries paragraphs, poetry lines, psalm titles, words added by the translators, the
  divine name, the words of Jesus, footnotes and Strong's numbers. On a computer, readers can
  add SWORD and e-Sword Bibles.
- The app makes no network requests besides sync, which the reader sets up; on a computer, a
  look at GitHub for a new version at most once a day, which the reader can turn off; the
  natural voices, once, which the reader can remove; and the drawings of a film that did not
  come with the app, once, from Sinai's own site, only when the reader presses to watch it.
  Fonts and all other assets are bundled.
- Light and dark appearance, following the system.
- The interface language is English and will be translatable; Bible texts come in many
  languages (Swedish 1917 is bundled), so type must hold up beyond English.
- Sync runs on a small hosted service and is end-to-end encrypted: the service only ever holds
  data it cannot read.

## Brand Commitments

- The app is called Sinai, after Mount Sinai. Its mark is a mountain: cream and gold on ink as
  the app icon, and in the interface drawn in the text colour and the section's accent, in the
  three places DESIGN.md's "The mark" allows. There is no wordmark beyond the name beside it.
- Scripture text is set in a serif face; the interface around it in a sans face. The specific
  fonts are open.
- The window keeps a sidebar beside a reading column.
- Not churchy or ornamental: no crosses, parchment, gold, stained glass or old-book decoration.
- Not heavy or moody: it should be something you open casually every morning.
- Earlier guidance from the owner: clean and modern ("think tech startup, think Notion"), with
  "some kind of book vibe" but without role-playing a book. The first slice was judged "a bit
  bland, not really that designed". Neutral base colours are not a commitment.
- The craft bar is Linear, Raycast, Arc and Craft. A round of sketches was rejected as
  "unfinished templates": what was missing was finish and detail, a real identity, more than
  new colours, and movement and feel.
- Keep it calm and uncluttered, and keep the dark mode.
- A round of bright, playful directions (December 2026) was judged "too unserious". The owner
  wants "the calm, gritty, raw, pulled-back feeling whilst adding some pizzazz", and chose ink
  on warm, grainy paper with the section's colour in bold marks: the chapters read, a numeral
  set large, one deep block for the way on.
- Colour follows the part of the Bible being read (Law, History, Poetry, Prophets, Gospels and
  Acts, Letters, Revelation, Apocrypha). With the mark, this is the visual identity.
- The reader decides how the text is laid out. The owner disliked long chapters as one flowing
  block ("they don't really display/wrap that nicely") and a column locked narrow on an
  ultra-wide screen ("it shouldn't be forced"). Verse by verse is the default, paragraphs the
  alternative; text width runs from narrow to the full window.
- Both window styles stay: Inset (the default) and Edge.

## Evidence on Hand

- The complete King James Version as real content, in `data/sources/eng-kjv`.
- No screenshots of other users, testimonials, usage numbers or reviews exist. Do not invent
  any.

## Product Principles

1. Reading first. Every study feature must leave the reading experience intact.
2. Fast and quiet. Nothing moves, loads or asks for attention unless the reader caused it.
3. The text is the authority. The interface never decorates, paraphrases or competes with it. Where
   Sinai explains in its own words (the chapter guides, the questions on Explore) it stands apart
   from the text and says where it comes from. Where Christians disagree it gives each side its
   best reason and the objection to it, and takes no side.
4. Private by default. Offline, no account, nothing collected.
5. Open. Open source, open file format, self-hostable sync.

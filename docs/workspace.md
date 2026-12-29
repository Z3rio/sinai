# The workspace

On a computer, Sinai is a workspace of panes: the text, a second translation, notes, search,
and later the study tools, side by side and arranged the way the reader likes. On a phone it
stays one pane at a time, with a dock of four places at the foot (below 720px wide, `compact.ts`). This
page records what was decided on 2026-12-20, and how it was then built. Change it when the
decisions change.

## Panes and tabs

- **Free docking.** Any number of panes. A tab dragged to an edge of a pane splits it there;
  dragged onto a pane's tab strip, it joins that pane. The borders between panes are dragged to
  resize. The arrangement is remembered.
- **It starts familiar.** A new install opens on the text with the notes beside it, as before.
  "Open beside" and dragging a tab out are the ways to add more. A few one-click arrangements
  sit in a menu: **Study** (text, a second translation, notes), **Compare** (two translations)
  and **Just reading** (the text alone).
- **Windows of their own**, for a second screen: on a computer, a text pane's right-click menu
  (on its tab or in the text) moves it into a new window, or opens it there if it is the only
  text. See below.

## Following the verse

- A pane **follows the text being read**, as e-Sword's do. Its tab carries a small link toggle;
  unlinked, it stays where it is and can be read on its own.
- Two linked translations **scroll together**, verse by verse, whichever one is scrolled.
- The pane that was last read in leads: moving there moves the linked ones.

## The bars

- **The window's top bar** keeps what belongs to the whole window: the book list, the places
  (Today, Read, Learn, Watch, Explore, Plans, Stats, Yours: `components/Places.tsx`), Go to a passage while reading, and
  three buttons with their names on, Read aloud, Study and View, then the window controls. A
  place is where the leading pane is: `placeOf(page)` in `src/places.ts`, and `showPlace` goes
  to one. Today, Learn, Watch, Explore, Plans, Stats and Yours are home's pages (`Page`'s `place`, in `store.ts`); Read
  is the text, and a book's page counts as reading. Search stands there while the book list is away, and an update or a failed sync while
  there is one. It once had thirteen icons; a new feature goes under Study or View, not beside
  them.
- **Study** lists every study tool with what it is for, the ones in the workspace checked. Choosing
  one closes its pane if it is in sight, brings it to the front if it is behind another tab of its
  pane (it is open, only hidden: closing what cannot be seen would surprise), and opens it if it is
  not there, as a tab beside the notes or in a pane of its own beside the text (`show`).
  Ctrl+Shift+N does the same for the notes. `toggleStudyPane` in `apps/desktop/src/study.ts`.
- **View** has the size, the layout, the width, the theme and the one-click arrangements. Where the
  bar is short of room the buttons lose their words; it is a size container and the CSS chooses.
- **On a phone** there is no room for more in the page's bar, so the study tools share Study, one of the dock's four places
  (`components/Dock.tsx`), with a tab for each at its top, opening at the tool used last. Study shows
  while `useNotes`'s `panelOpen` is; the tool shown is `useStudy`'s `tool` (`study.ts`,
  remembered). Starting or opening a note turns it to the notes; a verse picked in the other
  tools goes there and leaves Study.
- **Each pane has a slim tab strip** with what belongs to it: its translation, its layout
  (verses or paragraphs), and its text width. A lone pane on one of home's places draws no tab,
  because the bar above names the place; with another tab or pane beside it, the tab is named
  for the place (`components/PaneStrip.tsx`).

## Text width

- Set **per pane**, and remembered, by dragging handles on the text's margins, as on a ruler.
- The handles snap to the four widths the reader knows (narrow to wide) and can stop anywhere
  between them.

## Kinds of pane

First: **Bible text** in any installed translation, **notes** and **search**. Home's pages
(Today, Learn, Watch, Explore, Plans, Stats, Yours) and the book pages are what a text pane shows between chapters, not
kinds of their own, so a
second text can be on its book's page while the first is in a chapter. Search stays in the
sidebar unless the reader opens **Search in a pane**; while that pane is there, searches go to it.
The **commentary**, the chapter's **people and places** and the **map** are kinds of pane too,
each opened from Study in the window's bar or from the palette, and so are the verse in every
**translation** (`TranslationsPane`, `kind: "translations"`, `verse_in_translations`), the
**cross-references** (`CrossReferencePane`), the **themes** (`ThemesPane`, `kind: "themes"`: the
topics of the topical index, those most looked for first, `theme_names`; a topic opened at its key
verses, `theme`; and those that name the chapter's verses, `chapter_themes`) and the **Hebrew and Greek** words (`WordsPane`,
`kind: "words"`): a verse of the King James Version, whose words carry Strong's numbers, word by
word with the lexicon's entries (`lexicon_entries`), and all there is on one word: its entry, the
words related to it and every use of it with its English there (`WordPage`, `word_study`). The
translations, the cross-references and the words show one verse at a time (`useStudiedVerse` in `VerseHead.tsx`): the
one picked or gone to in the text, until a passage opened from the pane sends the text elsewhere.

**Commentary** (`kind: "commentary"`):
`CommentaryPane` in `apps/desktop/src/components/CommentaryPane.tsx`. It takes the place to
follow (`place`: book, chapter and the verse being read, if any) and a callback to go to a
passage (`onGo`), and optionally the translation's `books` to name places with and a
controlled `commentary` id with `onCommentaryChange`. It loads its own entries
(`commentary_chapter`), switches between the bundled commentaries (Matthew Henry's Concise
first, then Jamieson-Fausset-Brown), marks and scrolls to the entry on the verse being read,
and credits the commentary at its foot. It fills the height it is given and scrolls inside.

Commentaries number verses as the KJV does, and the pane follows the verse by the same
numbers whatever the translation. Swedish 1917 numbers about a hundred chapters differently
(most psalms with a title count it as verse 1; Job 38–41, Daniel 3–4 and a few others shift),
so there the marked entry can be a verse or two out until a versification mapping exists.

**The map** (`kind: "map"`, one at a time, under Study in the window's bar or the command "Show
the map") is a map of the Bible
lands as a pane of its own: `MapPane` in `apps/desktop/src/components/MapPane.tsx`, with its
arithmetic in `apps/desktop/src/map.ts`. It draws the shapes of `content/bible-lands.json` (the
same as a card's small map, 10–55°E and 20–45°N) and every place with a point, from the command
`places_on_map` (`Study::places_on_map`: id, name, point, how many verses name it, and whether
the point is a neighbour's). It follows the chapter being read through `chapter_names`: those
places are marked and listed over the map, and when a new chapter's places are not all in
sight the map moves to them, across at the same zoom if they fit, out just far enough if they
do not, never in; on a long way it draws back halfway so both ends show. It opens on the land
of Israel. Dragging pans, the wheel, a pinch, the buttons, `+` and `−` zoom (the closest is
about a thousand pixels to a degree; the farthest has the whole cut filling the pane); with
the map focused the arrow keys pan and `0` frames the chapter. Names are written by importance
(the place picked or pointed at, the chapter's, then the most named) wherever they do not run
into one already written, so the closer in, the more names. A place pressed opens its card
(`PeoplePlacesCard`, without its own small map) over the map, and a verse in it goes there.
While its tab is hidden the map draws nothing and keeps where it was.

## Windows of their own

A window of its own (`src-tauri/src/own_windows.rs`, `windows.ts`) is the whole app, opened on
one text: its address names the translation and the chapter (`?window=pane-1&translation=kjv&book=JHN&chapter=3`),
and `remember.ts` starts it from those, with a fresh workspace and the notes closed. It keeps
nothing of its own, so it never moves the main window's text or layout; how the app looks is
shared. The window is framed as the main one is, and its label (`pane-…`) is named in the
capabilities next to `main`.

- **One notebook.** A note, highlight or mark made in one window shows in the others: each tells
  the others when it writes (`notebook-written`), and they read the notebook again. Only the
  main window syncs and looks for updates; it hears the others' writes too, and tells them when
  a sync brought changes in.
- **One translation being read.** The Rust side keeps one translation that search and the book
  list go by, so each window takes it back for its own text when it comes to the front, and
  every pane names its translation when it asks for a chapter.
- **Made off the main thread.** `open_window` is an async command: on Windows a window made from
  a command on the main thread never loads its page.

## Built from parts

Each feature registers what it adds in one place: a **kind of pane**, a **command** (for the
palette and a key), an entry in the **right-click menu**. The app's own features are built that
way, so that a plugin system later is mostly opening that door to others. A theme system fits
the same way, since every colour is already a token in `styles/app.css`.

## How it is built

- **Our own split tree, not a docking library.** dockview was the candidate. Its tabs are
  dragged with the browser's drag and drop, which Tauri takes over on Windows for dropping files
  on the window (`dragDropEnabled`, on by default); turning that off would cost file drops, which
  importing Bibles may want. Ours drags with pointer events, which work with no setting, look the
  way the rest of the window looks, run in the tests, and add no dependency. It is about 400 lines
  (`workspace/tree.ts`, `components/Workspace.tsx`).
- **The tree** (`workspace/tree.ts`) is splits (a row or a column of children, with each child's
  share of the room) and groups (a pane: its tabs and the one shown). Plain functions change it
  and tidy it: an empty pane goes, a split of one becomes its child, a split inside one of the
  same direction joins it. The panes are drawn flat, each by its id at the place the tree gives
  it (`layout`), so rearranging never draws a pane afresh and it keeps its place in the text.
- **The workspace store** (`workspace/store.ts`, saved as `bible.workspace`) holds the tree, the
  tabs and the **lead**, the text pane last used. A text tab has its translation, layout, width
  (in rem, or full), whether it is linked, and its place. The first launch takes the layout,
  width and translation the reader had before.
- **The reader's store** (`store.ts`) keeps the lead's view where it always was (`page`,
  `reading`, `focus` and the library's translation and books), so everything that knew one page
  still works on the pane being read; the other panes' views are in `views`, by tab. When the lead
  changes, the two swap and the app's own translation follows the lead (search, the book list).
  The other panes ask for chapters in their own translation (`get_chapter` and `list_books` take a
  `module`).
- **Pressing or focusing anywhere in a pane** makes it the one in use, and a text pane the lead:
  Go to, the palette, search results, the keys and read aloud then act on it.
- **Following**: going somewhere in the lead takes the linked text panes there too, if their
  translation has it. Linked panes at the same chapter scroll by verse (`workspace/scrolling.ts`):
  the verse at the top of the one scrolled, and how far into it, is brought to the top of the
  others; a verse one translation lacks lands at the end of the verse before.
- **The notes pane is the notes being open**: opening the notes adds the pane, closing its tab
  closes them (`workspace/wiring.ts`). The other study tools are panes and nothing more; their
  buttons read the workspace (`paneState` in `study.ts`), and what each shows is in
  `components/StudyTools.tsx`, the same in a pane and in the phone's Study.
- **The registry** (`workspace/registry.ts`) holds the kinds of pane, the commands (title, words
  to find it by, keys, when it can run) and the right-click entries. The app's own are in
  `workspace/builtins.tsx`: the text, notes and search panes; the palette, book list, search,
  notes, open beside, search in a pane and the three arrangements as commands with their keys;
  open beside, link and close on a tab's right-click menu. The keys of every command are handled
  in one place (`App.tsx`), and the palette finds commands by name.
- **Text width by dragging** (`workspace/width.ts`, `components/WidthHandles.tsx`): within 1.5rem
  of narrow, medium or wide it snaps; within 1.5rem of the pane's edge it is full; it never goes
  below narrow. The arrow keys step between the four, and a double-click goes back to medium.

---

name: Sinai
description: A calm desktop Bible reader whose colour follows the part of the Bible being read.
colors:

    accent-law: "oklch(0.5 0.144 155)"
    accent-history: "oklch(0.5 0.144 80)"
    accent-poetry: "oklch(0.5 0.144 305)"
    accent-prophets: "oklch(0.5 0.156 38)"
    accent-gospels: "oklch(0.5 0.156 258)"
    accent-letters: "oklch(0.5 0.12 200)"
    accent-revelation: "oklch(0.5 0.156 352)"
    accent-apocrypha: "oklch(0.5 0.078 270)"
    accent-gospels-dark: "oklch(0.8 0.13 258)"
    accent-mark-gospels: "oklch(0.58 0.13 258)"
    accent-deep-gospels: "oklch(0.34 0.107 258)"
    on-deep: "oklch(0.965 0.008 85)"
    ground-inset: "color-mix(in oklab, oklch(0.925 0.01 85) 78%, oklch(0.925 0.07 258))"
    ground-edge: "oklch(0.94 0.009 85)"
    ground-dark: "oklch(0.165 0.006 85)"
    pane: "oklch(0.958 0.008 85)"
    pane-dark: "oklch(0.19 0.006 85)"
    raised: "oklch(0.985 0.005 85)"
    raised-dark: "oklch(0.235 0.007 85)"
    line: "oklch(0.885 0.01 85)"
    line-dark: "oklch(0.285 0.007 85)"
    line-strong: "oklch(0.81 0.012 85)"
    line-strong-dark: "oklch(0.37 0.009 85)"
    ink: "oklch(0.2 0.008 85)"
    ink-dark: "oklch(0.93 0.008 85)"
    muted: "oklch(0.43 0.012 85)"
    muted-dark: "oklch(0.74 0.01 85)"
    faint: "oklch(0.5 0.012 85)"
    faint-dark: "oklch(0.66 0.01 85)"
    scripture-ink-dark: "oklch(0.88 0.008 85)"
    words-of-jesus: "oklch(0.47 0.15 27)"
    words-of-jesus-dark: "oklch(0.8 0.075 27)"

typography:

    display:
      fontFamily: "Literata Variable, Charter, Sitka Text, Georgia, serif"
      fontSize: "46px"
      fontWeight: 560
      lineHeight: 1.08
      letterSpacing: "-0.022em"
      fontVariation: "'opsz' 46"
    title:
      fontFamily: "Literata Variable, Charter, Sitka Text, Georgia, serif"
      fontSize: "24px"
      fontWeight: 500
      letterSpacing: "-0.012em"
    body:
      fontFamily: "Literata Variable, Charter, Sitka Text, Georgia, serif"
      fontSize: "19px"
      fontWeight: 400
      lineHeight: 1.72
      fontFeature: "'onum'"
      fontVariation: "'opsz' 15"
    note:
      fontFamily: "Literata Variable, Charter, Sitka Text, Georgia, serif"
      fontSize: "14.5px"
      lineHeight: 1.5
    interface:
      fontFamily: "Inter Variable, Segoe UI, system-ui, sans-serif"
      fontSize: "13px"
      lineHeight: 1.45
      fontFeature: "'cv11', 'ss03'"
    headline:
      fontFamily: "Inter Variable, Segoe UI, system-ui, sans-serif"
      fontSize: "13px"
      fontWeight: 600
      lineHeight: 1.4
    label:
      fontFamily: "Inter Variable, Segoe UI, system-ui, sans-serif"
      fontSize: "11.5px"
      fontWeight: 600
      fontFeature: "'tnum'"
    caps:
      fontFamily: "Inter Variable, Segoe UI, system-ui, sans-serif"
      fontSize: "11px"
      fontWeight: 600
      letterSpacing: "0.12em"
      textTransform: "uppercase"

rounded:

    note-marker: "4px"
    key: "5px"
    row: "6px"
    icon: "7px"
    field: "8px"
    card: "10px"
    pane: "12px"
    dialog: "16px"
    dot: "9999px"

spacing:

    inset-gap: "8px"
    bar-height: "44px"
    sidebar-width: "264px"
    page-top: "108px"
    page-side: "56px"
    page-bottom: "120px"
    title-gap: "40px"
    measure-narrow: "44rem"
    measure-medium: "52rem"
    measure-wide: "68rem"

components:

    icon-button:
      textColor: "{colors.muted}"
      rounded: "{rounded.icon}"
      size: "28px"
    go-to-field:
      textColor: "{colors.faint}"
      rounded: "{rounded.field}"
      height: "32px"
    book-row:
      textColor: "{colors.ink}"
      typography: "Literata Variable 15px"
      height: "32px"
    chapter-cell:
      textColor: "{colors.muted}"
      rounded: "2px"
      height: "28px"
    note-card:
      backgroundColor: "{colors.raised}"
      textColor: "{colors.ink}"
      typography: "{typography.note}"
      rounded: "{rounded.card}"
      padding: "11px 13px"
      width: "300px"
    palette:
      backgroundColor: "{colors.raised}"
      rounded: "{rounded.dialog}"
      width: "540px"
    next-chapter:
      backgroundColor: "{colors.accent-deep-gospels}"
      textColor: "{colors.on-deep}"
      rounded: "4px"
      padding: "20px 24px 24px"

---

# Design System: Sinai

The tokens above are resolved for the Gospels hue (258) so they can be read and checked. In the
app every neutral and accent is computed in `apps/desktop/src/styles/app.css` from two live
numbers, `--accent-h` and `--accent-c`, and from `light-dark()`. Use the CSS custom properties
(`--ink`, `--accent` and so on) or their Tailwind names (`text-ink`, `bg-accent-soft`), never the
literal values.

## Overview

**Creative North Star: "Ink and Paper, Marked in the Colour of the Book"**

A quiet reader finished to the standard of Linear, Raycast, Arc and Craft (the owner's craft
bar), with the calm, raw feel of a well-set printed page. The window is warm paper and ink, with
a fine grain, hairline rules and small spaced capitals for labels. Its act of identity is
colour, used sparingly and boldly: each of the eight parts of the canon owns a hue, and that
colour marks progress (the strip of every chapter read, the chapter numeral set large on home),
fills one block, the way on at the end of a chapter, and inks one print, the book's own on home
and on its page. Moving to another part turns those marks
to the new colour. The mark (a mountain, after Mount Sinai) only signs the window, quietly, in the
few places listed under [The mark](#the-mark).

The page is the product. Scripture and anything named as scripture is set in Literata; everything
that operates the app is set small in Inter, so the chrome stays out of the way. Density is low,
motion is brief, and there are two choreographed moments: a chapter settling into view, and a
chapter marked read. Light and
dark are equal citizens. Nothing is churchy, ornamental, heavy or moody: the paper is a colour
and a grain, never a texture of old pages.

**Key Characteristics:**

- Colour comes from the canon section being read, never from a fixed brand colour.
- Neutrals are warm paper and ink (hue 85) in every section; the colour is in the marks.
- A fine grain lies over the ground and the page, so they read as paper, not as a screen.
- Every book has a block print, one scene from it, in one ink: its part's colour. Every
  milestone has a small square one.
- Serif for the text, sans for the tools.
- Two window styles: Inset (default, the page as a raised sheet on a ground cast with the
  section's colour) and Edge (flat panes, hairlines, a thin accent line along the top of the
  page).
- The reader chooses the text layout (verse by verse by default, or paragraphs) and the text
  width (narrow, medium by default, wide, full), whether the words of Jesus are in red (the
  default) or like the rest of the text, and whether section headings are shown (the default) or
  hidden. An English translation with no headings of its own in a chapter (the KJV) shows the
  Berean Standard Bible's at the same verses; hidden, they are left out before the text is laid
  out, so it keeps its own paragraphs.

## Colors

One live accent per screen, drawn from the section, laid over warm paper and ink.

### Primary

- **Section accent** (`--accent`): the hue of the section being read. Lightness is fixed by the
  theme (0.5 in light with chroma raised by 1.2, 0.8 in dark); hue and chroma come from
  `apps/desktop/src/sections.ts`. The eight are Law (155), History (80), Poetry (305), Prophets
  (38), Gospels and Acts (258), Letters (200), Revelation (352) and Apocrypha (270, half the
  chroma of the others). Used for the chapter numeral in titles, section marks, the ring of the
  chapter being read, verse numbers (mixed 70% with `--faint`), the focus ring, text selection
  (32%), the caret and an open footnote marker.
- **Accent ink** (`--accent-ink`): text on a solid accent fill (buttons on a book page or a plan).
- **Accent soft** (`--accent-soft`, 15% of the accent): the current book row, chapters read in
  the book list, the active palette row, an open footnote marker.
- **Accent mark** (`--accent-mark`, 0.58 in light, 0.68 in dark): the colour set large or in
  marks: the strip of chapters read, meters, the numeral on home.
- **Accent deep** (`--accent-deep`, with `--accent-echo` and `--on-deep`): the one large fill, the
  next chapter at the end of a chapter, and the small block pressed when a chapter is marked read. Deep enough in light and dark that paper-coloured words
  (`--on-deep`) sit on it; the echo is the numeral set behind them.
- **Wash** (`--wash`): a pastel of the section hue in light, a thin mix of the accent in dark: the
  soft radial in the top-left of the Inset ground.

### Secondary

- **Words of Jesus** (`--jesus`): a red at a fixed hue (27), deeper in light and quieter in dark.
  It does not follow the section. It is a property of the text, used only by `.mark-words-of-jesus`.
  A chapter where Jesus speaks says what the red means once, in a quiet 13px sans line under the
  title ("The words of Jesus are in red.", those three words in the red); with the red turned off
  the line goes too.

### Neutral

- **Ground** (`--ground`): the window behind everything, warm grey paper. In Inset it is mixed
  22% with the section's hue (24% in dark), so the window still takes the colour of the part
  being read; in Edge it is the plain paper.
- **Pane** (`--pane`): the reading page, a lighter paper, and the base for the translucent top
  bar.
- **Grain** (`--grain`; the reader can turn it off, "Paper grain"): a fine noise (an SVG turbulence as a data URI, dark specks in light,
  light ones in dark) laid over the ground and the page as the first background layer. It is
  felt, not seen; never stronger, never on floating surfaces or under text that is small.
- **Raised** (`--raised`): anything floating above the page: palette, menu, footnote card, the
  selected option of a segmented control.
- **Line / Line strong** (`--line`, `--line-strong`): hairlines; the strong one edges floating
  surfaces and hovered fields.
- **Ink / Muted / Faint** (`--ink`, `--muted`, `--faint`): primary text, secondary text and
  labels, and the quietest text (counts, placeholders, keys). The faint ink still reads at 4.5
  to 1 on the page, on a raised surface and on the ground of every part of the Bible. On a row
  picked out by a fill (the book list's current book, the palette's row) it would not, so there
  it gives way to the muted ink.
- **Scripture ink** (`--scripture-ink`): equal to `--ink` in light; in dark a step softer (0.885)
  so light-on-dark text does not glare.
- **Hover / Active** (`--hover`, `--active`): 6% and 10% of `--ink` over transparent, so they
  work on any surface.

### Named Rules

**The Section Colour Rule.** Hue and chroma come only from `sections.ts`, through `--accent-h` and
`--accent-c`. Never write a hue into a component. New UI picks up the section colour by using the
tokens.

**The Wear Your Own Colour Rule.** Anything that stands for one particular section, whatever is
being read (a sidebar group, a palette row, later a search result or a highlight list entry),
sets `--accent-h` and `--accent-c` inline to that section's values and carries the `tint` class,
which re-derives the accent tokens for that subtree.

**The Short Way Round Rule.** The root hue is set only by `App.tsx`, which turns it the short way
round the wheel (so it may run past 360 or below 0). The registered properties animate the change
over 700ms. Do not set the root `--accent-h` to a section's hue directly.

**The Paper and Ink Rule.** Every neutral is warm paper or ink at hue 85, never Tailwind's
greys. A new surface colour is defined in `app.css` beside the others. The section's colour goes
into marks, rules and the one deep block, not into the neutrals.

## Typography

**Display Font:** Literata Variable (with Charter, Sitka Text, Georgia), optical size axis loaded

**Body Font:** Literata Variable for scripture; Inter Variable (with Segoe UI, system-ui) for the
interface. Literata has Greek but no Hebrew: Noto Serif Hebrew Variable follows it in the serif
stack, and its file loads only when a Hebrew word is shown.

**Character:** a bookish, slightly warm text serif carried by a neutral, compact interface sans.
The serif belongs to the Bible text; the sans belongs to the tool.

### Hierarchy

- **Display** (560, 46px, 1.08, optical size 46): the chapter title, book name in ink and the
  numeral in the accent at weight 400. 38px in a narrow window.
- **Title** (400, 36px, 30px in a narrow pane): the next chapter at the end of a chapter, which
  names it the way a title does; 44px for the name of one of home's pages (38px in a narrow
  pane).
- **Body** (400 in light, 370 in dark, 19px, 1.72, optical size 15, old-style figures): scripture.
  17.5px in a narrow window. Paragraphs space by 1.05em; poetry hangs its wrapped lines 1.5em
  further in per level (up to four levels).
- **Note** (14.5px, 1.5): footnote text in the footnote card, in the serif because it is part of
  the text.
- **Interface** (13px, 1.45, Inter with `cv11` and `ss03`): all app chrome. Sidebar books, menus,
  the top bar.
- **Headline** (600, 13px, muted): section headings inside scripture, in the sans so they read as
  editorial apparatus, not as the text. Psalm titles are serif italic in muted.
- **Lead** (serif italic, 0.84em of the text, 1.6, muted): a chapter's summary, where the
  translation prints one (Svenska 1917), as a quiet paragraph under the title and 1.9em above
  the text. Smaller than scripture so it reads as said about the chapter, not as the chapter;
  a psalm's title below it keeps its own size. Where the summary starts a chapter of the
  translation partway through the versification's chapter, it stands in the text 2.4em below
  the verse before. It is never read aloud, searched or numbered.
- **Label** (600, 11.5px, tabular figures): verse numbers in the margin, chapter counts. Inline
  verse numbers in paragraph layout and footnote markers are 10.5px, raised.
- **Caps** (`.caps`: 600, 11px, uppercase, 0.12em spacing, muted): the labels that head a block,
  in a few named places only: the date and each row's kind ("Read · 4 min") on Today, the home
  panels' headings, the book list's part names, "End of John 3" and "Next" at the end of a
  chapter.

### Named Rules

**The Serif Is Scripture Rule.** Literata is used for the Bible text and for things that name a
place in it as a title would (chapter title, the book list's names, the next chapter, footnote
card). Buttons, labels, menus and fields are Inter.

**The Caps Rule.** Small spaced capitals label a block; they are never a title, a button or a
sentence. Use `.caps` only in the places listed under Caps above; everything else is sentence
case at its natural size.

## Layout

A sidebar (264px) beside a reading pane. The sidebar head and the top bar are both 44px tall so
the "Go to" field and the bar's controls sit on one line. The sidebar slides out (margin and fade
over 360ms) to leave the page alone.

**On a computer the reading pane is a workspace** (`styles/workspace.css`,
[docs/workspace.md](docs/workspace.md)). Beside the sidebar, the window's own bar (44px, the
line of the sidebar head) holds what belongs to the whole window: the book list toggle, the
[places](#navigation) (Today, Read, Learn, Watch, Explore, Plans, Stats, Yours), while reading the place
being read as a button that opens Go to, and at its right three [named buttons](#buttons): Read aloud, Study and
View. Below it the panes. Text panes are pages: in Inset each is its own card (12px radius, the
pane shadow) with 8px of ground between them, and that ground is the border that is dragged; in
Edge they are flat and meet at 1px hairlines, with a wider grip than they show, and only the
pane being read wears the accent line along its top. Notes and search panes rest on the ground,
as the notes always have. Each pane has a 38px strip of tabs; over text it floats like the top bar
(pane at 72%, 16px blur, hairline once scrolled). A lone pane on one of home's places shows no
tab there: the window's bar already names it. A tab is 12.5px Inter with a dot of its
section's colour, or a tool's icon; where there is no room for the names, the tools not shown are
their icons alone. With several tabs the one shown sits on a hover chip, and with several texts the
one being read has a 1.5px line of its colour beneath it. A text pane that is not being read keeps
its own section's colour. A tab being dragged is a small raised chip by the pointer; where it
would land is a soft accent wash with a 1.5px accent border (12px radius in Inset, 2px in Edge).
The text width handles are a 2px grip, 44px tall, at the middle of each margin: hairline grey
while the pane is pointed at, the accent when held, with the width in a small raised label at the
top. On a phone none of this is drawn.

In Inset the pane sits 8px in from the window edges with a 12px radius; in Edge it meets the
sidebar with a 1px hairline and runs to the window edges.

The top bar floats over the text (pane at 72% with a 16px blur); its bottom hairline appears only
once the text has scrolled more than 8px.

**The title bar is the heads.** On Windows and Linux the window has no system frame
(`decorations: false`, with `shadow: true` for Windows 11's rounded corners and shadow). The
sidebar head, the top bar and the notes head together are the title bar: their empty parts
drag the window (`data-tauri-drag-region`), a double-click maximises and restores, and nothing
interactive drags. In Inset the ground around the page drags too, and the 9px above the heads
belongs to them. Minimise, maximise and close sit in the top right on the line of the bar: in
the window's corner in Edge, in the page's corner (9px in) in Inset. The top bar keeps 144px
clear for them while it reaches the right edge; with the notes open they sit over the notes, whose
head steps down a line (44px) so the line above it is title bar. `main.tsx` sets
`data-frame="own"` on the root for this; the styles are in `styles/window.css`.

On macOS the system's traffic lights stay, over our own heads (`tauri.macos.conf.json` turns
decorations back on with `titleBarStyle: "Overlay"` and `hiddenTitle: true`, and repeats the
window, since Tauri replaces the list: keep the two in step). `main.tsx` sets
`data-frame="overlay"`. The lights sit at the left of the sidebar head, placed by
`trafficLightPosition` (x 18, y 33), which Tauri fixes when the window is made; so in both looks
the sidebar head and the window's bar are 53px, a 9px band over the 44px line, and the lights
sit on that line. The head gives them 84px: the Go to field starts after them and drops its ⌘K
hint, and with the sidebar closed the window bar's toggle starts after them instead. The heads
drag as on Windows, and no controls of our own are drawn. On iOS there is no title bar.

The page column is centred, capped at `--measure` and padded 108px top, 56px sides, 120px bottom.
The reader sets the width: narrow 44rem, medium 52rem (default), wide 68rem, full (no cap), or in
the workspace any width from narrow up, per pane. Do not add another cap inside it.

In verse-by-verse layout each verse is a two-column grid: a 2.25rem margin column for the number,
pulled out into the page's left padding, and the text. Verses are 0.5em apart; one that opens a
paragraph or stanza is 1.3em apart. The reading pane is a size container named `reading`: below
600px the margins give way first (padding 92px 28px 96px, verse numbers back inside the column),
then the type (title 38px, scripture 17.5px).

The end of a chapter starts 72px below the text with a rule in ink; see
[Read and favourites](#read-and-favourites).

## Elevation & Depth

Mostly flat. Depth comes from the Inset ground versus the pane, from translucency in the top bar,
and from two shadows.

### Shadow Vocabulary

- **Pane** (`--shadow-pane`): a 1px contact shadow plus a long soft fall, tinted with the section
  hue in light and black in dark. Only on the Inset page.
- **Pop** (`--shadow-pop`): three stacked layers for anything floating over the page: the palette,
  the bar's menus, the right-click menu, the footnote card.

### Named Rules

**The Two Shadows Rule.** A surface either rests in the window (no shadow, or the pane shadow in
Inset) or floats over it (pop). There is no third level.

## Shapes

Gently rounded and small: 2px for the book list's rows and chapter cells, the marks and the
block pressed at a finished chapter, 4px for
footnote markers, Mark as read and the next-chapter block, 5px for keys, 6px
for other rows, 7px for icon buttons, 8px for fields, 10px for the footnote card, 12px for the
Inset pane and the menu, 16px for the palette. Section markers are 7px dots (8px in the palette),
and 7px squares in the book list. Borders are 1px
hairlines. In Edge the top of the page carries a 1px accent line that fades out at both ends.

## Components

### Buttons

- **Icon button:** 28px square, 7px radius, muted icon. Hover or open turns the icon to ink on the
  hover tint; pressed uses the active tint; disabled sits at 35% opacity. Lucide icons at 15–17px,
  stroke 1.75.
- **Named button** (window bar; `.bar-button`): 28px tall, 7px radius, a 15px icon and one or two
  words in Inter 12.5px medium, muted; a 12px chevron where it opens a menu. Hover and open as the
  icon button. There are three, always: Read aloud (Stop, in the accent, while reading), Study and
  View. Others stand to their left only while they are of use: Search while the book list and
  its field are away, Update when there is one, Not synced when sync has failed. **A new feature
  goes into Study or View, never into the bar**: a row of icons no one can name is what this
  replaced. The words give way to the icons alone where the bar is short of room (see Places).
- **Segmented control** (View): options sit in a hover-tinted track; the chosen one is
  a raised chip with medium weight.
- **Zoom** (View's first row; "Text size" on a phone): the same track with minus, the size
  in per cent and plus; pressing the per cent goes back to 100%, and an end that is reached sits at 35%
  opacity. 80 to 200%, in eight steps. In the app on a computer it zooms the whole window. Elsewhere
  only the text to read grows (scripture, the chapter's guide, notes, commentary and the other study
  text), never the chrome or a title; verse numbers grow half as much. A window zoomed in until it
  is as narrow as a phone takes the phone's layout, its title bar standing where a notch would.
- **Study** (window bar): a 268px raised menu of every study tool, 44px rows: its icon, its name in
  ink over what it is for in faint 11.5px ("Other places on the same thing"). One in the workspace
  has its icon and a check in the accent. A press closes a pane in sight, brings one that is
  behind another tab of its pane to the front, and opens one that is not there. While the chapter
  has notes out of sight, the button's icon wears a 5px accent dot.
- **View** (window bar): a 272px raised menu: the zoom, verse by verse or paragraphs, the text
  width, the theme; then Panes, three hairline tiles (54px, an icon over Text alone, Two texts,
  With notes) that lay the panes out in one press; and at the foot All settings. A pane has text
  options of its own (the T in its strip) only while there are two texts to tell apart.
- **End-of-chapter link:** the next chapter's name in the serif at 24px, muted, with the numeral in
  the accent and a faint arrow. Hover inks the text, colours the arrow and moves it 4px right. It
  replaces a Previous and Next pager; previous and next live in the top bar and on Alt+Left and
  Alt+Right.

### Inputs / Fields

- **Go to field** (sidebar): a 32px button that looks like a field, pane at 60% with a hairline,
  faint text, a search icon and the platform shortcut keys. Hover strengthens the border and
  text. It opens the palette.
- **Palette input:** borderless 15px text on the raised dialog, faint placeholder.
- **Search field** (sidebar, while searching): the same 32px shape on the plain pane with a
  `--line-strong` hairline that goes to faint while focused, a search icon and a small close
  button. The field's own clear button is hidden.
- **Focus:** a 2px accent outline, 2px offset, on every focusable element.

### Navigation

- **Places** (`components/Places.tsx`, `src/places.ts`): the app's seven places as plain
  words across the window's bar, after the book list toggle: Today, Read, Learn, Watch, Explore, Plans,
  Stats, Yours. Inter 12.5px at 500, muted, ink under the pointer; the one showing is in ink
  with a 5px square in `--accent-mark` under it, as in the dock, which glides to the next one
  shown (see Motion).
  Today, Learn, Watch, Explore, Plans, Stats and Yours are [home's pages](#home-and-book-pages); Read
  is the text where the reader last was, and a book's own page counts as reading. While
  reading, the place being read follows them after a 14px hairline. Where the bar is short of
  room the part of the Bible goes first (under 980px), then the buttons' words (840px, or 870px
  while the book list is closed and Search stands among them), then the place being read
  (680px). A book's name too long for the room is cut short before any of the places is, and
  keeps its whole name in its tooltip and for a screen reader. The places stay, scroll where even
  they do not fit, and bring the one showing into sight. An [update](#updates) on offer or a sync
  that fails (Not synced) takes up to 120px of the bar, so each goes that much sooner (1100px,
  960px or 990px, 800px), and under 650px the places stand 6px closer together. With both, Not
  synced is its icon alone. With other tabs or panes beside it, a home page's tab carries its
  place's name and icon. On a phone the dock stays the navigation, and the same words without
  Read stand at the left of the bar over home's pages. The palette lists the places too.
- **Book list** (an index): each part as a 32px heading: a 7px square in the part's
  colour, its name in caps, a chevron on hover, over a 1px rule in ink. Its books are 32px rows
  on hairlines: the name in Literata 15px ink, a 32px meter of chapters read and the count in
  faint tabular figures, "9/24" with the read share in the accent, or a check and the count once
  the book is read. The book being read has the soft accent and its name at 560.
- **Chapter grid:** under the current book, seven columns of 28px cells, 2px radius, muted.
  Chapters read are on the soft accent in ink at 600; the chapter being read has a 1.5px accent
  ring inside.
- **Top bar** (a narrow pane's on a computer): sidebar toggle; a place button (section dot,
  section name, chevron, book and chapter in ink) that opens the palette; then on the right the
  translation, previous, next, read aloud, the study button and the appearance menu. The study
  tools share one button: it opens them at the tool used last and wears that tool's icon and
  name ("Show the map").
- **Dock** (a phone; `components/Dock.tsx`): a phone has no sidebar. It stays a phone on its side.
  An ink slab floats 14px
  from the sides and the foot (above the home indicator): 60px tall, 8px radius, `--ink` with
  its words and icons in `--pane`, so it is paper on ink in light and ink on paper in dark.
  It goes between four places: Home (which opens Today), the place being read, Books and Study.
  Home, Books and
  Study are 54px icon buttons at 55% paper; the place showing is full paper with a 5px square
  in `--accent-mark` under it. Between them, the place being read fills the rest: a 7px square
  in the book's colour, the book and chapter in Literata 17px and a chevron, on an 8% paper
  wash (15% while it is the place showing). From elsewhere it goes back to the text; on the
  text it opens the chapter sheet. Which place shows comes from the state already there:
  Study while the study tools are open, Books while the book list is or a book's page shows.
- **Folded dock:** reading on down the text (24px of travel), the dock folds to a 42px ink
  pill centred at the foot: the square, the place in Literata 15px and "· 4 min left" (from
  the words left at 220 a minute) in 12px at 60%, over a 2px line in `--accent-mark` as far
  through the chapter as the reader is. The top bar slides up out of the way with it, and leaves
  a strip of its own glass behind the clock and the battery, so the text never runs through
  them. Going back up, the top of the chapter, the last 160px and a new chapter bring both back;
  a press on the pill does too. They cross-fade in 220ms; under reduced motion they snap.
- **Selecting verses on a phone:** the selection bar takes the dock's place at the foot of the
  screen until the verses are let go; read aloud's controls stay above it, where the dock was. A
  verse picked where the bar comes up scrolls clear of it.
- **The phone's top bars:** over the text, read aloud on the left and the translation and
  appearance on the right; the place, the chapters and the study tools are the dock's. Over
  home, its places at the left (Today, Learn, Watch, Explore, Plans, Stats, Yours: 14px, 44px tall,
  6px at each side so the six stand side by side at 375px, the square under the one showing) and Settings at the right. Over a book's page, "‹ Books" at the left, back to the books.
- **Books and Study** (phone): screens of their own over the page, on the pane colour with the
  grain, ending above the dock; they fade in and out in 160ms. Books has the title in Literata
  34px, then Go to or search as a 44px field, then the index as on a computer without its
  foot. Study is below.
- **Sheets** (phone): a raised card rising from the foot over a 32% ink scrim, 14px top corners,
  a 36px grabber; Escape, the scrim, a choice and a pull downwards close it. The chapter sheet
  heads with the part in caps, the book in Literata 30px and "2 of 21 read", then the chapter
  grid, then "Either side" with the books before and after as index rows (a press shows their
  chapters) and an "All books" row to the Books screen. The settings are a sheet of full height
  (below).
- **Translation menu:** the abbreviation in faint 12px medium with a small chevron; hover or open
  inks it on the hover tint. It opens a 248px raised list headed "Translation": each row is the
  full name in ink over the abbreviation and language in faint, 44px tall; the one being read
  has the soft accent and an accent check. With one translation it is a plain faint label.
- **Palette** (Ctrl+K or Cmd+K): a 540px raised dialog at 16vh over a tinted, lightly blurred
  scrim. Rows are 40px with the section dot, the place in ink and the section name (or why it is
  offered) on the right; the active row gets the soft accent. A footer lists the keys. With
  nothing typed it offers the next and the previous chapter, then the places other than the one
  showing, each with its icon. Words with
  letters in them add a "Search for “…”" row after the places, with a text-search icon and the
  number of verses it would find; when no place matches, it is the first row. A chapter the book
  does not have offers the nearest one, with why on the right ("There is no John 25"). Words no
  verse has are followed by a search for what may have been meant ("Did you mean “love your
  enemies”?") and by the theme they name, with the tag icon ("Verses on this theme").
- **Search panel:** the sidebar widens from 264px to 328px and shows a count ("312 verses in 41
  books"), then the verses found grouped under each book's section-dot heading with its count.
  A result is the chapter and verse in the section's colour (11px semibold, right-aligned in a
  2.6rem column) beside the verse in Literata 13.5px, cut to three lines and started shortly
  before the first found word. A run of found words is one soft-accent highlight. The result
  that was opened keeps the soft accent fill. Before anything is typed, the panel lists what a
  search can say. When nothing is found and a word looks misspelt, the count's line goes on "Did
  you mean love your enemies?", with those words in the accent, to search for them.
- **A theme, quoted:** above the books, when a search asks about a theme ("about forgiveness"):
  a heading row like a book's, a tag icon in the accent and "Forgiveness: key verses"; then its
  five best passages, each the passage in
  the accent at 11px semibold and, faint after a dot, what the line says ("Of enemies"), over its
  words in Literata 13.5px cut to three lines (three verses at most, "…" where it is cut). Last,
  "All of Forgiveness, in Themes" in muted 12px with an arrow that moves on hover, which opens
  the themes at it (the drawer on a phone).

- **Passages in a study pane** (`PassageList`): one row a passage, all of it pressed, pulled 10px
  out on either side so the words line up with the pane. The name (12px semibold) wears the colour
  of its own part of the Bible, over its words in Literata 14.5px (eight lines at most). The one
  being read keeps its soft accent. Ten show at first; "Show 20 more", a hairline button with "10
  of 58" in faint at its end, brings the rest.
- **The verse a pane is on** (`VerseHead`), in the translations, the cross-references and the Hebrew and Greek: its
  name in Literata 22px with ‹ › at the end of the line. It opens at the verse picked, or the
  first on screen. While the text is elsewhere, a soft accent
  band over it holds the way back (semibold ink) and the way on (muted).
- **Translations pane:** the verse in every translation, the one being read first: its name in Inter
  13px semibold over the words in Literata 15.5px, 22px apart with no lines or cards between. A
  translation that numbers the verse otherwise has its own number after its name in faint. One that
  leaves it out says so in faint; one Sinai cannot match for certain says that under it in muted.
- **Cross-references pane:** the verse and its words in Literata 15.5px, "23 places on the same
  thing" with one muted line on how to use the list, then the passages.
- **Hebrew and Greek pane:** the verse as tiles that wrap, each the original (Literata or Noto Serif
  Hebrew, 21px), how it is said (italic 12px, muted) and the English (14.5px, in the accent). Words
  with nothing behind them stand on the English's line in faint. A word's page has the word at 38px,
  then Inter 13px semibold headings over what it means, where it comes from and how it is used: the
  ways the KJV puts it as hairline pills with their counts, and its books as rows with a 6px bar in
  the accent, their names and counts beside it in text colours. A pill or a book pressed takes the
  soft accent and narrows the verses, in which the word is semibold ink.
- **Themes pane:** a field, then Whole Bible / John 3 as a segmented control. The whole Bible is the
  hundred themes most looked for, plain names in Inter 13px in two columns under faint headings on
  hairlines, then a hairline button "All 5,323 themes, A to Z" (a grid of letters over the names).
  A theme opens in the pane: the way back, its name in Literata 24px, Key verses / By subject, the
  passages, and "See also" as hairline pills. The way back leads to where the list was left.

### Notes and highlights

- **Highlights:** five colours (yellow, green, blue, pink, purple), tokens `--hl-*`: pale and
  nearly opaque in light, thin glazes in dark so the text stays light. Verse by verse they are a
  rounded panel behind the verse; neighbouring highlighted verses join into one. In paragraphs
  they sit behind the words like a highlighter pen, square-cornered so the mark runs unbroken.
- **Picking verses:** a verse number is a button, and a press picks its verse; Shift runs on to
  another. Picked verses wait in an 11% wash of the section's colour and their numbers take the
  accent.
- **By keyboard** (`src/verseKeys.ts`) the whole text is one stop for Tab, however long the
  chapter: the verse last at or, once that is scrolled away, the first on the screen. Up and Down go
  from verse to verse, Left and Right through everything in the text that can be pressed
  (footnotes and note markers too, which are no stops of their own), and the text glides only as
  far as it takes to show where the focus is. Enter or Space picks the verse and moves the focus to
  the selection bar; Shift with an arrow picks a run, and Enter then goes to its bar. The ring goes
  round the number, not the verse. After a press of the pointer the arrows scroll the page as
  before, and so do Page Up and Down, Home and End at any time. A chapter gone to from the text
  has the focus at the verse gone to, or at its first where that is on the screen.
- **Selection bar:** a 40px raised pill above the selection (below it near the top bar): the
  verse numbers in faint tabular figures, five 20px swatches (the current colour gets a ring),
  an eraser when something is highlighted, a hairline, then Note, the star, By heart (a book
  with a heart, in the accent while the verses are being learnt, not filled so the heart shows;
  left out for more than ten), Copy and Picture, and, where the verses name someone or somewhere,
  People and places: a menu of them, or for a single one ("About Nicodemus") the card at once. It
  follows the text as it scrolls and keeps the text selection when pressed. Verses picked by
  keyboard give it the focus: Left, Right, Home and End go along it, Tab goes back to the text with
  the verses still picked, Escape lets go of them, and however it closes the focus is back at the
  verse. On a touch screen it
  lies across the foot of the screen, clear of the system's own menu, with 26px swatches and 44px
  buttons that say what they do, an 11px word under each icon: Note, Favourite, By heart, Copy, Picture and,
  where the system can send things on, Share (the verses, their reference and a link to them on the
  web). The names are tapped in the text there; their button is for a screen reader and the keys,
  and seen only while it has the focus. They go on a second row where one is too narrow, as on every phone held upright, and all
  five fit a phone 320px wide.
- **Note marker:** a 13px sticky-note icon in the accent after the verse a note starts at, at
  75% opacity, opening the note in the panel.
- **Notes panel:** 340px on the ground to the right of the page, the mirror of the sidebar; the
  inset page gives up its right margin, the edge page gains a right hairline. It starts as the
  reader left it. A first opening has it shut, since there is nothing to put in it and an empty
  panel beside the welcome asks for attention nobody gave: the welcome stands with the book
  list alone, and the panel comes with the first note or from Study, and stays as it is left. A 44px head holds
  a segmented This chapter / All notes control and New study note (a pane's tab, or the study
  dock, puts them away). Cards are flat until
  hovered: the passage in the accent (11.5px semibold, tabular), the time it was last changed,
  and the text in Literata 14.5px. The card being written is raised on the pane with a
  `--line-strong` hairline, a growing text field, the save state, Delete (asks once more) and
  Done. A note opened from its marker flashes the soft accent.
- **Study** (phone): the dock's fourth place, holding all eight study tools. Its head is "Study
  · Gospels & Acts" in caps over the chapter in Literata 34px, then the tools as words (14px
  medium, faint) 18px apart (the cross-references are "Related", the Hebrew and Greek "Words") on
  a `--line-strong` rule, the one shown in ink at 600 underlined 2px in `--accent-mark`. Eight are
  wider than a small phone: the row scrolls, its end fading over 24px, and the tool shown is
  kept in sight. Under it the tool, as its pane is on a computer: the notes with their own This
  chapter / All notes head, the commentary, the translations, the cross-references, the themes, the Hebrew and Greek words, the
  chapter's people and places, or the map filling the rest. A verse picked in the commentary, the cross-references, a
  card or the map goes there and
  leaves Study. Starting or opening a note turns Study to the notes. The tool shown is
  remembered (`bible.study-tool`).

### Home and book pages

The app opens on **home**, at **Today**; a book's name in the sidebar opens its **page**, and a
second press there folds its chapters. Home has six pages, the [places](#navigation) Today,
Learn, Watch, Explore, Plans, Stats and Yours (`components/HomePage.tsx`). All sit in the same pane and top bar as the
text. Home wears the colour of the place to go back to; a book page wears its book's.

- **Home's pages:** a 62rem column, 92px from the top, 48px at the sides (24px in a narrow pane).
  Each is headed by its name in the serif at 44px, the page's one heading, and under it has
  ruled panels. Going from one to another crossfades as pages do, and each opens at its head.
- **Today** (`components/Today.tsx`, `src/today.ts`; its styles, and the places', are
  `styles/today.css`): a short, finite list for the day. The date in caps over the name, and at
  the right of the name **the days in a row** (the streak; its rules are `src/streak.ts`, and it
  is counted from the chapters read and the verses gone over by heart alone, so it is the same
  on every device):
  - **The flame and the number:** a flame 14px wide drawn as the mark is, in two straight-edged
    faces, one in the accent mark and one in the accent, never an emoji; the number in the serif
    at 22px; "days in a row" in muted 12px (in a pane under 480px the words are for screen
    readers only). The flame is at 45% until a chapter is read today. A row that has ended shows
    neither flame nor number, and nothing says it ended: the next day read starts a new one.
  - **The week**, beside them: the last seven days as 11px squares 4px apart. What happened is
    a fill: the accent mark on a day read, a quiet grey (`--line-strong`) on a day missed. What
    is allowed is an outline: the accent mark's on a day of rest (one missed day in any seven
    does not end the row), `--faint` while today is still open.
  - **The longest row**, under both in faint 12px, only while it is longer than this one:
    "Longest: 23 days".
  - **Left out:** the reader can turn the days in a row off (Settings, Today; kept on the device
    with the appearance, `useCountsDays`). Then there is no flame, no number and no longest row
    on Today, no Days in a row panel on Stats, no row and no milestone of a row on
    [the finished chapter](#the-finished-chapter), among the milestones on Stats or as the next
    one on Today, and no line about keeping the day. The week's
    squares stay, a day of rest as a day not read, and so do the year's calendar and the days
    of reading: what was read cannot be lost. Anything new that shows the row asks the same hook.

  A day is kept by a chapter read, heard or watched, or by verses gone over by heart. The verse
  and the reader's own are ticked but keep no day. Nothing on the page says what was not done. Under the head, two columns (1.7
  to 1, 56px apart; one under 760px).
  - **The list**, at the left: at most five rows, six in a season of the church's year,
    between hairlines under a `--line-strong` rule. A row is one button: a 22px circle with a 1.5px hairline, which fills with the colour
    of the row's own part of the Bible and takes a tick in the pane colour once the row is done;
    its kind and minutes in caps ("Read · 4 min"); its title in the serif at 22px; a muted line
    (Inter 13px, or the text's own words in the serif at 15px, two lines); and at the right one
    thing: the chapter's number in the serif at 46px in the accent mark, a film's cover 84px
    wide, or an arrow or chevron in faint that inks, and moves 3px, under the pointer.
  - **Read:** the day's reading in the plan followed ("Mark 4", "Genesis 1–3, Psalm 1"; under
    it "First steps, day 4 of 30"), else the chapter the reader stopped in, or the one after it
    once that is read, with its opening words. The minutes are its words at 220 a minute. Once a
    chapter has been marked read that day the row is ticked, names that chapter and says "Read
    today. Mark 5 is next."; a press reads on. For a reader who likes to listen (see The
    welcome, below) its kind is "Listen" and a press opens the chapter and reads it aloud.
  - **The season:** while a season of the church's year is on, one row names it, after the
    Read row: Advent (from the fourth Sunday before Christmas), Christmas (the twelve days to
    the 5th of January), Lent (from Ash Wednesday), Holy Week, and Easter (the fifty days to
    Pentecost). Its kind is the season and the minutes ("Christmas · 6 min"), its title the
    chapter for that day from a short list made by hand (`src/seasons.ts`), and its line the
    day's own name ("Christmas Day", "The third day of Christmas", "Good Friday", "Ascension
    Day") or how far the feast is ("9 days to Easter"). At the right the chapter's number, as
    on the Read row, or the film's cover where the chapter is a film; then a 34px hairline
    button under the row, "Watch the film · 8 min" with a play mark in the accent, and no other
    film is put forward that day. A press reads the chapter, which counts like any reading and
    ticks the row. Where the next reading is that same chapter the one row stands for both.
    Easter is reckoned as the Western churches do. A translation without the chapter has no
    row, and nothing is ever said of a day of the season not read.
  - **Verse:** the verse for the day, the same for everyone on a date: a year of well-known
    verses kept as references (`src/data/daily.json`, keyed by month and day, by the King James
    Version's numbers), in the words of the translation being read. The iPhone's widget shows
    the same verse from the same file, so each is short enough for a lock screen (about 160
    letters in the King James Version, 173 at most) and is the same verse under that number in
    every bundled translation: none from the psalms the Swedish Bible numbers from their title.
    Christmas Day has Luke 2:11, Epiphany the star, and the 13th of December "Arise, shine". A press opens it in place: the verse in the serif
    at 24px, then two 34px hairline buttons, "Read Luke 2" with an arrow in the accent and
    "Picture" ([a verse as a picture](#a-verse-as-a-picture)). It is ticked once opened that
    day, which is kept on this device only. A translation without the verse has no such row.
  - **The reader's own:** one highlight, favourite or note from an earlier day, picked by the
    date so it is the same all day: "Highlighted 12 Mar · 1 min" (Starred, Written), the passage
    or the note's first line, then its words. A press goes to it and ticks it. Left out while
    the reader has none.
  - **Watch:** a [film](#a-chapter-as-a-film) not watched yet, with its minutes
    and its cover; ticked once it is watched to its end that day. Left out where no film can
    be watched and once all are.
  - **By heart:** on a day [verses by heart](#verses-by-heart) are due, "By heart · 2 min" (40
    seconds a verse), "3 verses to go over", and their references in the muted line, coloured
    by the first one's part of the Bible; an arrow at the right, and a press opens Explore.
    Once they are gone over it is ticked and says "3 verses gone over". Left out on a day none
    are due or gone over.
  - **First:** the reader says how they like to take the Bible in, in the welcome or in
    Settings, Today (`src/welcome.ts`, kept on the device): reading leaves the list as it is,
    listening makes the Read row one to hear, and watching puts the day's film first, the
    season's row where that is the film. All the rows are there either way.
  - **The count**, under the list in muted 12.5px: "1 of 4 done. A chapter read, heard or
    watched keeps the day, and so do verses gone over by heart." Before anything is done, only the
    second sentence; once the day is kept, only the first; at the end, "All 4 done."
  - **A day of so many minutes:** a reader who has said how long a day may take
    ([Time for a day](#reading-plans)) has a list that keeps to it. The reading counts whatever
    it takes, as the day is made of it; after it each row counts if it still fits in the time,
    in the list's order, so the verse may count where the season's chapter does not. What does
    not fit stands apart below, under "If you have more time" (12.5px muted 500, 30px under the
    count): a second list of the same rows under its own `--line-strong` rule, ticked like any
    other when done. The count speaks of the first list only, so what waits below is never held
    against the day; what keeps the day is as it was. A row whose minutes are still being
    counted holds back the rows after it, so none changes places under the reader. With no time said there
    is one list, as before.
  - **Motion** (see Motion for the tokens): the rows come in one after another as every list
    does. A row done fills its circle in `--brisk` and the tick is drawn through it, short
    stroke first (`--brisk`, `--quick` later); today's square fills and the flame brightens in
    `--slide`; the number of days, gone up, rises into place (`--slide`). What was done away
    from the page (a chapter read in the text) is held as it last stood until the page has come
    in (450ms), so it is seen being ticked. None of it under reduced motion.
  - **Beside the list** (under it on a phone), in this order: what is new, while it is said;
    the book being read, as its [print](#block-prints) over its name, a meter and "3 of 16
    chapters read" in muted 12px; the next [milestone](#milestones); for a newcomer
    [Where to start](#reading-plans); a look back,
    while one is offered ([A look back](#a-look-back)); Recall. The day's list comes first and
    nothing stands over it or among its rows. Only one thing is offered unasked at a time: a
    first opening has the welcome alone, and the look back waits while what is new is said.
- **Watch:** **Chapters to watch** ([A chapter as a film](#a-chapter-as-a-film)), then
  **Listen**: a row like Today's with headphones in the accent in place of the circle, "Read
  aloud", the next chapter to read and "The page follows the voice."; a press opens the chapter
  and reads it aloud.
- **Learn** (`components/Learn.tsx`, `styles/learn.css`; the words in `src/learn`): the questions
  people ask about Christianity, a page each. The place is a book's contents: a muted line on what it
  is, "Begin here" as the heading with how many are read, and the questions numbered in the order
  they are best read in. A row is its number (a tick in the accent once read), the question in the
  serif at 22px, a muted 13px line on what its page holds with its minutes, and an arrow.
  - **A question's page** (`components/QuestionPage.tsx`) takes the place of the list, in a column
    of 38rem. The question is its name; under it the whole answer in the serif at 21px, then the
    page in the interface's face at 16px, with headings in the serif at 24px. A verse stands between
    the paragraphs under its name, set in by a 2px rule in the colour of its part of the Bible, in
    the translation being read; a press goes to it, and the page is found again at that verse. Words
    and names stand in a column of their own beside what they mean. The ways of understanding
    something follow one another under hairlines: the name, who holds it in muted 13px, why, a
    verse, and what others answer. It ends under a rule in ink with "Take this with you", three
    lines, and "Try it this week", one thing to do, and "Mark as read" as a chapter has it. Then a
    video where there is one ("Hear it argued": a link out to YouTube that says whose side it is on;
    nothing of it is loaded here), the ways on (a chapter, the next question not read) and its
    sources in muted 12.5px.
  - **Another question named in the words** is underlined in the accent, and opens its page.
  - **From the text and the search.** Under a chapter that a question quotes or leads to, "Learn" in
    caps and the question at 14px with an arrow, above the way on. In the search a question is a row
    with a light bulb: under "Search for", or over it when what is typed is put as a question.
- **Explore** (`components/Explore.tsx`, `styles/explore.css`; the day's picks in
  `src/explore.ts`): the study tools out of their menu, a card each, and no tool of its own.
  Two columns 44px apart, each as long as its own cards (Themes, Map, Hebrew and Greek; Five
  minutes on a theme, By heart, People and places, Recall); under 760px one column, in the order
  Five minutes on a theme, Themes, People and places, Map, By heart, Recall, Hebrew and Greek,
  but By heart first of all on a day verses are due, so that Today's row leads straight to it. A card is a panel under a strong hairline: the tool's icon at 13px
  and its name as the heading, a muted 13px line on what it is, what it has for today, and
  "Open the themes" in muted 12.5px at 500, which opens the tool as the Study menu does.
  - **What it has for today** is a row the width of the card: the name in the serif at 24px, a
    muted 12.5px line under it, and at the right, in the accent, an arrow where a press opens
    the tool or a chevron where a card opens under the row (turned over while it is open). The
    row takes `--hover` under the pointer and while open, and the card opens its own room as a
    book's chapters do (see Motion).
  - **The picks** change at midnight and are the same on every device. A theme, one of those
    most readers look for, opens the themes at it. A person named in the chapter of the day's
    verse (or of the next day's that names anyone) and a place, one of the 120 most named on the
    map, each open their card under the row, the place's with its small map. The word of the
    day's verse that is longest in English stands in its own script, with how it is said in
    italic 14px, and opens the verse with the Hebrew and Greek beside it.
  - **Recall** is home's own panel, a question right there. Before anything is read or starred
    a line says what will stand there, over a button to the next reading.
  - **By heart** ([verses by heart](#verses-by-heart)) is practice, as Recall is, so it stands
    with the tools rather than under Yours: what the reader learns, not what they made.
  - A tool with nothing for the day keeps its card, its line and its way in.
  - **Five minutes on a theme** is the one card that is no tool: an hourglass and its name as
    the heading, "A few short passages for how you are today." and eight plain words as hairline
    buttons like Today's ways on, wrapping: Afraid, Anxious, Thankful, Grieving, Tired, Lonely,
    Tempted, Glad. Each stands for a theme of the topical index (`FEELINGS` in `src/explore.ts`:
    the only thing kept for it); a word whose theme the index lacks is not drawn, and without
    the index there is no card.
  - **The sitting** (`components/Sitting.tsx`) takes the place of the cards, crossfading as
    pages do and opening at its head. Where a page's date stands, "Explore" in caps with a
    chevron leads back; the name is "When you are afraid". Under it, four short passages one
    after another, 40px apart in a column of 38rem: each has its name in 12px at 600 in the
    colour of its part of the Bible, and its words in full in the serif at 21px with a line
    height of 1.6, in the translation being read. They are the passages that say most of the
    theme, those of at most twelve verses in one chapter; where it has eight, the first four and
    the next take turns by the day. They come in as every list does. Under a strong hairline, the
    ways on as Today's are drawn: "Read Psalm 34" with an arrow in the accent, the chapter the
    last passage is from, opened at it, and "Back to Today". Nothing is kept of a sitting, it
    has no address of its own, and it keeps no day: only a chapter read, heard or watched does,
    or verses gone over by heart.
- **Plans:** the plan card when a plan is followed, then the reading plans panel
  ([Reading plans](#reading-plans)).
- **Stats** (`components/Stats.tsx`, `styles/stats.css`; worked out in `src/stats.ts`): what the
  reading comes to, the most telling first. All of it is counted from what the notebook already
  holds; nothing of its own is kept. Panels 36px apart, each under a strong hairline and its
  heading. One hue throughout, the accent's; words stay in the text colours.
  - **A look back** leads the page while one is offered ([A look back](#a-look-back)).
  - **Days in a row:** the flame at 36px, the days in the serif at 64px and "days in a row"; at
    the right the week as on Today, in 18px squares over the letters of their days, and a line
    with the longest row and whether today is kept. When no row stands the longest is the
    figure, without the flame, and the line says "A chapter today starts a new row." A row with
    a day of rest in it names the rest after its days, here and wherever the days read stand
    too (the look back's picture, the finished chapter): "20 days in a row, 2 of rest"
    (`restOf` in `src/streak.ts`). A day of rest is a day in the row and no day of reading, so
    "18 days of reading" beside a bare "20 days in a row" reads as a mistake; named, it adds up.
  - **The last year:** a square a day, a week to a column from Monday, 53 columns, the months
    named above and Mon, Wed and Fri at the left. A day without a chapter is `--line`; then
    four steps of the one hue for 1, 2, 3–4 and 5 or more chapters (`--heat-1` to `--heat-4`:
    on light paper from 0.71 down to 0.41 in lightness, darker for more; on dark from 0.44 up
    to 0.8, brighter for more), named in a legend under it. Today has a faint ring. Where the
    pane is narrower than 742px the year scrolls sideways and opens at today.
  - **The last 30 days:** bars at most 10px wide with 4px rounded tops in `--accent-mark`,
    standing on a strong hairline; the most in a day is named at the hairline it reaches, and
    the average is a dashed 1.5px line in `--muted` named at its end ("average 1.2"). The first
    day and "Today" stand under it. The bars rise in 500ms, each 12ms after the one before.
  - **Said in words:** under each chart a line in muted 12.5px says what it shows ("347
    chapters on 202 days. The most in a day: 7, on 4 April."). The day under the pointer, a
    tap or the arrow keys (Home, End and Escape too) takes that line ("Wednesday, 7 October
    2026: 3 chapters") and is ringed in ink; a bar turns `--accent` over a `--hover` column.
    Nothing floats over the chart, where a finger would cover it.
  - **What stands out:** a sentence each, the finding in ink at 500 and its count muted: the
    part of the day and the day of the week read on most, the book read most in, and when the
    book being read and its testament are finished at the last thirty days' pace, said as a
    date and never as being behind. Each waits until it can be said honestly (`findingsOf`:
    seven days of reading; fourteen days over four weeks; ten chapters; eight chapters on four
    of the last thirty days), and one must lead alone. Until any can, one muted line says what
    will stand here.
  - **The whole Bible:** three figures in the serif at 34px (chapters read of all, books
    finished, days of reading), the **Bible strip**, and "About 21 hours of reading in all."
    (the words of the chapters read, at 220 a minute); beside them a meter for each part of the
    Bible, under them in a narrow pane.
  - **What you have made:** figures for notes, verses highlighted (with a 9px dot and a count
    for each colour when there is more than one), verses starred and chapters starred; only
    those there is some of, and a way to Yours.
  - [Milestones](#milestones) come after, then the prints of the books read, and
    last **As a picture**: this month and this year, to keep or share
    ([A look back](#a-look-back)).
  - **Nothing read:** no figures and no charts. "Nothing to count yet." in the serif at 26px,
    two lines on what counts, and a button to the next reading.
- **Yours:** two columns (one under 760px): **Favourites** and **Highlights**, then **Recent
  notes** and **Prayers**. Favourites and Recent notes show five rows each. Rows are flat until hovered:
  the reference in ink 500, the verse's words in the serif at 15px, muted, two lines. An empty
  list invites: Favourites and Highlights to the next reading, Recent notes to a new note.
  - **Highlights:** what the reader has highlighted, by its colour, in the order the selection
    bar offers the colours; a colour with none is left out. Each colour has a line of its own:
    its dot at 9px, its name in Inter 12.5px at 500, muted, and how many at the right in faint.
    Under it, rows like a favourite's without the dot: verses next to each other in a chapter are
    one passage, the latest first, three to a colour until **Show all** under the list. A press
    opens the verse. The list is read from the highlights as they are kept; nothing is added to
    them.
  - **Prayers** (`components/Prayers.tsx`): private, and synced sealed like the notes. A line to
    add one: a 34px field "Who or what to pray for" (300 letters at most), a narrower
    one "Verse, if any" read as Go to reads a reference, and a solid accent "Add". A verse it
    cannot read says so under them in ink and is not added. Then a line each between `--line`
    hairlines: the words in ink 14.5px, under them in faint 12px "Added 3 Dec" and the verse in
    the accent, opening it; at the right three 30px quiet buttons, a pencil (Change the words),
    a tick (Mark answered) and a cross (take it off the list). The pencil, or a press on the
    words, puts them in the list's own field where they stand, as a note is edited in its place:
    Enter or leaving the field keeps them, Escape leaves them as they were, and so does emptying
    it. The verse and the days stay. Taken off, a prayer can be put back for six seconds:
    [the toast](#read-aloud) "Taken off the list" with Undo, which puts it back as it was,
    answered or not. An answered prayer leaves the list for **Answered (2)**, a
    muted 12.5px button under it that opens them, the newest answered first: the words muted,
    "Answered 24 Dec, added 3 Dec", and an arrow back (still praying for it) in place of the
    tick. Nothing counts prayers, here or on Stats. With none, the list invites with the sentence
    alone: the field above is the way in.
- **Verses by heart** (`components/ByHeart.tsx`, `src/byHeart.ts`; the gaps are the core's,
  `crates/core/src/by_heart.rs`): a panel on Explore with Recall's heading and a book with a
  heart, and "3 today" at the right on a day some are due. A verse or a run of at most ten in
  one chapter is taken up from the selection bar, from a favourite here ("Take up a favourite",
  five at a time, a row each with a plus in the accent), or from Recall's "Learn it by heart".
  - **Going over one:** its reference in the serif at 24px, then the help in Recall's verse
    style (Literata 18px): the whole text, its first letters spaced, every other word left out
    (each keeping its room over a 1.5px `--line-strong` line; a screen reader says "blank"), or
    "Say it, then see how it went." in faint. A new verse starts with the words; steps 1 and 2
    with the letters, 3 and 4 with the gaps, and from 5 nothing. "More help or show the words"
    under it in Recall's muted line gives more. Then "Knew it", "Nearly" and "Not yet" as
    Recall's 32px hairline buttons. Nothing is scored and nothing scolds: "Not yet" brings the
    verse back tomorrow, "Nearly" a step back, "Knew it" a step on, along gaps of 1, 2, 4, 7,
    14, 30, 60 and 120 days. A line says when the one just gone over comes back ("Psalm 23:1
    comes back in 4 days.").
  - **A day's share:** at most five, the longest waiting first; more wait for tomorrow, and
    missed days do not pile up. With none left: "All gone over for today. Psalm 23:1 comes back
    tomorrow." or "Nothing to go over today." and when the next comes; before any is taken up, a
    muted line on how to take one up.
  - **Your verses (4)**, a muted button, lists them with when each comes back, and a quiet
    cross to stop learning one; what was gone over is kept.
  - The words are always those of the translation being read.
- **The welcome** (`components/Welcome.tsx`), in Today's place the first time it opens for a
  reader who has read and written nothing: no chapter read, no favourite, highlight or note, no
  plan. Two questions, three on a phone that can remind, then Today; nothing over the app, no
  mark, no picture. Each is a page
  like a place's own: "Welcome to Sinai · 1 of 2" (of 3 on such a phone) in caps where Today has
  its date, the
  question as the title, a sentence in muted 14px on what the answer decides (the first also
  says it stays on the device, with no account and nothing sent), the answers as rows of
  Today's list (an icon in the accent, the answer in the serif, what it does under it whole,
  an arrow) and a hairline button, Skip. "Have you read the Bible before?": new to it, and the
  text is turned to Mark 1 behind the welcome (where the translation has it), so that Today's
  Read row and Read begin with the same chapter: Today always goes on from where the text
  stands; read before, and First steps is not offered beside the list. "How do you like to take it in?": reading, listening or watching,
  which is what Today puts first. On a phone with [the reminder](#the-reminder), and nowhere
  else, "Would you like a reminder each day?", whose sentence says what the notice is and that it
  comes at eight in the morning: "Yes, remind me" turns it on at 08:00 and the phone asks its
  leave there and then; "No reminder" leaves it off, for Settings to turn on.
  Skipping leaves things as they were. It is over once the
  last is answered or skipped and never comes back; a reader who has read or written
  anything never sees it. On a first opening it is there at once, before the notes have
  answered; elsewhere Today waits to know. It is only ever on Today: a chapter's address opens
  the chapter. It asks the engine nothing.
- **What is new** (`components/WhatsNew.tsx`, the list in `src/news.ts`): once after the app
  has changed version, a card that leads what stands beside Today's list: `--raised` on a hairline,
  "New in 0.3.23" in caps in the accent, then two or three lines in 13.5px ink, each with its
  way in the accent ("Watch" and an arrow: a new film opens Watch) and a cross at the top
  right that puts it away. It stays for the visit and is not there the next time the app
  opens. The lines are written by hand for a release, the newest first; a version without any
  says nothing. A first opening is welcomed and not told what is new.
- **An empty place invites** (`components/Invite.tsx`): wherever the reader has made nothing
  yet, a dashed hairline box (`--line-strong`, 2px radius, 36em at most) holds one calm sentence
  in muted 13px on what will stand there, a 15px icon in faint before it, and under it one 34px
  hairline button with an arrow in the accent, to the thing that fills it. Never a nought, never
  what was not done, and no second button. They are: Favourites ("Read Luke 2", the next
  reading), Recent notes and All notes ("Write a note", a study note opened ready), Recall on
  Explore (the next reading), Watch without a film ("Voices", or "Bibles" where the films are
  of another translation; where no natural voice can be had, as on the web, the sentence says
  the films are in the app and there is no button), a search no verse and no theme answers ("Open the themes"), and
  Stats' last 30 days when none of them was read ("The bars begin again with the next chapter
  you read."). The notes of a chapter have the sentence alone: the way in is the text beside
  them. A place that waits on the text and not on the reader (a chapter no commentary covers,
  a book without an introduction) says so plainly and has no button. Drawings for these boxes
  come later; this is where they go.
- **Recall:** a panel beside Today's list, once a chapter is read or a verse starred: one
  question at a time on what was read, and no score. "Which book is this from?" in muted 13px,
  a verse of a chapter read in Literata 18px, and four books as 32px hairline buttons (the
  verse's own, those read from first, then the same testament). Answered, the right one takes
  the soft accent fill in the accent at 600, a wrong choice is struck through in faint, the
  others go faint, and a line says "Yes: John 3:16." or "It is John 3:16, read in its place.",
  the place in the accent opening it. One time in three, a favourite to say by heart: "Say it by
  heart: Psalm 23:1–2" over the first letters of its words, spaced, and "Each letter starts a
  word. Show the words"; once shown, "Learn it by heart" takes it up
  ([verses by heart](#verses-by-heart)), or a line says it is being learnt. Otherwise, half the
  time in an English translation, "Who said this?" over a verse read that is wholly one speaker's words, with four names as the same buttons (the
  speaker, and others who speak in the same book) and "Yes: God, in Genesis 20:7." or "It was
  God, in Genesis 20:7.". Another (muted 12.5px) asks the next.
- **Bible strip:** every chapter of the Bible as a 2px by 11px mark, 120 to a row, in order:
  unread ones in `--line`, read ones in the accent mark of their own part. It is the record of
  reading at a glance; it has a label for screen readers and nothing to press.
- **Panels** on home: flat on the page under a 1px `--line-strong` rule, the heading in caps with a
  faint count on the right.
- **Meter:** 3px, square, the accent mark over a `--line` track. It is the only chart language
  besides the strip: no rings, no pies.
- **Book page:** a 46rem column like the text's. The book's [print](#block-prints), then 28px
  below it the section dot and name, the book's name as a
  chapter title (serif 46px), the one-sentence summary at 17px, then a solid accent button
  ("Start reading", "Continue at chapter 3", "Read it again") beside a meter and count. Then the
  **chapter grid** (40px cells, 36px tall, 7px radius, on a 3.5% ink tint; read chapters on the
  soft accent in the accent at 600; where you are has an accent ring; a favourite chapter
  carries a small star in its corner), **About the book** (Inter 15px, 1.68; "Who wrote it, and
  when"), **How it goes** (chapter ranges in the accent, titles in ink) and **Well-known
  passages** (references in the accent, names in the serif at 16px because they are the text's
  own words). The reader's favourites and notes in the book close the page.
- **Introductions** are in `apps/desktop/src/content/introductions/*.json`, keyed by book code:
  a summary, two paragraphs, who wrote it, an outline by chapters and well-known passages (KJV
  numbering). Plain, friendly English for someone new to the Bible, fair to every tradition.

### Block prints

Every book with an introduction has a linocut print: one thing or place from it (Genesis the oak and the
tent under the stars, Exodus the way through the sea, Jonah the fish). They stand in two places,
beside Today's list and at the head of a book's page, as wide as their column, and small where a
book read through is told or kept: [the finished chapter](#the-finished-chapter) that completes it,
and the shelf of [books read](#milestones) on Stats. Never beside scripture: a chapter on the page
has no pictures. They say nothing the text beside them does not, so they are
hidden from screen readers.

Every [milestone](#milestones) has a print too: a small square block of one plain thing (the
first chapter a seedling, the first book finished a sheaf, 7 days of reading a lamp). It stands only
with its milestone: pressed onto [the finished chapter](#the-finished-chapter) that reaches it,
on the shelf of milestones on Stats, and in Today's row for the next one. It has no part of the
Bible of its own, so it takes the colour of where it stands: the window's, or the card's. One
not yet reached is the block without its ink: grey, at 30% (`Print`'s `ahead`).

- **Drawing:** bold, simplified shapes and confident gouge marks, black and white with no greys,
  on a block about 2:1 with a rough edge (a milestone's is square). Things, places and animals; never people, faces, hands,
  angels, God, crosses, halos, churches or lettering. About half of a block is black.
- **Ink:** a print is two masks (`src/art/BOOK.webp` and `BOOK-dark.webp`; a milestone's is
  named by its id in `src/milestones.ts`, `chapters-50.webp`) and holds no colour.
  `.print` fills it with a slow turn from deep to bright in the section's own hue, so a print
  follows the colour of its part like everything else. On light paper the ink shows; on dark the
  block is turned over, and what was cut away glows.
- **Making one:** `scripts/prints.py` cuts them from black-and-white drawings, and holds the
  words that keep a new one in the same hand.

### A verse as a picture

Picked verses can be made a picture to keep or send on: 1080 by 1350, drawn on the device
(`versePicture.ts`), never fetched. The verse is set in Literata, flush left with 88px margins,
from 92px down to 46px as it needs, in lines as even as they can be; LORD in small capitals and
added words in italics, as on the page. Under it the reference (40px semibold) and the
translation (23px Inter), with the mark across from them. The reader's grain lies over it, unless
they have turned it off. Three looks, the last one chosen kept:

- **Paper:** the page's own paper and ink. The book's print at the top, a little wider than the
  words, in its part's colour; the reference in it too.
- **Night:** the same on the dark page.
- **Ink:** the part's colour fills it, with the words in cream at the top and the print nearly
  the full width below them, in a light tint.

Verses too long to stand beside a print, and books without one, get the chapter's number instead,
760px and just off the paper's tone, behind the words. It is cut by the top edge, and the words
stand at the foot, down to 28px. Verses too long even for that are not drawn; the window says to
choose fewer.

It opens over the app as the settings do: a 420px window with the picture, Paper, Night and Ink
under it, then Save (in the accent) and Copy. On a phone it is a sheet, and the button is Share;
the system's share sheet also keeps and copies it.

### A look back

A month or a year of reading can be made a picture too (`lookBackPicture.ts`,
`components/LookBack.tsx`): the size, margins, three looks, grain and window of
[a verse's picture](#a-verse-as-a-picture), with the mark where it stands there. Nothing of it is
stored: it is counted from the chapters marked read and when (`lookBackOf` in `src/stats.ts`).

- **On it,** from the top: what it is of, in 24px semibold capitals set apart ("A YEAR OF
  READING", "A MONTH OF READING"); its name in Literata at 500, a year at 196px and a month with
  its year at 108px; then the figures two abreast, each a number in Literata at 112px over its
  name in Inter at 26px: chapters read, days of reading, books finished, and days in a row, the
  longest row in it as [the streak](#milestones) counts one, a day of rest counted in and named
  ("days in a row, 2 of rest"), so that it adds up beside the days of reading. A figure
  of nothing is left out, and so is a row of one day, and any row for a reader who has the days
  in a row left out. Under them, in Literata at 38px, the book
  read most in, where one leads alone: "Most in Psalms, 80 chapters".
- **Its days** are squares in the four steps of Stats' calendar, darker the more chapters were
  read (brighter on dark paper and on the colour). A year is a row to a month, a square a day,
  the month's name before it at 20px, and ends over the mark. A month is its calendar: a week a
  row from Monday, under the letters of the days, in 56px squares that stand on the line the mark
  stands on. Days still to come are not drawn.
- **One accent:** the colour of the part of the Bible most was read in, or where no book leads,
  of the part being read.
- **Whenever wanted:** "As a picture" closes Stats, with "This month" and "This year" as
  bordered buttons; a month or a year with nothing read in it has none.
- **Offered** when it is worth having, in a panel headed "A look back" that leads Stats and
  stands beside Today's list: "Your 2026 in Sinai" from 20 December to 10 January (in January,
  the year that ended), and in a month's first three days "Your November in Sinai". The words
  are in the serif at 22px, over one muted line ("193 chapters on 116 days, as a picture to keep
  or share.") and "See it" with an arrow in the accent. It waits for enough to show: five days
  of reading in the month, twelve in the year. It says what was read and nothing of what was
  not. A cross at its corner ("Not now", 44px under a finger) puts it away for that year or
  month, on this device; "As a picture" still makes it. On Today it waits while what is new is
  said; Stats has it either way.

### Widgets

On an iPhone and an iPad the verse for the day, the one on Today, is also a widget: three sizes
on the home screen, and on the lock screen a rectangle under the clock and a line over it. The
system draws them, not the app, from SwiftUI (`apps/desktop/src-tauri/ios/Widgets`), and they
hold every day's verse in every bundled translation: nothing is fetched, and the app need not
have been opened. The verse changes at midnight where the phone is.

- **On the home screen** a widget is ink in light and dark, as the icon is: the dark Inset
  ground, cast with the colour of the verse's part of the Bible. The words are in Literata in
  the dark page's scripture ink, flush left from the top; at the foot, the reference in caps
  (Inter 600, 0.12em spacing) in the part's accent. Nothing else: no mark (a widget is not one
  of [its places](#the-mark)), no name, no date, no rule, no picture. The margins are the
  system's, 16pt.
- **Size:** a short verse is set larger, as [a verse's picture](#a-verse-as-a-picture) sets it:
  17, 15 or 13pt in the small widget, 20, 18, 16 or 14.5pt in the medium one, 28, 24 or 21pt in
  the large one, the largest that shows the whole verse, on Literata's own line height (1.49).
  One too long at the smallest is cut at the end of a word with an ellipsis, with no comma or
  semicolon before it, and never set smaller. The medium and the large widget hold every verse
  of the year whole; the small one about ninety letters. A screen reader reads the whole verse.
- **On the lock screen** the system draws a widget in one tint over the wallpaper, so it carries
  no colour of its own. The rectangle has the words in Literata at 12.5 or 11.5pt in the tint's
  full strength and the reference in caps at 8.5pt in its second strength. The line over the
  clock is in the system's own type: the reference, a middle dot and the verse's first words. A
  tinted home screen and StandBy at night are drawn the same way.
- **The translation** is chosen in the widget's own settings (hold it, Edit Widget) from the
  bundled ones. Until then it is the one in the phone's language, and the King James Version for
  English and for a language none of them is in.
- A press opens Sinai at the verse in its chapter, in the translation being read there,
  whichever the widget is in: a press changes no setting.

The Widgets workflow (`.github/workflows/widgets.yml`) draws every one of them on a Mac of
GitHub's and keeps the pictures: look at them after changing anything here.

**On Android** the same verse is a widget on the home screen, small (two cells by two) or wide
(four by two), and each can be stretched. The launcher draws it from the app's own layout
(`apps/desktop/src-tauri/android`: `VerseWidget.kt`, `res/layout/verse_widget.xml`), with
the year's verses inside the app, as on the iPhone.

- **Its settings are one list:** a widget held on the home screen offers settings of its own
  (`VerseWidgetSettings.kt`; Android 12 and later, and never when a widget is added). The
  translations that come with the app by name on the widget's own ground, under the one word
  Translation in Literata, the one the widget shows marked in the part's accent. A press chooses
  and closes. Each widget keeps its own; one never chosen for follows the phone's language.
- **The look is the iPhone's home-screen widget:** the same ink ground cast with the part's
  colour, the words in Literata in the scripture ink, flush left from the top, and the reference
  at the foot in caps in the part's accent, 16dp from every edge. The corners are as round as
  the launcher makes its widgets (24dp before Android 12). The reference is in the system's own
  medium sans, not Inter: at 10dp the two are hard to tell apart, and a second typeface in the
  app's resources is not worth that.
- **Size:** the small one tries the words at 17, 15 and 13dp, one at least 250dp wide at 20, 18,
  16 and 14.5dp, the iPhone's small and medium widgets' sizes, and takes the largest that shows
  the whole verse in the room the launcher says the widget has. One too long at the smallest is
  cut at the end of a word with an ellipsis, as on the iPhone. A screen reader reads the whole
  verse.
- **The translation** is the one in the phone's language, and the King James Version for
  English and for a language none of them is in. There is no choosing it yet.
- **The day** changes within ten minutes of midnight, once the phone is awake, and when the
  clock, the time zone or the language is set anew. A press opens Sinai at the verse, as on the
  iPhone.
- **The words are drawn** by the app and shown as a picture: the launcher sets a widget's text,
  and it cannot be given a typeface of the app's. A screen reader is given the words. The list
  of widgets shows a psalm in the system's serif instead, and so are the words before Android 8,
  which cannot read a typeface from the app.

### The reminder

One notice a day with the day's verse, at an hour the reader chooses: off until asked for, on an
Android phone and an iPhone. Where it cannot be shown (a computer, the web) its settings are not
there (`canRemind` in `reminder.ts`), and [the welcome](#home-and-book-pages) does not ask about it.

- **In the settings** (Today, under the three there): a switch, "A reminder each day", whose line
  says all it does. Turned on, it asks the phone's leave to show notices (the phone's own
  question, the first time; never when Sinai starts), and a second row, "The
  hour", shows under it with the phone's own time field (the sync page's field, as wide as its
  figures, in tabular figures; 08:00 until chosen). If the phone does not let Sinai show notices,
  one line in `--muted` under the rows says so and where to allow them. No dialog of Sinai's own.
- **The notice** is the phone's, not drawn by Sinai: the phone names Sinai over it, with the
  mountain in one colour that Android asks every notice to carry (the one a chapter read aloud
  shows there); the title is the verse's reference and the text is the verse, whole when the
  notice is opened out. It is the verse on Today and on the widget, in the translation being
  read where the year's verses are in the app in it. An iPhone's carries Sinai's icon and name,
  and the verse in the translation being read whichever it is: the page hands each day's words
  over when it lays the notices out. Nothing else: no call to read, no days in a
  row, no days missed, no button. A press opens Today.
- **Calm by construction.** Each time Sinai is opened it sets the coming fourteen days and no
  more, so a reader who stops opening Sinai stops being reminded two weeks later, without having
  to turn anything off. A day already read before its hour has its notice taken back. A new
  day's notice takes the place of the last, so they never pile up. The phone chooses the minute,
  near the hour and within the hour at the latest: to the minute, the reader would have to allow
  exact alarms, and a verse is not worth asking that. An iPhone shows each at its minute, and
  cannot have one notice take another's place: the notices of days Sinai was not opened lie
  together under Sinai's name in the phone's list, each with its own day's verse, fourteen at
  the most, and opening Sinai clears them.
- **Private:** the choice and the hour are kept on the device with the appearance, not in the
  notes, and the verses are in the app. Nothing is fetched or sent.

### Reading plans

A plan spreads a part of the Bible over days. Progress in it is never a score: the meter and
the count of days read are the only figures, and the app never counts days missed.

- **Plan card:** at the head of Plans when a plan is followed; Today's first row is its
  reading. Flat on the page under a `--line-strong` rule, like the
  panels, and no taller than its words. It wears the colour of its next chapter's section. A
  calendar icon in the accent and the plan's name (12.5px muted); then the day in Inter 22px
  semibold, "Day 12", followed by "· 3 chapters today" in muted 14px. A short muted line says
  where the reader stands, only when it is worth saying: "You are 2 days ahead.", "Today's
  reading is done. This is the next day's.", or, behind, "Pick up where you left off." with an
  accent text button "Make today day 9", which moves the plan's first day so its next day is
  today's. Then the day's chapters by book: the book's name in ink at 12.5px and a cell for
  each chapter like the book page's grid (36px by 32px, read ones on the soft accent in the
  accent at 600), each in its own section's colour and opening its chapter. A foot: a 64px
  meter, "11 of 90 days read", and a solid accent "Read Matthew 26",
  the first unread chapter of the day.
- **Where to start:** beside Today's list while the reader has read no chapter and follows
  no plan, for someone new to the Bible, made of the plan card's parts in the Gospels' colour:
  footprints and "New to the Bible?", "Start with Mark", a muted line on what First steps reads,
  and a foot of "30 days · 30 chapters" and a solid accent "Start First steps", which starts it
  (Today's reading is the plan's from then on).
- **Reading plans panel:** a panel on Plans. Before a plan is followed, a
  sentence says what a plan is and that chapters already read count. Then **Time for a day**,
  which choosing a plan begins with: its name in ink 13px 500, under it a segmented control as
  wide as the panel (Any, 5 min, 10 min, 15 min, 20 min, 30 min) and a faint 12px line under
  that, "Each plan runs its own length." or "Each plan is spread for about 10 minutes
  a day, and Today keeps to them." With a time, every plan is made for a day of about so many
  minutes of reading and runs as long as that takes: it is named without a length of its own
  ("The whole Bible", "The New Testament", "The Gospels", "Psalms and Proverbs"), here, on its
  card and on Today, and the line under its name ends with how long it runs ("· about 16
  months", "· 45 days") where it said the chapters a day. Changed in the middle of a plan, the
  plan's first day moves so that the reader's next day is today's: nothing is said of it, and
  the panel stays as it is while the plans are made anew. The same control is in Settings,
  Today, under a line on what it does (six choices are too many to stand beside it). Rows in two columns (one
  under 760px): the plan's name in ink 500 over what it covers and about how many chapters a
  day in faint 12px; a 28px hairline button, Start. A plan that comes in several orders is
  still one row, with the orders as a segmented control across it, the one to suggest first;
  the line under the name says what the chosen order is like. Last in the row, "See the days"
  (12.5px muted, the system's own triangle) opens a list between hairlines, 17.5rem tall and
  scrolling by itself: each day's number and reading, a check in the accent on the read ones, the
  day the reader has come to in 600. No dates: one gone by would count what is missed. The plan being followed has the soft
  accent fill, "Following since 20 December" in muted, and Stop, which asks once more and
  keeps every chapter read.

On a phone the chapter cells grow to 42px by 40px and the plan buttons to 36px.

### Read and favourites

- **End of a chapter:** 72px below the text, a 1px rule in ink. Under it "End of John 3" in
  caps and **Mark as read**: a 34px button, 4px radius, with a round box. Read, it fills with
  the soft accent, the box turns solid with a check, and it says "Read". It is the only way a
  chapter counts, besides listening to all of it; opening one does not. Then, in a book of two
  chapters or more, every chapter of the book as a mark in a 28px row (read ones in the accent
  mark, the one being read ringed in the accent; a chapter just marked grows up into place) and
  "2 of 21 read in John". A chapter just marked is given [its moment](#the-finished-chapter) over
  the text. Once the day of a plan ends here, a line like it says so: "First steps: day 1 is
  read".
- **Next chapter:** the one large fill in the app, 36px below: a block in the next chapter's
  own section's deep colour (`--accent-deep`), 4px radius, its words in `--on-deep`. "Next" in
  caps, the chapter in the serif at 36px (30px in a narrow pane) with a 44px round arrow in
  paper on the right, and the chapter's first verse in the serif italic at 16px, three lines.
  Its number is set at 240px in `--accent-echo` behind the words, bleeding off the corner. On a
  phone it runs to the screen's sides and bottom with no radius. The whole block is one
  button. After a chapter of the plan's current day it goes where the plan goes; where that is
  not the next in the book, it says "Next · First steps".
- **Chapter star:** a 34px button beside the chapter title, faint and hidden until the title is
  hovered (always shown on touch), solid accent when the chapter is a favourite.
- **Verse star:** in the selection bar between Note and Copy; filled in the accent when every
  picked verse is a favourite, and pressing it then takes them out.
- **Favourite verses** carry their number in the full accent and a 7px star (`--star`, a mask)
  just left of it; in paragraphs a 6px star before the raised number.

### The finished chapter

Marking a chapter read gives it a moment (`components/Finished.tsx`, `styles/finished.css`): a
card that springs up over the text, says what the reading came to, and goes by itself. It is the
one place the app celebrates, and it does so with the things of a print shop, a block and ink,
never with coloured paper. The reader can turn it off (Settings, Today, "The finished chapter", beside the days in a row);
a chapter is then marked as it always was.

- **The card:** raised (`--raised`, a `--line-strong` hairline, 12px radius, the pop shadow), 336px
  wide, everything in it centred, 10px apart, in the colour of the book's part of the Bible. On a
  computer it stands in the middle of the text, not of the window. On a phone it is as wide as the
  screen less 12px a side and stands 4px over the dock. Where there is little height (under 500px:
  a phone on its side) it is at most 480px wide and the block stands at the left, beside the
  words, 100px for a chapter's number and 152px for a book's print, so the card fits over the dock.
  A milestone there is its print at 44px beside its name and no more, in place of the count.
- **The block:** the chapter's number cut out of the part's deep ink: a 64px square of
  `--accent-deep`, 2px radius, the numeral in the serif at 31px in `--on-deep`, turned 3° to the
  left, as a block set down by hand is. Three figures make it wider.
- **The flecks:** twelve specks of ink, 5 to 9px, uneven in shape, in the accent and the accent
  mark, fly 60 to 95px out from under the block and are gone in 600ms. They are set by hand, not
  drawn by chance, so the burst is the same each time. This is all the confetti there is.
- **The words:** "Genesis 12 read" in the serif at 23px; the book's strip of marks, 22px tall, with
  this chapter's mark filling; under it "12 of 50 in Genesis" in muted 13px, its figure turning
  over from what it was.
- **The days in a row** ([the streak](#milestones), `src/streak.ts`) are told when the chapter is
  the first read that day, and only then: a pill of the soft accent with a 17px flame in the accent
  and "4 days in a row" in ink at 600, the figure turning over from what the row was; a row with
  a day of rest in it names it ("4 days in a row, 1 of rest"), which is also why it grew by
  two. The first day of a row says "Day one". A second chapter the same day says nothing of them.
- **A milestone** the chapter reached has the foot of the card, under a hairline: its
  [print](#block-prints) at the left, 76px and turned 2° to the left, and beside it its name in
  the serif at 19px over one quiet line in muted 12.5px ("50 chapters", "Fifty chapters, one at a
  time."). Of several reached at once the greatest has that place; the others stand under it as
  32px prints beside "Also reached: 7 days of reading and the first book finished." Then the one
  to come, in muted 12.5px: "Next milestone: 18 more days in a row to 30." No exclamation mark
  anywhere, and nothing but the print moves. See [Milestones](#milestones).
- **How near the next milestone is** is said, in the same muted line, by a chapter that reached
  none, when it is five chapters or days off or fewer and this chapter brought it nearer: "3
  more chapters to 50.", "1 more chapter of Mark to finish a Gospel." Otherwise nothing is said
  of it.
- **The way on** closes the card: a button as wide as it, 40px, 8px radius, in `--accent-deep` with
  `--on-deep` words at 600, "Next: Genesis 13" and an arrow that steps 3px out under the pointer.
  After a chapter of the plan's current day it goes where the plan goes: "Next in First steps: Luke
  15". The last chapter there is has none.
- **A line to keep** is offered under the way on: "Keep a line" in the accent at 600, 32px tall,
  beside **Undo** where there is one. It sends the card away and opens a small window over
  everything (`components/KeepLine.tsx`), 520px wide at most: "Keep a line from John 3" at 15px
  semibold, one sentence in muted ("Press the verse you want to come back to. It is kept among
  your favourites, in Yours."), then the chapter's verses as rows to press, 44px tall at least:
  the number in faint tabular 12px, the words as they are written in the serif at 15px, growing
  with the text's size. The rows scroll under the heading, so the cross is always there, and on a
  phone the window stops short of the dock. A press makes the verse a favourite, nothing new to
  store, and a line over the foot says so with **Undo** ("John 3:16 kept among your favourites").
  A verse that is a favourite already wears a 14px star in the accent, and a press on it changes
  nothing. The list is the window's own, so it is the same however the text is laid out, in the
  listening view and over a film. Left alone, the card goes as it always did and nothing is
  kept: nothing asks again, and there is nothing to turn off.
- **The fuller version,** for a chapter that finishes its book or reaches a milestone: all twenty
  flecks, flying a quarter further, and a second longer to read it (a milestone, with more to
  read, has 5.2 seconds). A finished book has its own
  [print](#block-prints) pressed whole in the block's place, as wide as the card, over "Genesis
  read" and "All 50 chapters", the strip with every mark inked. A book without a print keeps the
  block.
- **How it moves,** in order, about 120ms apart. The card springs up (420ms, a little past its
  place and back; on a phone it rises from under the foot of the screen). At 120ms the block comes
  down from 1.45 times its size, faster and faster, meets the paper at 340ms, gives 4% and settles
  by 640ms (a print comes from 1.12 times and lands at 380ms); as it lands the card gives 2% under
  it and the flecks fly. At 460ms the words that it is read; at 580ms the strip, its mark filling
  with ink from its foot (600ms), and the count, turning over at 640ms; at 700ms the days in a row,
  the flame catching from an ember at 760ms (it flares to 1.35 times, leans, and burns evenly,
  560ms) and the figure turning over at 820ms; at 940ms the way on. All of it
  is done by 1.4 seconds. A milestone comes after all that as a second, smaller press: at 820ms
  its name and line; at 900ms its print comes down from 1.35 times its size, meets the card at
  1120ms and settles, the card giving 2% under it once more, with no flecks; the prints of any
  others land at 1240ms; the next milestone and the way on wait until 1180ms. Done by 1.5
  seconds. With reduced motion the print is simply there.
- **How it goes:** by itself 2.6 seconds after it came (3.6 in the fuller version, 5.2 with a
  milestone), but not while
  it is pointed at or has the focus; at once on Escape, a tap on it, a press anywhere else, or a
  finger drawing it down 44px, which it follows. Going takes `--quick`: it fades, sinks 10px and
  shrinks 3%. It never takes the focus or the keys from the text. Its buttons are the page's
  last stops, further off than Tab gets in that time, so for a chapter marked with Enter or
  Space it waits: it stays while Tab is on its way, and goes by itself, as above, from the first
  other key (Escape still sends it away at once). A pointer's press, and a chapter heard or
  watched, are as before.
- **Not for** a chapter unmarked, which also sends a card still showing away; nor one read before
  and marked "Read again"; nor a chapter another device marked.
- **Heard or watched to its end,** a chapter has the same card in place of the toast (see
  [Read aloud](#read-aloud)), with **Undo** under it in the accent at 600, since the reader did not
  press anything. The voice reads on into the next chapter by itself, so the way on is offered only
  where the plan followed goes somewhere else. With the moment turned off it is the one-line toast.
- **On a phone** the press comes with a 12ms tap where the web view has one to give (Android; the
  iPhone's has none).
- A screen reader is told the card's words when it comes. The figures as they were, which turn
  over, and the flecks are hidden from it.

### Milestones

Twenty, a ladder from the first day to the whole Bible, each with a [print](#block-prints) of its
own. They are there so that there is always one within reach: the first few come in the first
week, the last takes years.

- **Chapters read:** the first, 50, 100, 500.
- **Books finished:** the first, 10.
- **Parts finished:** a Gospel, the Psalms, the Law (Genesis to Deuteronomy), the New Testament,
  the whole Bible (the two testaments, without the Apocrypha).
- **Days of reading:** 7, 40, 100, 365. A day of reading is a day kept, by a chapter read or by
  verses gone over by heart, as on home, so a day missed takes nothing from these.
- **Days in a row:** 7, 30, 100, 365. They are the streak's (`src/streak.ts`), in which one missed
  day in any seven is a day of rest; a row can end, but a row once reached stays reached and keeps
  its day. With the days in a row turned off (Settings, Today) these four are not offered
  anywhere, and the count is of sixteen.
- **A verse by heart:** one verse gone over five times. Nothing about prayer, ever.

They are worked out from the chapters marked read and when, and from the verses gone over by heart
(`src/milestones.ts`); nothing of them is stored, so they follow the notebook between devices, and
none can be taken back. A translation without the books one needs (no Gospel, no Psalms, fewer
than ten books) is not offered it. Each has three things to say (`WORDS`): its name, what it is
for, and one quiet line for the moment it is reached. No exclamation marks, and nothing about what
is not done.

- **Said once,** by the chapter that reaches it, at the foot of
  [the finished chapter](#the-finished-chapter): its print pressed onto the card, its name and its
  line. Of several reached at once the greatest has the print's place, by the order of the ladder:
  the first chapter, the first book, a Gospel, 7 days of reading, 7 and 30 days in a row, 40 days
  of reading, 50 chapters, a verse by heart, 100 chapters, 100 days of reading, 100 days in a row,
  10 books, the Psalms, the Law, the New Testament, 500 chapters, 365 days of reading, 365 days in
  a row, the whole Bible.
- **The nearest one ahead** is the one with the fewest chapters or days left; a row that has
  ended starts again from nothing, and 10 books is reckoned by the books nearest their end. Of two
  as near, the lower on the ladder. A verse by heart is never the next one until the reader has
  taken a verse up to learn. How far off it is is said in the reader's own units: "3 more days of
  reading", "2 more days in a row", "5 more chapters of Mark", "1,089 more chapters", "Go over a
  verse 2 more times".
- **On Today** (`NextMilestone` in `components/Milestones.tsx`) the nearest one has a row beside
  the list, under the book being read: its print without its ink, 56px, and beside it "Next
  milestone" in muted 12px, its name in ink at 13.5px and 500, and a meter before how far off it
  is. A press opens Stats at the milestones. It is gone once every one is reached.
- **On Stats** (`components/Milestones.tsx`) every one stands in a panel like the others there,
  headed "Milestones" with how many are reached in faint beside it ("3 of 20"). As many to a row
  as fit at 250px or more, 24px apart; one under another on a phone. Each is its print at the
  left, 72px (56px on a phone), and its name in ink at 13.5px and 500 over muted 12px. Those
  reached come first, in the order they were reached, in the window's colour, with their day and
  the book that reached it ("8 December 2026 · Mark"). Those ahead follow, the nearest first,
  without their ink, over a meter and how far off they are. A press on one says under it what it
  is for, in ink ("Every chapter of Matthew, Mark, Luke or John."); one is open at a time. Before
  anything is read Stats shows none of this, and asks the reader in.
- **Books read:** a panel of its own under them, there once a
  book is read through. It has no count: how many books are finished is a figure of the whole
  Bible, above. In it is the **shelf**: the
  [print](#block-prints) of every book read through, in the Bible's order, each in its own part's
  colour, in columns at least 104px wide, 12px apart and 14px between rows, the book's name under
  each in muted 12px. A print opens its book's page, and its title says the day the book was
  finished. A book not finished is simply not there.

### Settings

One window for everything the reader can choose, so that no menu has to grow. Opened by the gear at
the foot of the book list, `Ctrl ,` (`⌘ ,`), "All settings" under View, Not synced and
the sync line (at Sync) and Sinai's name (at About Sinai).

- **Window:** 760 by 580px, raised, 16px radius, over the scrim. Down the left, 184px on the hover
  tint: "Settings" and the pages, 32px rows with an icon (Reading, Appearance, Today, Bibles, Read
  aloud, Sync, About Sinai), the one open on the active tint. At the right the page: its name in Inter 17px
  semibold, then its settings. A close button at the top right, no Done: a choice holds at once.
- **A setting** is a row on a hairline: its name (13.5px medium) over one line saying what it does
  (12.5px muted), and at its end the control: a segmented control, or a switch for what is on or off.
  The line says what the choice changes for the reader, not how it works.
- **Switch:** 36 by 21px, in the accent when on. The whole row turns it.
- **On a phone:** a sheet of full height: the pages as 50px rows, each opening in place with
  "‹ Settings" above its name; a control takes the full width under its line, a switch stays at the end.
- **View** (the sliders on a phone) keeps only what is chosen while reading: the size, verse by verse or
  paragraphs, the text width, and the theme. A new setting goes in the window, not there.

### Sync

- **Sync line:** the foot of the notes panel, 36px under a hairline, 12px faint: a cloud and
  "Synced 14:05" (or "Only on this device", "Syncing…", "Not synced"), with "Sync" or "Set up
  sync" at the right in `--muted`. The whole line opens the sync page; a failed sync lifts it
  to `--muted` and puts the reason in its tooltip.
- **Sync page** (in the settings). Setting up: a sentence on what sync does and that the server
  cannot read it, the server address, a segmented New sync key / Use a key I have, and Start
  syncing as the one accent-filled button. Syncing: the server and its state in a hairline box
  with Sync now, the key in a monospace field (dots until shown, shown at once when just made),
  Show and Copy, and at the foot Delete from the server and Turn off sync. Each asks once more in
  its own words; deleting first says above it what goes and what stays.

### Updates

Computers only: a phone updates through its store, and a copy built by hand never looks.

- **Update button:** when the daily look finds a newer version, a 26px pill in the window bar
  before the named buttons: "Update to 0.2.0" in the accent, 12px medium, on the soft accent. One
  press installs it and starts Sinai again ("Updating…" meanwhile). Where the bar is under 720px
  the pill is a 26px circle with the 14px fetch arrow alone, so the places stay in sight in a
  1024px window with the book list open; it keeps its name, and "Updating…" is always in words.
  Nothing else announces an update: no dialog, no badge.
- **In About Sinai:** under the paragraph, two settings: Look for updates (a switch, on by
  default), and Updates with Check now, or the update itself once found. What a check came to
  ("Sinai is up to date.", or why it failed) takes the place of the second one's line. A look on
  its own says nothing when there is no update or the network is down.

### Window controls

Windows and Linux only. Three 46px buttons the full 44px height of the bar, in the Windows 11
manner: 10px glyphs drawn as 1px strokes (a line, a square with 1.5px corners, two overlapping
squares once maximised, a cross) in `--muted`. Hover fills with `--hover` and inks the glyph,
pressing with `--active`; close turns Windows' own red (`#c42b1c`, the one fixed colour in the
app, because it is the system's) with a white cross. While the window is in the background the
glyphs fade to `--faint` at 70%. In Inset the close button takes the page's 11px inner corner,
and all three reach up and right to the window's edge so a flick to the corner still closes.
They are out of the tab order, as the system's are, and pressing them keeps the focus where it
was. On Windows, resting on maximise offers Windows 11's snap layouts: an invisible native
window lies over the button and answers Windows as a maximise button would
(`src-tauri/src/snap.rs`); it maximises and restores, and reports hover and press so the button
lights as it does under the pointer. The 4px strip along the window's top still resizes.

### Right-click menu

The app's own, in place of the web view's, from a right-click, the context-menu key or
Shift+F10. A raised surface like the translation menu: `--raised`, a `--line-strong` hairline,
12px radius, 5px padding, `--shadow-pop`, at least 212px wide. Rows are 30px, Inter 13px in
sentence case with a Lucide icon at 15px in `--muted`, a 7px radius and the shortcut (Ctrl+C,
Ctrl+K) right-aligned in faint 12px. Groups are split by hairlines that run the full width. One
row is active at a time, from the pointer or the arrow keys alike: the soft accent fill with
the icon in the accent. It pops open from the corner nearest the pointer (see Motion), never
outside the window (8px in), and closes on Escape, a choice, a click elsewhere, scrolling,
resizing and leaving the window.

- **On a verse, or on selected verses:** Copy (when text is selected: the text as it is), Copy
  with the reference ("Copy John 3:16–18", as the selection bar copies), Make a picture, a row of
  the five highlight swatches (Left and Right move along it, the current colour has its ring, the
  active one an accent outline), Remove highlight when there is one, Write a note, Learn by
  heart (Stop learning by heart for one being learnt; not for more than ten verses, as on the
  selection bar), People and places where the verses name any (as on the selection bar; the card
  opened takes the focus, keeps Tab inside and gives the focus back to the verse), and Search for
  the selected words (a phrase when there are several, verse numbers left out). A right-click on
  picked verses keeps them picked; on another verse, the menu is about that verse alone.
- **Anywhere else:** Copy when text is selected, and Go to a passage… (the palette).
- **Text fields keep the web view's menu:** cut, copy, paste, select all and spelling, which a
  menu of our own could only paste with a clipboard permission. In development builds
  Shift+right-click gives the web view's menu, for Inspect.

While the menu is open the selection bar steps aside.

### Read aloud

The natural voices or the system's own (the Web Speech API) read the chapter; voices that send the
text to a server are never used. The logic is in `apps/desktop/src/speech.ts`. It is followed in
the listening view, or on the page: the reader's choice, kept, with the listening view first.

- **Button:** headphones in the top bar, before the notes. It is in the accent while reading,
  and a second press stops. Where there is nothing to read with, neither a voice of the
  system's nor natural ones to download, it is not drawn at all. It also answers Ctrl+Shift+U (pause and go on while reading), and the right-click menu on a verse
  offers Read aloud from here.
- **Where it starts:** at the verse picked, or the first verse on screen below the top bar.
- **Controls on the page:** a 44px raised pill centred 16px above the foot of the page (above the dock on
  a phone), edged in `--line-strong` with the pop shadow, like the selection bar:
  previous verse, a 32px round play or pause in solid accent with accent ink, next verse, the
  place being read in ink 500 tabular figures ("John 3:16"), a hairline, the speed ("1×"), the
  listening view and close. The speed opens a 256px raised card above it: a segmented Speed (0.8×, 1×, 1.25×,
  1.5×), the sleep timer, and the voices for the language as rows like the translation menu's (name in ink,
  region in faint, an accent check). Speed and voice (per language) are remembered.
- **No voice:** when the device has none for the translation's language, the pill says so in a
  sentence ("There is no Swedish voice on this device.") instead of reading in another
  language. Where Sinai has natural voices for it, the pill shows them coming, or offers them,
  under a hairline, and reading starts once they are here. That is how it begins on Android, whose web view has no voice.
- **The verse being read:** verse by verse, a 2px rule in the accent stands in the gap between
  the number and the text, drawn in over 240ms, and the number takes the accent. In paragraphs
  the words carry a 2px underline at 55% of the accent, 0.3em below. Both lie over highlights
  and picked verses without hiding them. The page scrolls (smoothly, the verse at about a fifth
  of the way down) only when the verse leaves the screen, and not for a few seconds after the
  reader has scrolled by hand.
- **On the lock screen**, and among a computer's media controls (`mediaControls.ts`), while a natural
  voice reads: "Genesis 3", the translation under it, how far it has come, previous verse, play or
  pause, next verse. The picture is the book's print in its pale ink across a square of the deep
  fill of its part of the Bible, as in the Ink look of a verse's picture. Android's notice has
  Sinai's mark in one colour.
- **Going on:** at the end of a chapter reading turns to the next in the book, and from a
  book's last chapter to the next book's first (`neighbours`, which steps through each book's
  own list of chapters). Going anywhere else, or to another translation, stops it.
- **Sleep timer** (`setSleep` in `speech.ts`), in the speed card under Speed: a segmented Off,
  Chapter, 15m, 30m, 1h, Chapter a little wider than the others, and under it one faint 11.5px
  line while it is on: "Reading stops at the end of this chapter." or "The voice fades out in
  12 minutes." A 13px moon stands before the speed in the controls while a timer is set, on the
  page and in the listening view's dock.
  - **Chapter** ends the reading where it would have turned to the next chapter, after the
    chapter is marked as read; nothing fades, since the chapter ends by itself.
  - **The minutes** count from the press, by the clock, also while reading is paused. The voice
    sinks to nothing over the last 30 seconds (`FADE` in `audioVoice.ts`): the natural voices,
    and a film's sounds with them, through one gain set on the sound's own clock, so it holds
    with the screen off; a system's voice, which cannot change while it speaks, a verse at a
    time, each quieter than the last. When the time is up reading waits, paused, at the line to
    come, so that play goes on from there; at the end of a chapter it stops instead. The end is
    looked for where a line ends, never with a timer of the web view's, which a locked phone may
    hold back.
  - It is not remembered: it ends with the reading, and once it has run out. Reading on by hand
    after it ran out (a line pressed, play) ends it too, at full strength.
- **A chapter heard in full** is marked as read (`components/Heard.tsx`). The first time, reading
  pauses at its end and a 420px window asks whether to, with "Don't mark them" and "Mark them as
  read"; closed without an answer, it goes on and asks again another time. After a yes, a **toast**
  says so: "Genesis 3 marked as read" in ink 13px and Undo in the accent, on a 44px raised card with
  the look of the controls, 14px above them. It goes after six seconds, not while it is pointed at
  or has the focus, and reading goes on under it. A toast is for what cannot otherwise be taken
  back: this, and a prayer taken off its list ("Taken off the list"). A press that shows what it
  did, and can be pressed again, needs none. With the chapter's moment on, as it is unless the
  reader turns it off, the
  chapter has [its moment](#the-finished-chapter) instead of the toast, with Undo in it.
- **Natural voices:** where Sinai has voices of its own for the language, the speed card ends
  with a section under a hairline. They come by themselves at the first start (not on mobile data,
  where the device says so) with nothing drawn over the page. While they come, the section has a
  4px bar in the accent on the hover tint with Cancel; once there, "Natural voices on this device"
  with Remove, and they head the list ("A voice for each who speaks" in faint). Cancelled, removed
  or not yet come, it says "Natural voices (about 69 MB)" in muted with a Download button, and one
  faint line on what they are, that a computer makes them, and that they are downloaded once and
  then read offline. They read unless the reader picks a system voice, which is kept. For a
  language they do not read, one faint line says that they read English only. Lines play through Web
  Audio, those ahead made while the current one plays, with .5s where the speaker changes and .8s
  between verses (`audioVoice.ts`).

### The listening view

A chapter as a script, over the whole window while it is read aloud (`components/Listening.tsx`,
`styles/listening.css`). It lies under the menus and dialogs, and leaving the chapter closes it.

- **Two columns** (5 to 7): at the left, centred, the book's print, the chapter at 34px serif, the
  verse and the translation in muted, and the cast between hairlines in the serif, each with a 7px
  square; the one speaking in ink 600 with the square in the accent mark. More than six stand in two
  columns. At the right the text, at most 40rem wide, fading at the top and the foot, the line being
  read a little above the middle.
- **Telling and speech:** what the narrator tells is 21px in muted; what is said, 33px at 480 in
  ink, under the speaker's name in 11px capitals in the accent. A long speech (over 150 letters) is
  27px, God's words 42px, and Jesus' words red where the reader has them so. In a chapter that is
  mostly telling (a psalm, a letter) the telling is 25px in ink.
- **The line being read** stands in full, its words coming from 36% into full ink as they are heard;
  those before at half strength, those to come at a third. Pressing a line reads on from it. When
  the reader scrolls by hand the text stays there for four seconds.
- **The verse's number** stands in the margin on the first row of each verse, 11.5px in faint, and
  fades with its line. The reader's own marks stand by it and nowhere else in the text: a star before
  a favourite, the highlight's colour behind the number alone, the note's mark under it. Pressing a
  number picks the verse and brings the bar of the page (`VerseBar`); picked, it stands in full, and
  the text does not move on under it. A press beside it only lets go of it.
- **A star and a note** for the verse being read stand after the translation's name, 15px in faint,
  in the accent once the verse has one.
- **Notes** take the place of the cast and of the print, with the title at the top: the notes pane's
  own list and editor. Reading pauses while a note is written. On a phone they are in the study
  drawer, over the view, and the phone's dock comes back to close it.
- **When God speaks** the page turns over, in 700ms, to the accent's deep ink with paper-coloured
  words, and the print to its light side. Only then: it is the one thing the view does with colour.
- **In plain words:** help to follow along, in the place of the cast; on from the start, and kept as
  the reader leaves it. "What is happening" is the guide's words on this part of the chapter, 15px in
  muted; beside an older English translation, "In today's English" is the same verse from the Berean
  Standard Bible, 18.5px serif in ink. Both labels are 12px in the accent. The column then starts at
  the top, so that the print and the title stand still however long a verse is. On a phone it takes
  30% of the height, the print's room, and fades at its foot; a long verse is scrolled.
- **Head:** a cross, which stops, "Follow on the page", which goes on there, and "In plain words" and
  "Notes", in the accent while they are on. On a phone "Notes" is its icon alone, at the right.
- **The dock:** the phone's ink slab, 60px and at most 660px wide: the line before, a 44px round
  play or pause in the accent mark, the next line, a strip, the time left and the speed. The strip
  has a mark for each line, as wide as it is long to say, speech 22px and telling 8px high, filled
  as far as it has been heard; pressing it goes there.
- **On a phone** one column: the print, the chapter and the cast in a row above the text (many who
  speak scroll sideways, the one speaking in view), the type a fifth smaller. A short phone leaves
  the print out; one on its side has two columns and no print.
- **Motion** is the fades above and the scrolling; with reduced motion everything changes at once. Where
  the system asks for more contrast, the lines around the one being read keep most of their ink.

### A chapter as a film

A chapter that is a story can be watched: linocuts in ink on paper that move while the same voices
read (`components/Film.tsx`, `src/film/`). Genesis 1 to 4, Genesis 7 and 8 (the flood), Genesis 22, 37 and 45, Exodus 3 and 14, Joshua 6, 1 Samuel 17, 1 Kings 19, Job 38, Psalm 23, Isaiah 53, Ezekiel 37, Daniel 3 and 6, Jonah 1 and 2, Matthew 14, Mark 4 and 15, Luke 2, 15 and 24, John 11 and 20, Acts 2 and 9 and Revelation 21 in the King James Version are made. It is an
extra beside the listening view, never in its place: **Watch this chapter**, a solid button in the
accent under the chapter's name, begins it; "Only listen" goes back at the same word; and which of
the two the reader likes is kept. It is offered only where a natural voice reads. Genesis 1, Psalm 23
and Luke 2 come with the app, whole; of every other film the cover does, so all are offered alike,
and the rest of its drawings are fetched from Sinai's site the first time it is watched
(`film/kept.ts`).

- **Which chapters have one** is told wherever a chapter is chosen, and only of films that can be
  watched there and then. In the chapter lists (the book list, a book's page, the phone's sheet) a
  6px play arrow in the accent stands in the number's lower right corner; a book's page says what it
  means at the right of its heading. Under the chapter's title, "Watch this chapter" and how many
  minutes it takes, a 34px hairline button with the icon in the accent. On Watch, **Chapters to
  watch**: a ruled panel with a card for each, as many to a row as fit at 190px or more (two on a
  phone): one drawing of the film in its own colours (its `cover`), the chapter in the
  serif at 16px and the minutes in faint, and after them, where the film is not on this device yet,
  an 11px download mark and what there is to fetch ("5 min · 4 MB"). A film watched to its end wears Today's
  ticked circle in the cover's corner, in its book's colour, and the heading counts them ("1 of 3
  watched"). It is a mark of its own, kept with the reader's other marks and synced with them
  (`set_watched`), so a film watched on the phone is ticked on the computer: set by itself when a
  film has played from its first line to its last with the film in front, whatever is done with
  chapters heard, and not taken off again. Reading the chapter does not tick its film. A film that was not on Watch the last time the reader looked there wears the word
  **New** in the cover's other corner: Inter 11px at 600 in ink, on a pill of the pane's colour. It
  says so for the whole visit and is gone the next time Sinai opens. The device keeps which films
  it has offered (`src/film/seen.ts`), with how the app is set and never in what is synced; to
  someone new nothing is new. A press begins the film at once, or asks first where it has to be fetched. Where none can be watched, the box
  of an empty place says what is missing and leads to it: the voices, or the Bibles.
- **A film that is not on the device** is never fetched by itself. Every way to watch it asks
  first, in the small window of the question about chapters heard: the chapter "as a film" at 15px
  semibold, its cover, one sentence in muted (it is not on this device yet; its drawings, about so
  many MB, are fetched once from Sinai's site and kept here; after that it plays without the
  internet), and "Not now" beside "Fetch and watch" in the accent. While it comes, one line and the
  4px bar in the accent on the hover tint, with Cancel; the film begins by itself once it is all
  here. Where it could not be fetched, the reason stands there instead: without a connection it
  says so, with "Try again"; a film drawn anew since this version says that it needs a newer Sinai,
  with Close alone. A reader who likes to watch hears such a chapter until they ask for its film.
  Settings, Read aloud, ends with one row for them all, "Films on this device": how many are
  fetched and what they weigh, and Remove.

- **The pictures** are block prints like the books', cut as two masks and coloured as they are drawn:
  one ink, one paper, and at most one more colour, kept for what the story turns on: a red in
  Genesis 3 (the fruit, the serpent's eye, the sword), a gold in Genesis 1 (the light and what is lit
  or good to eat). Genesis 2 has both, never in one picture: the gold for all that is given, the red
  for the one tree that is not. In Luke 2 the colour is the child and the light about him: gold by
  night (the angel, the host, the manger), a warm red by day (the child in arms, the boy's tunic). In
  Psalm 23 the gold is the shepherd's: his crook, his light, the oil and the open door. In the flood
  it is the one light left, and then what comes after it: the lamp carried into the ark and its one
  lit window in gold, the olive leaf and the first shoots in green, the fire on the altar in red. In Mark 4 the gold is the seed, what grows from it, and the cloak
  of the one who sows it. In Exodus 3 it is the fire that does not consume, and in what is promised
  the fruit of the land, the river that turns and the gold they go out with. In Exodus 14 it is the
  fire in the pillar, and at daybreak the sun and the light in the cloud. In Luke 15 it is only what
  is lost and found: the one sheep, the one piece of silver, the younger son's cloak. In Daniel 6 it
  is the king's gold, which seals a law that cannot be changed (his crown, his signet, the seals),
  and in the den the light from above, which the seal could not shut out; no angel is shown. In
  Jonah 1 and 2 it is the cloak of the man who flees, so that he can be followed down to Joppa, into
  the hold, into the sea, into the fish and out on the dry land. In Mark 15 it is the purple they dress him in to mock him, the writing set over him and the veil of the temple; the crosses stand far off and small, he is seen only from behind, and the three hours of darkness are nearly black. In John 20 it is what the morning leaves to be seen: the linen lying in the tomb, the two lights where the body lay, the sun coming up and the cloak of the one she takes for the gardener, who stands with his back to us. In Revelation 21 it is the light of the city, which has no need of the sun: the one on the throne is only that light at the head of a stair, and the angel a flame beside the man who sees it. In 1 Samuel 17 it is brass: the giant's helmet, his coat of mail and his greaves, and the king's armour that the boy puts on and puts off again; the giant falls far off, and the sword held up against the sky stands for what it did. In Genesis 4 the red is only ever fire: the flame of the offering that is accepted, the forge and the mark set on Cain; the killing is not shown, only the field left empty with a staff dropped in it. In Genesis 22 it is fire again: the coals the father carries up the mountain and the burnt offering; the binding is seen only from far off, small against the sky, and the knife only in a lifted hand. In Genesis 37 it is only Joseph's coat, so that he can be followed out to his brothers and missed when the coat comes home without him; the kid stands tied and alive, no blood is shown, and Joseph in the pit is a small shape far down. In Genesis 45 it is only the collar of the ruler of Egypt, who is Joseph and is seen only from behind: the red his brothers took from him has become the red he wears, and the walls and pillars of Egypt carry leaves and bands, never its gods. In Joshua 6 it is only the scarlet cord in the window of the house on the wall, the sign sworn to Rahab: it is there while the city is shut, when the wall falls and when her father's house is brought out. The wall falls far off, what is done in the city is not shown, its burning is black smoke over the plain, and the ark is a covered shape on its poles. In 1 Kings 19 it is only Elijah's mantle: on him through the wilderness, wrapped over his face in the mouth of the cave, cast on Elisha at the plough, and on him again on the road the two take together. The angel is a light and what it leaves, the cake on the coals and the cruse of water; Jezebel is her messenger at the door; the slain and the swords are told over places, and the oxen are not shown slain. The wind, the earthquake and the fire are seen from inside the cave, and the still small voice is the stillness after them. In Daniel 3 it is the gold of the image all are told to fall down to, a plain tall shape far off without a face, and then the fire of the furnace, never both in one picture. The fourth in the fire is a pillar of white light beside the three; the men the flame slew are not shown, only the flame over the empty ramp, and what the king's decree threatens is told over the city. In Ezekiel 37 it is the breath of God and nothing else: the wind that carries the prophet and comes from the four winds, and the light his word comes in. The bones lie far off and small, long bones and ribs and never a skull; sinews, flesh and skin are told over the valley and not drawn, and before the breath the dead are rows of covered forms. The graves are closed, with the wind going over them, and the sticks carry plain cuts, no letters. In Job 38 it is light and nothing else: the voice in the whirlwind, the morning stars and the shout of joy, the dayspring, the place where light dwells, lightning, and the stars, which are points of light and never the figures of constellations. God is not drawn: the whirlwind is wind and dust. Job is a small covered shape seen from behind, and the gates of death stand empty. In Isaiah 53 it is life and nothing else: the light through the cloud that stands for the arm of the LORD, the tender plant, and after the grave the new shoots and the morning; between the plant and the tomb there is none. The servant is shown as Jesus is, a covered shape from behind or far off, and nothing that is done to him is drawn: no wound, no stripe, no blow, no cross. What he bears is a load on his back, the lamb and the ewe before her shearers are whole and alive, and the grave is a closed tomb in rock. In Matthew 14 it is his cloak and nothing else. There is none in the king's house, where John's death is told only by places: the prison's shut door, the house lit at night, the hall left empty and a covered bier carried far off, with no sword, no head, no dish and no dancer, and the king a crowned back or a small shape far down his hall. It is first seen far off on the shore; on the sea it is the small shape that comes over the water and the sleeve of the hand that catches Peter, and at the end the hem that the sick touch. In John 11 it is his cloak again. Lazarus is never drawn sick or dead: that is a house, a door and a lamp gone out, and a stone laid against a cave; he is seen alive and on his feet, small and far off in the cave's mouth and then from behind, going home between his sisters. Where Jesus weeps there is only his back among the bowed mourners, and the council is drawn like every other gathering, covered shapes from behind, with what it plans told by a shut door. In Luke 24 it is the risen one's cloak, the light that comes with him, and the linen he left in the tomb, as in John 20, whose own drawing of it is used again. The two men in shining garments are two flames, not figures. On the road, at the table and in the upper room he is seen only from behind or far off; where he shows his hands and his feet there is a wide sleeve and a hem with the hands of others on them, and no wound. Where he is carried up there is cloud and light over the backs of those who look, and no one in it. In Acts 2 it is the fire of that morning: one great flame that parts, and a small one that stands over each head and touches none, never a dove and never a figure; the wind has no colour. Joel's blood and fire and smoke are a red moon over the sea and three far fires, David's Lord at his right hand is the light beside him, the throne is empty but for light, and at the end the same colour is the lamps in the houses. What Peter tells of Jesus is told in the drawings of the other films, where it is his cloak: Galilee, the hill far off, the open tomb. In Acts 9 it is the light that shone on the road to Damascus, only light and no one in it, and it comes again wherever he who spoke in it speaks or makes whole: in Ananias's room, in Aeneas's door, behind the curtain in Tabitha's upper chamber. Saul's blindness is a black picture with two hands in it; the torches of those who hunt have no colour; and Tabitha is seen at her work and then upright, with only what she sewed between. It keeps its colour when God speaks and the rest turns to light;
  what he tells of (Egypt, the land, the way out) is seen in its own colours while he does. What
  comes again looks the same again, with more in it: each evening and morning of Genesis 1 is one
  view of the sea, and by the sixth it holds all that has been made. Films that follow each other
  share drawings: Genesis 2 begins in the night Genesis 1 ends in, and closes on the garden where
  Genesis 3 opens; Genesis 8 begins with the ark alone on the water, where Genesis 7 leaves it; and where the water of life is given, Revelation 21 looks again on the river and the garden of Genesis 2. The ink is the deep colour of the part of the Bible; the
  paper goes from warm to sickly to grey as the story does. The accent and the reader's theme do not
  change them: a film looks the same in light and dark.
- **People** are dark shapes seen from behind or far off, clothed or covered, without features. **God
  is never shown**, only light, wind and what they do. **Jesus is never shown by his face**: a
  wrapped child, a boy and a man seen from behind or far off, in the film's one colour. The shepherd
  of Psalm 23 is the LORD, so he is not seen either: only his crook, its shadow and its reflection,
  and the one who speaks is a young sheep. No text in a
  picture.
- **Movement** is slow and has a reason: the layers of a picture drift apart, a leaf falls, rain drives
  across, eyes open.
  One print soaks through the last in under two seconds. With reduced motion the pictures stand
  still and change with a fade.
- **The words** stand at the foot, centred, in the serif, a phrase at a time and at most three rows,
  filling in as they are heard; those to come are at 60%. The picture sinks into its ink behind them,
  over its lowest third: they have to be read over any drawing. Over them the speaker's name in capitals, the verse, the star and
  the note. The title stands over the opening picture, before the first word.
- **The voice leads.** The film follows how far the voice has come, at any speed, and stands still when
  it is paused. Every sound gives way while someone speaks: a voice is always the loudest thing.
- **The controls** are the listening view's own. They and the head fade after 2.8 seconds without the
  pointer, a touch or a key; pressing the picture pauses and goes on. "In plain words" is then only
  the verse in today's English, on a dark card at the top.
- **Making one:** a story is a list of scenes hung on words of the text (`src/film/genesis-1.ts`), over
  drawings of its own, or another film's, and sounds that all films share. `scripts/film.py` measures the lines, cuts the
  drawings and says how they are asked for. Few drawings, moved well: about forty for six minutes. A
  phone held upright sees the middle third of a picture, so the camera ends on what matters. Nothing
  is listed by hand for a new film: its cover is read out of its story, to come with the app
  (`scripts/film-art.ts`), the build writes every drawing's checksum for the shell
  (`src-tauri/build.rs`), and the web build puts every drawing on the site under a name that
  carries the checksum (`scripts/web.mjs`). While it is made, `pnpm dev` has all its drawings at
  hand. A film drawn anew has new names on the site, so an app from before it says that the film
  needs a newer Sinai.

### About this chapter

- **Where:** above a chapter's first verse, under its title, in both layouts. It is set between
  two hairlines, like the summary a printed Bible puts at a chapter's head, and in Inter rather
  than the serif, because it is about the text and not the text. It has no fill and no card.
- **Folded:** one line, 40px tall (44px at phone width): "About this chapter" at 13px semibold,
  muted, then the chapter's point in faint ink cut off with an ellipsis, and a chevron at the
  end. Hover inks the label and the chevron. The reader's choice to fold or open it is kept
  (`chapter-about` in local storage); a new reader finds it open.
- **Open:** the point at 16px medium ink, then 13px semibold muted headings ("What happens",
  "Why it matters", "Words to know"), body at 14.5px, 1.62, in a 44rem measure. Steps through
  the chapter are rows: the verses in the accent, semibold and tabular, in a 3.4rem column, and
  what happens in them beside. Verses and references are buttons that go to the verse. The
  source closes it at 11.5px in faint ink: "Written for Sinai", or "From Matthew Henry's Concise
  Commentary" where the outline stands in.
- **What it shows:** the guide written for Sinai in the translation's language (Mark so far, in
  English and Swedish), or English when there is none in it. Where there is no guide, an English
  translation shows Matthew Henry's chapter outline; Swedish shows nothing, as Svenska 1917
  prints its own summary at the head of each chapter. Chapter 1 of a book shows nothing from
  Henry, whose first introduction is to the book.
- **Motion:** it opens and folds by its own height (grid rows, 300ms, the ease-out curve) with
  the chevron turning; with reduced motion it changes at once. The text waits up to 400ms for it,
  so a verse jumped to is placed with the block already above it.
- It carries no verse numbers, so reading aloud, picking verses and the verse in view pass it by.

### Footnote card

A 300px raised card in the serif, edged in `--line-strong` with the pop shadow, placed above or
below its marker and kept 12px inside the window. The marker is a raised faint letter that takes
the accent on hover or when open.

### People and places

- **A name in the text:** a dotted underline, 1.5px, in the accent at half strength, set well
  below the letters (0.24em) and firming to the full accent on hover. Nothing else changes: no
  colour, weight or background, so a chapter full of names still reads as plain text, and a
  highlight, a selection, the words of Jesus or the verse being read aloud sit over it unchanged
  (the read-aloud underline takes its place while that verse is read). Only a capitalised word
  whose Strong's number names someone in that verse gets it; "house" in "the house of Millo" does
  not, nor the LORD.
- **Card:** the footnote card's family, grown for reading: 340px (less on a narrow window),
  raised, edged in `--line-strong`, 10px radius, the pop shadow and the pop motion. It opens above
  or below the name, whichever has more room, kept 12px inside the window and scrolling inside
  itself rather than past the edge. It closes on Escape, a press elsewhere or a scroll of the
  text. The name is 21px Literata at 560; the kind and STEP Bible's one-line summary sit under
  it, 12px faint Inter. The meaning and Easton's description are scripture-adjacent, so they
  are in the serif (14.5px, the description muted), each with its source in small faint Inter.
  Family is a two-column list, faint labels and linked names; verses to go to are links in a
  wrapping row, with "and n more". A hairline above the sources ends the card.
- **Map:** 2:1, 7px radius, about 7 degrees across, in the map pane's colours (below): cool
  water a step below the land, a quiet coast, the place a dot of the accent in a ring of the land
  and a soft halo. No modern borders, labels or tiles at this size; strokes stay one pixel at
  any size.
- **Map colours** (`styles/map.css`, shared by the card's map): land and water must read at a
  glance, in light and dark and in every section's colour. Water (the sea and the lakes) is a
  calm blue-grey, the one fixed hue on the map (232 to 240), with 8% of the accent in light and
  6% in dark so it still belongs to the window, and always a step darker than the land: about
  L 0.88 under white land in light, L 0.21 under land at L 0.32 in dark. The land is the raised
  surface (lifted 10% toward the ink in dark), the ground the dots and names stand on. The coast
  is the water mixed a quarter toward the ink, 0.75px; rivers are a deeper stroke of the water's
  blue. Today's borders are a 0.75px broken line (3 on, 2 off) of the land a third toward the
  ink.
- **Map pane** (`styles/map.css`): the card's map grown to a page of its own. Unlike notes and
  search it is a page, as a text is: a card with the pane shadow in Inset, flat in Edge, with a
  hairline under its tab strip. The same sea, land, lakes and rivers fill it, from Spain (which
  Paul hoped to reach) to Persia and from Sheba to the Black Sea. It zooms out until the whole
  of that is in sight with 20px around it: there the map is a sheet edged in `--line-strong` on
  the ground colour. Every
  place is a 2.5px dot of ink at 45% over the land, ringed in the land's colour; a place shown
  at a neighbour's point is an open ring. The chapter's places are the card's mark: a 4.5px
  accent dot with a 10px halo; the place whose card is open gets a 2px accent ring, the one
  pointed at an ink dot. Dots and strokes keep their size at any zoom. Names are in the serif,
  12px muted, the chapter's and the pointed-at 13.5px at 560 in ink, on a 3px halo of the land's
  colour; they are written by importance where they do not collide, so the map is never a pile
  of names and fills in as it is zoomed.
- **Today's world on the map:** for the reader who knows Greece and Cyprus but not where Moab
  was, today's borders (Natural Earth's default lines, taken as they are) and the names of
  today's countries and seas lie behind the places. They are in Inter, never the serif, so then
  and now never mix: countries 10px semibold capitals spaced 0.16em in faint on a halo of the
  land (the map's one use of spaced capitals: a cartographer's convention, not a label), seas
  11px spaced 0.06em in the water's own ink. Countries and seas are written while the pane shows
  more than about 8 degrees across and fade out by 4, where the places take over; the Dead Sea
  and the Sea of Galilee fade in the other way. Names give way: the chapter's places come first,
  then the largest countries (Natural Earth's rank 3 or less) and the two lakes, then the other
  places, then the rest; a country's name may move a line or 28px aside to find room, and gives
  way where it would cover more than two dots. A globe button under the zoom (pressed, in the
  accent) turns the borders and countries off; the seas stay. It is remembered, on by default.
- **Floating over the map:** on `--raised` with a `--line-strong` hairline, 10px radius and the
  pop shadow, 12px in from the edges: at the top left the list
  "Places in John 11" (11.5px semibold muted, then 28px rows of the name in the serif at 14.5px
  after a 7px accent dot with its halo), or "John 3 names no place on the map." in faint; a
  pressed place's card takes its place, at most 330px wide; at the bottom right a column of
  icon buttons (zoom in, zoom out, a hairline, show the chapter's places, a hairline, today's
  countries). On a phone the list is one row along the top, without its title, that a finger
  slides sideways: a column would cover the places it names. The map is a
  grab hand, a pointer over a place, grabbing while dragged; focused, it carries a 2px accent
  ring inside its edge. It moves by itself only to bring a new chapter's places into sight, in
  650ms on the app's ease (drawing back on a long way); under reduced motion it jumps.
- **Chapter list** (for a translation without Strong's numbers): the chapter's names in the
  serif, one row each, with "Person, verses 16, 18" faint on the right; a row opens its card
  in place, inset on the raised surface. Where a chapter names two of one name, the row says
  which: "Apostle, son of Zebedee, verses 19, 29" (Mark 1's two Johns), or for a place its modern
  name, there and in the map's list (Acts 13's two Antiochs).

### The mark

The mountain of the app icon without its tile: `components/SinaiMark.tsx`, drawn from
`src-tauri/icons/source/app-icon.svg` in a 100 by 53 box (give it a width; the height follows).
The face towards the light is `currentColor` and the face in shadow is `--accent`, so the mark
wears the section's colour like everything else, in light and dark. The icon's cream and gold
belong to the icon alone; in the interface there is no fixed brand colour. Where the name is
written beside it, the mark is hidden from screen readers; on its own it is an image named
"Sinai".

It appears in four places, and nowhere else:

- **The foot of the book list:** a 30px row under the books, 8px from the bottom like the
  Inset page: the mark at 24px in `--muted`, seated on the text's baseline, then "Sinai" in
  Inter 12.5px medium. Hover inks both on the hover tint. It opens About Sinai. The books fade
  out under it as they do under the Go to field. The search panel, which takes the sidebar's
  place, has no foot. A gear at the right end of the foot opens the settings. A phone's Books
  screen has no foot either: there the settings are on home.
- **Starting up:** while the books load, the mark at 56px in `--muted` over "Loading…" (12.5px
  faint), centred in the page, after the same 250ms wait as the loading text always had. When no
  Bible opens, the mark at 40px stands above the message.
- **About Sinai:** the last page of the settings, opened from the foot or the palette ("About
  Sinai") too, and beside its name in the list of pages (18px, 22px on a phone). The mark at 46px in ink beside "Sinai" (17px semibold) and the
  version in faint tabular figures, one paragraph on what the app is and its licence, the address
  of the help page (a link like the ones in notes, opened in the browser), then the
  credits as quiet lines under 12px medium headings: each translation with its licence and
  source (from the modules), the commentaries, the people and places data, the map, the
  typefaces and the icons. The CC BY sources must stay credited here.
- **A verse's picture:** at its bottom right, across from the reference, as a printer's mark. It
  is all that says where a picture sent on comes from: no name, no address.
  [A look back](#a-look-back) carries it in the same place.

The name is not written anywhere else in the chrome, and the mark is never a watermark, a
background or a decoration of the reading surface.

### Keys

`kbd` chips: 20px tall, 11px medium Inter, faint text on the hover tint with a hairline and 5px
radius. The command key is written the platform's way (Ctrl or the Command symbol).

### Swipes

On a phone (the compact layout, a finger only) the chapters turn by swiping, as in a native
app; the places are the dock's, so the screen's edges are left to the system's own back
gesture. The logic is `apps/desktop/src/gestures.ts`.

- **Across the text** of a chapter, to the left is the next chapter and to the right the
  previous one. The text slides a little with the finger (at most 96px, giving more slowly the
  further it goes, and only 28px with no chapter that way), then either the chapter turns, with
  its usual arrival, or the text springs back in 260ms.
- Up and down is always the browser's own scrolling. The first 10px of movement decide: a move
  that is not clearly sideways is left alone from then on. A press that sits still for 350ms is a
  long-press to select text and never becomes a swipe; nothing swipes while text is selected,
  from a field or the notes editor, or with the palette open.
- **A sheet** is pulled down by the finger and closes when let go a third of the way down, or
  flicked (see Motion). Scrolled down, in itself or in a list inside it, it scrolls back up
  instead.
- Only `transform` moves. Under reduced motion everything snaps.

### Motion

Everything the reader does is answered by a small movement, and all of it comes from one set of
tokens (`styles/app.css`), a few shared keyframes (`styles/motion.css`) and `motion.ts`. A new
control takes one of the kinds below; it does not bring an animation of its own.

**The tokens.**

- Two easings. `--ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`, for what arrives, opens or glides.
  `--spring`, the same shape with a little give past the end (about 7%, written with `linear()`;
  where a web view has none it is `--ease-out`), for what is let go: a button released, a menu or
  a card popping, a star, a switch's knob.
- Three lengths. `--quick`, 120ms: leaving, and a press going down. `--brisk`, 200ms: appearing,
  opening, gliding. `--slide`, 360ms: the large surfaces (the sidebar, a sheet, panes making
  room) and the spring back to rest. The window's recolour is `--recolour`, 700ms.

**The rules.**

- Only `transform`, `scale`, `translate`, `opacity` and `clip-path` move, and grid rows or a
  height where room has to open. The reading text is never blurred, bounced or held back, and
  nothing changes its layout while it is read; a pane or the sidebar opening is the one thing
  that makes it wrap anew.
- What the reader does often is over in 200ms. What is put away is gone from the page at once
  and leaves as a picture of itself, out of reach, so the next press is never kept waiting.
- Under reduced motion every length is 0: nothing slides, grows or bounces, and each state
  simply changes. That holds for a length written out where it is used as well (a chevron's
  turn, a meter filling): one rule in `app.css` sets every transition's length to 0. A web view too old to tell when an animation has ended changes at once too.

**The kinds.**

- **Pressed.** A button, a tab, a row of a menu and a switch give under the finger or the mouse:
  to 0.97 for a button of ordinary size, to 0.94 at most for an icon, and by no more than 4px
  across a wide row, in `--quick`; let go, they come back with `--spring`. The text never does.
  Hover eases its colour in 120ms.
- **Appearing.** A menu, the selection bar, a footnote or a name's card, the read-aloud bar and
  a toast (`.pop`) grow from 0.94 and fade in, in `--brisk` with `--spring`, from the corner
  nearest what opened them: under the button that opens a menu, at the pointer for the
  right-click menu, on the side of the text a card hangs from. A window over the app's own
  (Settings, About, Sync, the palette) rises 12px from 0.98 as its scrim fades in, in `--brisk`.
  A phone's sheet slides up from the foot in `--slide`.
- **Leaving.** The same way back, quicker: `--quick` for a menu, a card, a window and its scrim,
  `--brisk` for a sheet going down. A sheet follows a finger pulling it down, the scrim
  lightening as it goes; let go a third of the way down, or flicked, it closes from where it
  is, and otherwise settles back in `--brisk`.
- **Room opening.** A book's chapters in the list, a part of the Bible, a new note and a card
  opened on Explore open their room by grid rows in `--brisk` and what is below moves with them
  (`.unfold`); closing takes `--quick`. A note deleted closes up from the height it had. A pane
  that opens or closes has the others glide to their new places in `--slide`, and a new one
  fades in once they have made room; a border dragged, or the window resized, is followed at
  once.
- **Moving between.** The chip of a segmented control, the mark of the tab shown, the square
  under the place showing and the line under the phone's study tabs are one mark that glides to
  the next choice in `--brisk` (`.glides`), without a spring, which would carry it past the end
  of its track. A switch's knob slides in `--brisk` with `--spring`.
- **Marks on the text.** A highlight made while reading is drawn from the start of the verse
  like a stroke of a marker pen, in 200ms for one verse and 40ms more for each further one, up
  to 360ms: word after word along the lines in paragraphs, across the panel verse by verse.
  Taken away, it is wiped off the same way in 120ms. A favourite's star pops once, from 0.4,
  in `--slide` with `--spring`. Marks that were there when the chapter opened are simply there.
- **Lists.** The first six rows of a list that arrives (search results, notes, cross-references,
  the people of a chapter, the day's list on Today) come in one after another, 20ms apart,
  rising 6px in `--brisk`. The rest are there at once, and nothing arrives on scroll.
- **Numbers.** A count that changes (the verses found, the chapters of a book read) counts to
  its new value in `--slide`.
- **Recall.** A right answer hops 3px; a wrong one shakes its head, 4px each way; both in
  `--slide`.

**The larger movements.**

- Chapter arrival is the first of two authored moments: the title fades in from a 6px blur
  (520ms), the text fades and moves in (620ms, 60ms later). A later chapter comes from the
  right, an earlier one from the left, the first one rises 10px. The text is never blurred.
- The finished chapter is the other, and the one place with easings of its own. Its card springs
  up a little past its place and back (`cubic-bezier(0.34, 1.56, 0.64, 1)`; gentler on a phone,
  where it has further to come). The chapter's number, or its finished book's print, is pressed
  the way a block is pressed on paper: it falls faster and faster
  (`cubic-bezier(0.5, 0, 0.9, 0.4)`: a thing let go speeds up), gives as it lands, and settles on
  `--ease-out`, and flecks of ink fly from under it. The words, the mark, the days in a row and
  the way on follow in turn on `--ease-out`, and a milestone's print is pressed the same way,
  last. The times are under
  [The finished chapter](#the-finished-chapter). Each part rests where its motion ends, so nothing
  has to be undone.
- Section change recolours the window over 700ms; the sidebar slides over 360ms. Loading text
  waits 250ms before it appears.
- Going to another page or chapter (home, a book's page, the text), the old one crossfades into
  the new over 200ms, a view transition of the window, and the new one then settles in as
  above. The book list on a computer stays out of the fade, so a book unfolding in it moves by
  itself. Where the web view has no view transitions (older WKWebView) it changes at once. The
  fade lives in the store's navigation (`motion.ts`), so every way of moving gets it.
- A verse jumped to lights up in the soft accent (a rounded panel in verse-by-verse layout, a
  highlighter behind the text in paragraphs), holds, and fades over 3.2s. Its number keeps the
  full accent. A range reads as one panel. In the chapter being read the text glides to it (the
  web view's own smooth scroll); in another chapter the text is placed at the verse before it
  is first drawn, and never scrolls there from the top.
- The keys glide the text: Space and Shift+Space, Page Up and Down, the arrows (40px) and Home
  and End, wherever the focus is on the page, but not in a field, the book list, the notes or a
  menu; with the focus on a verse come to by keyboard, the arrows go from verse to verse instead
  ([Notes and highlights](#notes-and-highlights)). A screen's step leaves 48px of the last one in sight below the bar. A key pressed again
  mid-glide goes on from where the glide was going.
- On a phone the text, the lists and the notes scroll with momentum and give at their own ends;
  the window itself, and the bar with it, never bounces.
- Under reduced motion, besides the kinds above, the slide, the recolour, all entrance
  animations, the crossfade between pages, every glide, the next chapter's nudge, a chapter
  mark growing in, [Today's own motion](#home-and-book-pages) and the whole of the finished
  chapter are switched off: the finished chapter's card stands there at once with every word,
  no fleck flies, and it goes at once. A verse jumped to stays marked instead of fading.

## Do's and Don'ts

### Do:

- **Do** use the token names (`--ink`, `--muted`, `--faint`, `--line`, `--accent`, `--accent-soft`,
  or `text-ink`, `bg-accent-soft` in Tailwind) for every new colour.
- **Do** give anything that stands for a particular section its own `--accent-h` and `--accent-c`
  plus the `tint` class.
- **Do** set the Bible text, and titles that name a place in it, in Literata; set everything else
  in Inter at 11.5–13px.
- **Do** respect `--measure` and the reader's layout choice in anything that shows scripture
  (search results, parallel columns, notes beside the text).
- **Do** put floating surfaces on `--raised` with a `--line-strong` hairline and `--shadow-pop`.
- **Do** check every new surface in light and dark, and in both Inset and Edge.
- **Do** keep Tab inside a window that stands over the rest of the app (`useTabInside` in
  `components/Modal.tsx`): Settings and the other windows, the palette, a phone's sheets, the
  listening view and a film. After its last stop comes its first, and Escape leaves it.
- **Do** write reading-surface styles by hand in `reading.css`; use Tailwind for the chrome.
- **Do** use Lucide icons at 15–17px with a 1.75 stroke in the chrome.

### Don't:

- **Don't** turn reading into a game: no badges, points, coloured confetti or nagging about a
  broken streak. The one burst is the flecks of ink at
  [the finished chapter](#the-finished-chapter); the days in a row are told when they grow and
  never mourned when they end. The twenty [milestones](#milestones) are prints, told once and
  kept with their days; the ones ahead show how far off they are and nothing else: no locks,
  no levels, no rarity, nothing to compare with anyone. Add no more lightly, and never one that
  can be taken back.
- **Don't** spread the mark or the name Sinai beyond the places in [The mark](#the-mark), and
  don't colour it with the icon's cream and gold: in the interface it is `currentColor` and the
  accent.
- **Don't** add crosses, parchment, gold, stained glass or old-book decoration. The paper is a
  warm colour and a fine grain: no torn edges, stains, deckled borders or blackletter.
- **Don't** introduce a fixed brand colour or a plain grey; colour comes from the section.
- **Don't** set the root `--accent-h` directly; let `App.tsx` turn it the short way round.
- **Don't** use the accent for body text or large fills. The next-chapter block is the one large
  fill, in the deep colour; a book's print, the numeral on home, the marks and the block pressed
  at a finished chapter are the only big colour besides.
- **Don't** put pictures beside scripture on the page, or a book's print anywhere but home, its
  page, the listening view, the finished chapter of a book read through and the shelf of books
  read; nor a milestone's anywhere but the finished chapter that reaches it, the milestones on
  Stats and Today's row for the next one. A film of a chapter is watched instead of read, and only when asked for.
- **Don't** add a Previous and Next pager at the foot of a chapter; the next-chapter block is the
  way on.
- **Don't** wrap the translation, counts or section names in pills or badges; they are plain
  labels.
- **Don't** spread caps beyond the places listed under Caps, and never set a title, a button or a
  sentence in them.
- **Don't** blur or animate whole chapters of text, and don't add motion the reader did not cause.
- **Don't** load fonts, icons or anything else from the network. A film's drawings are the one
  thing fetched, by the shell and at the reader's press ([A chapter as a film](#a-chapter-as-a-film)).

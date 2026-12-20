# The workspace

On a computer, Sinai is a workspace of panes: the text, a second translation, notes, search,
and later the study tools, side by side and arranged the way the reader likes. On a phone it
stays one pane at a time, with the drawers and swipes. This page records what was decided on
2026-12-20, before building. Change it when the decisions change.

## Panes and tabs

- **Free docking.** Any number of panes. A tab dragged to an edge of a pane splits it there;
  dragged onto a pane's tab strip, it joins that pane. The borders between panes are dragged to
  resize. The arrangement is remembered.
- **It starts familiar.** A new install opens on the text with the notes beside it, as before.
  "Open beside" and dragging a tab out are the ways to add more. A few one-click arrangements
  sit in a menu: **Study** (text, a second translation, notes), **Compare** (two translations)
  and **Just reading** (the text alone).
- **Panes in windows of their own** (for a second screen) come later. Nothing is built in a way
  that prevents taking a pane out into its own window.

## Following the verse

- A pane **follows the text being read**, as e-Sword's do. Its tab carries a small link toggle;
  unlinked, it stays where it is and can be read on its own.
- Two linked translations **scroll together**, verse by verse, whichever one is scrolled.
- The pane that was last read in leads: moving there moves the linked ones.

## The bars

- **The window's top bar** keeps what belongs to the whole window: the book list, Go to a
  passage, search, sync, and the window controls.
- **Each pane has a slim tab strip** with what belongs to it: its translation, its layout
  (verses or paragraphs), and its text width.

## Text width

- Set **per pane**, and remembered, by dragging handles on the text's margins, as on a ruler.
- The handles snap to the four widths the reader knows (narrow to wide) and can stop anywhere
  between them.

## Kinds of pane

First: **Bible text** in any installed translation, **notes**, **search**, and the **book page**.
Commentaries, cross-references, people and places, and the lexicon come as further kinds of pane
when the study tools arrive.

## Built from parts

Each feature registers what it adds in one place: a **kind of pane**, a **command** (for the
palette and a key), an entry in the **right-click menu**. The app's own features are built that
way, so that a plugin system later is mostly opening that door to others. A theme system fits
the same way, since every colour is already a token in `styles/app.css`.

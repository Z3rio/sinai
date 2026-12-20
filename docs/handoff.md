# Handoff, 20 December 2026

Where the work stood when the session on the owner's Windows PC stopped. Read CLAUDE.md, README.md
and CONTRIBUTING.md first; commits carry the human author only, no AI attribution, and go
straight to `main` (no pull requests for now).

## Done and on `main`

- Map pane: land and water read correctly, zooms out to the whole region (Spain to Persia),
  today's countries and seas behind the biblical places, a globe toggle.
- Svenska 1917: each chapter's printed summary is one `summary` heading (a lead paragraph), not
  broken pieces; stray verse text restored.
- Names are tappable in translations without Strong's numbers (Svenska 1917, added Bibles),
  learned at run time from the KJV's mentions (`crates/core/src/study/names.rs`).
- Read chapters are marked in the book list.
- Chapter guides ("About this chapter"): a `guide` module kind, `data/guides/<lang>/<BOOK>.md`,
  built by `pnpm module:guides`. `bible build-guide --check` now also checks that the steps under
  "What happens" cover every verse the Bible has, once and in order.
- Guides written for every chapter of the 66 books, in English and Swedish, except what is listed
  below.

## Not finished

1. **Guides: all 1,189 chapters written, en and sv, not yet built and looked at in the app.**
   - Run `pnpm module:guides` from the repo root: it rebuilds `bible` (the stricter check that
     reads real verse numbers is only in the new build) and checks both languages. The writers'
     own coverage check passed for every book; the old build gave false alarms where Svenska 1917
     lacks a verse row (Dan 4, Luke 20 and 23, John 5, Acts 28, Col 4), which the new check
     accepts. Fix anything it still reports.
   - Then open a few chapters in the app in English and Swedish (e.g. Genesis 1, Psalm 23,
     Isaiah 53, Romans 9, Revelation 13) and commit nothing generated (modules are gitignored).
   - The owner has not yet read the guides beyond Mark; the licence of the guide text is
     GPL-3.0-or-later for now (a Creative Commons licence may suit prose better: owner's call).
   - Svenska 1917 module quirks the guides work around: merged verses (Job 40:1–2, Col 4:2–3,
     2 Kings 21:25–26, Ps 13 and 49), missing late verses (Matthew 17:21 etc.). Not bugs in the
     guides.
2. **Buttons for the commentary, people and places and the map**, like the notes button (owner's
   request: "there is no button to open the map and commentary and such"). Finished on branch
   `wip/study-buttons` (commit `ade7f71`, `pnpm check` passed, not yet looked at in the real app):
   on a computer, Notes, Commentary, People and places and Map buttons in the window bar (a press
   shows the pane, brings it to the front if hidden, closes it if in front; below 660px of bar
   they fold into one "Study tools" menu); on a phone, the notes drawer holds all four tools under
   tabs, and the header's button opens it at the last tool used. Merge it into `main` (reword the
   commit message if you like), check it by eye at 760px and on a phone width, push.
3. **New iPhone build** after 1 and 2: `gh workflow run ios.yml`, download the `Sinai-iPhone-<sha>`
   artifact; the owner installs `Sinai.ipa` with Sideloadly on Windows, same Apple ID and same
   bundle-ID setting as before so it updates in place (free Apple ID: reinstall every 7 days).
4. **Natural voices for read-aloud**: still waiting on the owner's yes to add the Phonon (English)
   and Piper (Swedish) engines and to change CLAUDE.md's offline rule so a voice can be downloaded
   when the reader presses Download. Research in `docs/research/natural-voices.md`, scaffolding in
   `apps/desktop/src-tauri/src/voices/`. Do not do this without the owner's explicit go-ahead.
5. **Apocrypha guides** (Tobit, Judith, Sirach and the others only Svenska 1917 has): not written.
6. Known limitations: commentaries and names use KJV verse numbers (about 100 Swedish chapters are
   numbered differently); Daniel 3–4 names miss in Swedish; peoples written in small letters in
   Swedish ("araméerna") are not tappable; a finished reading plan cannot be restarted; the
   speech pill and the selection bar may overlap on a phone.

## Owner's standing preferences

- Commit and push to `main` as needed; no pull requests; no Claude attribution anywhere.
- Never print or commit the sync key or `apps/sync/.env.local` (`DATABASE_URL`).
- Offline except the reader's own sync server (`https://sinai-sync.vercel.app` is the owner's).

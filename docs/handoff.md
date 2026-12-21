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

Moved to [GitHub issues](https://github.com/Z3rio/sinai/issues) on 21 December 2026. Items 1 and 2 of this list were done
(the guides were built and tested, and the study buttons merged); the iPhone build now goes to
TestFlight with each release.

## Owner's standing preferences

- Commit and push to `main` as needed; no pull requests; no Claude attribution anywhere.
- Never print or commit the sync key or `apps/sync/.env.local` (`DATABASE_URL`).
- Offline except the reader's own sync server (`https://sync.sinaibible.com`, also at `https://sinai-sync.vercel.app`, is the owner's).

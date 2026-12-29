# Sync

Sinai syncs the reader's notebook (notes, highlights, favourites, chapters read, films watched,
the reading plan and the time for a day, the verses learnt by heart and the prayer list) between devices through a small server that
only ever holds data it cannot read. This page is the protocol: the server
(`apps/sync`) and the client (`crates/core/src/sync.rs`, with the network calls in
`apps/desktop/src-tauri`) both follow it.

## The sync key

Sync has no accounts. Turning it on makes a **sync key**: 20 random bytes, written as 32
characters of Crockford base32 in groups of four (`7K3Q-M2XD-…`). A second device joins by
entering the same key and the server's address. Losing every device and the key loses the
notes: the server cannot help, by design.

Everything else is derived from the key with HKDF-SHA256 (no salt, the key is already
uniformly random), each with its own `info` string:

| `info`             | Length | Use                                                         |
| ------------------ | ------ | ----------------------------------------------------------- |
| `sinai sync space` | 16     | The space id, sent as 32 hex characters                     |
| `sinai sync auth`  | 32     | The password for the space, sent as base64url               |
| `sinai sync seal`  | 32     | XChaCha20-Poly1305 key for record contents                  |
| `sinai sync names` | 32     | HMAC-SHA256 key that turns a record's name into its wire id |

The server stores the SHA-256 of the password, never the password itself, and never sees the
seal or names keys.

## Records

Each note, each highlighted verse, each mark, each passage learnt by heart and each prayer is
one record, and so is the reading plan. Its **name** says what it is: `note:<id>`,
`highlight:<BOOK>.<chapter>.<verse>`, `mark:<kind>:<BOOK>.<chapter>.<verse>`, `plan`,
`by_heart:<BOOK>.<chapter>.<verse>-<end chapter>.<end verse>` or `prayer:<id>`. A mark's kind is `favourite` (a verse, or a
whole chapter as verse 0), `read` (a chapter, always verse 0), `watched` (a chapter whose film
was watched to its end, always verse 0; its `updated` is when it last was) or `learned` (a question
on Learn that was read: its name, such as `how-to-live`, stands in the place of the book, and its
chapter and verse are 0). There is one plan record, as
the reader follows one plan at a time. On the wire a record goes by its **id**,
the first 16 bytes of `HMAC-SHA256(names key, name)` as 32 hex characters, so the server
cannot tell which verses are highlighted.

The contents are JSON:

```json
{ "v": 1, "kind": "note", "id": "…", "title": null, "body": "…",
  "passage": { "book": "JHN", "chapter": 3, "verse": 16, "end_chapter": 3, "end_verse": 16 },
  "created": 1797780183285, "updated": 1797780183285, "deleted": false }
{ "v": 1, "kind": "highlight", "book": "JHN", "chapter": 3, "verse": 16,
  "colour": "yellow", "updated": 1797780183285 }
{ "v": 1, "kind": "mark", "mark": "read", "book": "JHN", "chapter": 3, "verse": 0,
  "marked": true, "updated": 1797780183285 }
{ "v": 1, "kind": "plan", "plan": "new-testament-90", "start": "2026-12-20",
  "updated": 1797780183285 }
{ "v": 1, "kind": "by_heart",
  "passage": { "book": "PSA", "chapter": 23, "verse": 1, "end_chapter": 23, "end_verse": 2 },
  "added": 1797780183285, "step": 2, "due": "2027-01-02",
  "gone_over": [1797780190000, 1797866590000], "updated": 1797866590000 }
{ "v": 1, "kind": "prayer", "id": "…", "body": "…", "passage": null,
  "created": 1797780183285, "answered": null, "updated": 1797780183285, "deleted": false }
```

A removed note has `deleted: true` and empty contents; a removed highlight has `colour: null`;
a mark taken away has `marked: false`; a stopped plan has `plan: null` and `start: null`; a
passage no longer learnt by heart has `due: null` and `step: 0`, and keeps `gone_over`; a removed
prayer has `deleted: true`, an empty `body` and no `passage` or `answered`. A chapter's `updated`
is also when it was read.

A passage learnt by heart is a verse or a run of at most ten in one chapter. `step` (0 to 7) is
how far it has come along the gaps of 1, 2, 4, 7, 14, 30, 60 and 120 days
(`crates/core/src/by_heart.rs`); `due` is the next day to go over it, a date in the reader's own
time like a plan's `start`; `gone_over` holds the moments it was gone over, oldest first. A
prayer's `answered` is the moment it was marked answered, or null while it is still prayed for.

A plan's `plan` is one of `first-steps-30`, `bible-year-mixed`, `bible-year-story`,
`bible-year`, `new-testament-90-mixed`, `new-testament-90`, `gospels-30` or
`psalms-proverbs-31` (`crates/core/src/plans.rs`). The same reading in another order is a plan
of its own; the two without a word at the end run cover to cover. `start` is the plan's first
day as a date in the reader's own time, not a moment: day one is the same date on every device,
wherever it is. How far the reader has come is not a record: a day of the plan is done when its chapters
are marked read. A plan read again has `since`, the moment that began: then only chapters
marked read since (a mark whose `updated` is not earlier) count. Otherwise `since` is left out,
and every chapter read counts.

The plan record also holds the time the reader has said a day may take, as `minutes` (the app
offers 5, 10, 15, 20 and 30; any whole number above 0 is read):

```json
{
  "v": 1,
  "kind": "plan",
  "plan": "bible-year",
  "start": "2026-12-20",
  "updated": 1797780183285,
  "minutes": 10
}
```

A plan is then made for a day of about so many minutes of reading, at 220 words a minute, and
runs as many days as that takes (`Definition::make_for` in `crates/core/src/plans.rs`), so two
devices show the same days only when they agree on it: that is why it travels in this record
and is no setting of one device. `minutes` is left out when the reader has not said, as it was
before they could. It stays when the plan is stopped, so a record with `plan: null` and
`start: null` may still carry it: the time is also what Today keeps to, with or without a plan.
When it changes in the middle of a plan, `start` is moved in the same change, so that the
reader's next day in the plan as it is made anew is today's.

A client keeps a record whose `colour`, `mark` or `plan` it does not know, without acting on
it. A record whose `kind` it does not know, or whose contents it cannot read at all, it passes
over: it stores nothing of it, changes nothing, sends nothing back and moves its cursor on. The
record stays on the server, and as its name is of a kind the older client never makes, the
older client cannot write over it. Marks came after notes and highlights, the plan after marks,
a plan's `since` after the plan, verses by heart and prayers after that, and a plan's `minutes`
last: a client that gains any of them pulls everything again once, from no cursor, to pick up
records it had passed over or read only in part. None of them changed the protocol or the server.

A client from before `minutes` (0.3.32 and earlier) reads the plan record without it, as it
reads any record with a field it does not know. It keeps the plan and shows it from the same
first day at the plan's own length, so its days are not the newer devices' days; a chapter read
counts on every device alike, since how far the reader has come is no record. As its days are
longer or shorter, it may say the reader is ahead, or offer to move the plan to where they left
off. If the reader moves, restarts or stops the plan there, it writes the record back without
`minutes`, and as the later change that takes the time away on every device: the plan stays, at
its own length, until the time is said again. A film watched came
later still, as a kind of mark, and a question read on Learn after it. Neither needs such a pull: a client from before it has marks, so it
keeps the record like any mark, shows nothing for it, and sends it on unchanged if it is ever
asked to send everything.
Single records are never removed from the server; the reader can delete the whole space (below).

Sealed, a record is `base64url(0x01 ‖ nonce (24 bytes) ‖ ciphertext and tag)`, with the
record's id as associated data, so a record cannot be moved to another id unnoticed.

## Merging

The server keeps whatever was sent last; devices decide what wins. Each record carries
`updated`, the time of its last change in milliseconds. When a device receives a record:

- newer than its own copy, or unknown: take it;
- older than its own copy: keep its own, and send it again (another device sent the older
  one later, and the server must end up with the newer one);
- the same time but different contents: the larger JSON text wins, the same way on every
  device;
- the same: nothing to do.

A passage learnt by heart is the one record two devices may both have added to while apart: each
time it is gone over is a moment in `gone_over`, and a day in the reader's row of days. Taking
the later record whole would drop the other device's day, so its two copies become one
(`ByHeart::with` in `crates/core/src/by_heart.rs`):

- `gone_over` is every moment in either copy, oldest first;
- `added`, `step` and `due` are the later change's, together, as it left them. So a passage
  taken out on one device after it was gone over on another is out, and one gone over after it
  was taken out elsewhere is still learnt; either way the day it was gone over stays. Two changes
  at the same moment are told apart by the larger `due`, then `step`, then `added`, the same
  way on every device;
- where that is one of the two copies as it stands, it is that copy; where it is neither, its
  `updated` is the later copy's plus one millisecond, and it goes to the server.

Whichever of two devices syncs first, both come to the same record, and a sync after that
changes nothing. Three or more that each went over it apart come to the same times and the same
rest; `updated` may differ by a millisecond or two until each has pulled the latest, which then
wins as any later record does.

The record's form is as it was, so a device from before this merge reads it, and because it is
newer than both copies, takes it whole and has both days as well. Such a device still drops its
own day if it pulls a later copy before it has pushed its own: only a newer Sinai mends that.

A sync is: pull every change since the cursor, merge, then push every record changed here.
A pushed record is only marked sent if it has not changed again while the sync was running.

## The server

Two endpoints under `/api/v1`. `records` takes the space id in a `Sinai-Space` header and the
password as `Authorization: Bearer <password>`. The first request with a new space id
creates the space; after that the password must match.

`GET /api/v1/records?after=<cursor>` answers
`{ "records": [{ "id", "data" }], "cursor": "…", "more": false }`, in the order they were
written, at most 500 at a time. Without `after` it starts at the beginning. The cursor is
opaque to the device.

`POST /api/v1/records` takes `{ "records": [{ "id", "data" }] }`, at most 500 records and
64 KiB a record, and answers `{ "ok": true }`. Every record in one push gets the same place in
the order, after everything already stored.

`DELETE /api/v1/records` deletes the space's records for good and answers `{ "ok": true }`, also
when asked again. Only the space's id, the hash of its password and when it was deleted stay, so
that a device still syncing with the key is told (410) and does not quietly make the space again
and send everything back. A deleted space no longer counts towards `SINAI_MAX_SPACES`, and its key
cannot be used on that server again. The device that asked turns off sync; the others keep their
notes, and show what the server said until sync is turned off there too.

`GET /api/v1/health` answers `{ "ok": true, "version": 1 }` and needs no headers.

Errors answer `{ "error": "…" }` with 400 (bad request), 401 (wrong password), 403 (the server
takes no new spaces), 405 (a server from before `DELETE`), 410 (the space was deleted), 413 (too
large) or 500.

Every answer allows any origin (`Access-Control-Allow-Origin: *`), and `OPTIONS` answers a
browser's preflight, so Sinai on the web can sync from its own address. That gives another page
nothing: a request needs the space's password, sent in a header rather than a cookie, and what
comes back is sealed.

## Running a sync server

The server is `apps/sync`: two small functions over a Postgres database. On Vercel's free plan
with a free Neon database it costs nothing for one person's notes.

1. On [vercel.com](https://vercel.com), choose **Add New → Project** and import this
   repository. Set **Root Directory** to `apps/sync` and the framework preset to **Other**;
   there is nothing to build.
2. Under the project's **Storage**, create a **Neon** (Postgres) database and connect it to the
   project. That sets `DATABASE_URL`, which is all the server needs. It creates its tables on
   first use.
3. Deploy, then open `https://<your-project>.vercel.app/api/v1/health`. It should answer
   `{"ok":true,"version":1}`. That address, without the path, is what the app asks for.

The same from the command line, in `apps/sync`: `vercel link`, then `vercel integration add
neon` (which creates the database, connects it and writes its address to `.env.local`, which
stays out of git and out of uploads), then `vercel deploy --prod`. `vercel.json` sets the
deploy up: no build, and only `public/` served as files besides the two functions.

`SINAI_MAX_SPACES` (default 10) caps how many sync keys the server takes, so a stranger who
finds the address cannot fill your database. For the same reason it takes no new ones once 1,000
have been deleted.

To try sync without a hosted server, run `pnpm --filter sync dev`. It serves on
`http://localhost:8787` from an embedded Postgres held in memory, or in the folder named by
`SINAI_SYNC_DATA`. With it running, `SINAI_SYNC_TEST_SERVER=http://localhost:8787 cargo test -p
bible-desktop -- --ignored` syncs two notebooks through it.

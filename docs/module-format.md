# Module format (version 1)

A module is one Bible translation in one file. The file is an ordinary SQLite database, so any
SQLite tool can open it. The code that reads and writes it is in
[`crates/core/src/module`](../crates/core/src/module).

The same file format also holds study material that is not a translation. Its `meta` table says
which kind a file is; so far there is one other kind, the people and places the text names
([below](#study-modules-people-and-places)).

Nothing has been released yet, so version 1 may still change without a version bump. After the
first release, any change to the layout below raises the version.

## Identifying a module

| Setting          | Value                 | Meaning                                       |
| ---------------- | --------------------- | --------------------------------------------- |
| `application_id` | `0x4249424C` ("BIBL") | The file is a module, not some other database |
| `user_version`   | `1`                   | The format version                            |

A reader refuses a file with a different `application_id`, and refuses a `user_version` it does
not know. A Bible reader also refuses a file whose `meta` `kind` is not `bible`, so a study
module in the same folder as the translations is never offered as one.

## Tables

```sql
CREATE TABLE meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
) WITHOUT ROWID;

CREATE TABLE books (
    code     TEXT PRIMARY KEY,   -- USFM book code: GEN, PSA, JHN, ...
    position INTEGER NOT NULL,   -- order in the canon, see crates/core/src/canon.rs
    name     TEXT NOT NULL       -- the book's name in the module's own language
) WITHOUT ROWID;

CREATE TABLE verses (
    book    TEXT NOT NULL REFERENCES books (code),
    chapter INTEGER NOT NULL,
    verse   INTEGER NOT NULL,
    content TEXT NOT NULL,       -- JSON, described below
    PRIMARY KEY (book, chapter, verse)
);
```

### `meta` keys

| Key            | Required | Example                  |
| -------------- | -------- | ------------------------ |
| `kind`         | yes      | `bible`                  |
| `id`           | yes      | `kjv`                    |
| `name`         | yes      | `King James Version`     |
| `abbreviation` | yes      | `KJV`                    |
| `language`     | yes      | `en` (a BCP 47 tag)      |
| `license`      | yes      | `Public Domain`          |
| `source`       | no       | where the text came from |

A text imported from a file that does not say its language, and whose words do not make it
plain, has `und`, BCP 47's tag for an undetermined language. One that does not state its licence
has `Unknown`. An e-Sword Bible says neither.

### Books and chapters

A book's chapters are whatever chapter numbers its verses have. They are not stored separately,
because a book need not start at chapter 1 or be free of gaps: the Greek additions to Esther in
the King James Apocrypha begin at chapter 10.

## Verse content

`content` is a JSON array of nodes, in reading order. Plain text is a bare string. Everything
else is an object with one-letter keys, which keeps a text with Strong's numbers on every word
small.

| Node           | Form                                          | Notes                                                    |
| -------------- | --------------------------------------------- | -------------------------------------------------------- |
| Plain text     | `"In the beginning "`                         |                                                          |
| Annotated text | `{"t": "God", "s": ["H430"], "m": ["added"]}` | `s` (Strong's numbers) and `m` (marks) are each optional |
| Break          | `{"b": "paragraph"}`                          | `b` is `paragraph`, `line` or `blank`                    |
| Poetry line    | `{"b": "line", "l": 2}`                       | `l` is the indent level, starting at 1                   |
| Heading        | `{"h": "section", "t": "The Beatitudes"}`     | `h` is `section` or `title` (a psalm's title)            |
| Footnote       | `{"n": "Or, overcame."}`                      |                                                          |

Marks: `added` (words supplied by the translators, printed in italics), `divine_name` (the
LORD), `words_of_jesus`, `foreign`.

Strong's numbers are written as an upper-case letter and a number with no leading zeros: `G746`,
`H1254`.

A break or heading sits in the verse it comes before. A paragraph that starts between verse 5
and verse 6 is the first node of verse 6.

Example, John 1:6 (wrapped here; stored on one line):

```text
[{"b":"paragraph"},"There ",{"t":"was","s":["G1096"]}," a ",{"t":"man","s":["G444"]}," ",
 {"t":"sent","s":["G649"]}," ",{"t":"from","s":["G3844"]}," ",{"t":"God","s":["G2316"]},
 ", ",{"t":"whose","s":["G846"]}," ",{"t":"name","s":["G3686"]}," ",
 {"t":"was","m":["added"]}," ",{"t":"John","s":["G2491"]},"."]
```

## Study modules: people and places

A module of kind `study` holds the people and places the Bible names, and the verses that name
each, by the Strong's number of the word that names them. The code is in
[`crates/core/src/study.rs`](../crates/core/src/study.rs); the bundled one,
`people-places.sqlite`, is built by `pnpm modules` from the files in
[`data/derived/people-places`](../data/derived/people-places), which say where the data comes
from and how it was changed.

It has the same `application_id` and `user_version`, and a `meta` table with `kind` (`study`),
`id`, `name`, `license` and, optionally, `source`.

```sql
CREATE TABLE entries (
    id          INTEGER PRIMARY KEY,
    key         TEXT NOT NULL UNIQUE,  -- STEP Bible's unique name: Joseph@Gen.30.24-Rev
    kind        TEXT NOT NULL,         -- person or place
    name        TEXT NOT NULL,
    summary     TEXT,                  -- one line: "Jacob's son living at the time of the Patriarchs"
    meaning     TEXT,                  -- what the name means
    description TEXT,                  -- a few sentences
    longitude   REAL,                  -- a place's point, in degrees
    latitude    REAL,
    near        TEXT,                  -- shown at this place nearby, its own site not being known
    site        TEXT                   -- the site's modern name
);

CREATE TABLE relations (
    entry    INTEGER NOT NULL REFERENCES entries (id),
    relation TEXT NOT NULL,            -- father, mother, sibling, partner or child
    other    INTEGER NOT NULL REFERENCES entries (id),
    PRIMARY KEY (entry, relation, other)
) WITHOUT ROWID;

CREATE TABLE mentions (
    book    TEXT NOT NULL,             -- USFM book code
    chapter INTEGER NOT NULL,
    verse   INTEGER NOT NULL,
    strong  TEXT NOT NULL,             -- the Strong's number of the word that names them: H3130
    entry   INTEGER NOT NULL REFERENCES entries (id),
    PRIMARY KEY (book, chapter, verse, strong, entry)
) WITHOUT ROWID;

CREATE INDEX mentions_by_entry ON mentions (entry);
```

`relation` reads from the entry: `(Joseph, father, Jacob)` says Jacob is Joseph's father. Every
link is stored from both sides, so `(Jacob, child, Joseph)` is there too.

A word is matched to a person by its verse and Strong's number together, which is what tells two
people of one name apart: H3130 in Genesis 30:24 is Jacob's son, G2501 in Matthew 1:16 is
Mary's husband. Verses are in the King James Version's numbering. Strong's numbers are written as
in a Bible's content, with no leading zeros and no letter after the number (`H6152`, not
`H6152a`).

## Not in version 1 yet

Full-text search index, cross-references, a versification mapping between translations, and
module kinds other than `bible` and `study` (commentaries, lexicons).

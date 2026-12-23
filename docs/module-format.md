# Module format (version 1)

A module is one Bible translation, or one commentary, in one file. The file is an ordinary SQLite
database, so any SQLite tool can open it. The code that reads and writes it is in
[`crates/core/src/module`](../crates/core/src/module).

The same file format also holds study material that is not a translation. Its `meta` table says
which kind a file is; so far there are five other kinds, the people and places the text names
([below](#study-modules-people-and-places)), guides to the chapters ([below](#guides)),
cross-references ([below](#cross-references)), a lexicon ([below](#lexicons)) and a topical
index ([below](#topical-indexes)).

Nothing has been released yet, so version 1 may still change without a version bump. After the
first release, any change to the layout below raises the version.

## Identifying a module

| Setting          | Value                 | Meaning                                       |
| ---------------- | --------------------- | --------------------------------------------- |
| `application_id` | `0x4249424C` ("BIBL") | The file is a module, not some other database |
| `user_version`   | `1`                   | The format version                            |

A reader refuses a file with a different `application_id`, and refuses a `user_version` it does
not know. The `kind` in `meta` says what the module holds: `bible`, `commentary`, `guide`,
`cross_references`, `lexicon`, `topics` or `study`. A reader opens a module only as the kind it is, so a
commentary, a guide or a study module in the same folder as the translations is never offered as
one.

## Tables

Every module has `meta` and `books`. A Bible has `verses`; a commentary has
[`entries`](#commentaries) instead, a guide [`guides`](#guides), a cross-reference module
[`cross_references`](#cross-references), a lexicon [`entries`](#lexicons) of its own, and a
topical index [`topics`](#topical-indexes).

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

| Key            | Required | Example                                                                            |
| -------------- | -------- | ---------------------------------------------------------------------------------- |
| `kind`         | yes      | `bible`, `commentary`, `guide`, `cross_references`, `lexicon`, `topics` or `study` |
| `id`           | yes      | `kjv`                                                                              |
| `name`         | yes      | `King James Version`                                                               |
| `abbreviation` | yes      | `KJV`                                                                              |
| `language`     | yes      | `en` (a BCP 47 tag)                                                                |
| `license`      | yes      | `Public Domain`                                                                    |
| `source`       | no       | where the text came from                                                           |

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
| Annotated text | `{"t": "God", "s": ["H430"], "m": ["added"]}` | `s` (Strong's numbers), `m` (marks) and `r` are optional |
| Reference      | `{"t": "Is 34:11", "r": "ISA 34:11"}`         | `r` is the passage the words go to, see below            |
| Break          | `{"b": "paragraph"}`                          | `b` is `paragraph`, `line` or `blank`                    |
| Poetry line    | `{"b": "line", "l": 2}`                       | `l` is the indent level, starting at 1                   |
| Heading        | `{"h": "section", "t": "The Beatitudes"}`     | `h` is `section`, `title` or `summary`, see below        |
| Footnote       | `{"n": "Or, overcame."}`                      |                                                          |

Marks: `added` (words supplied by the translators, printed in italics), `divine_name` (the
LORD), `words_of_jesus`, `foreign`, and for commentaries `italic` and `bold`.

A reference is written as a USFM book code and a place: `ISA 34:11`, `GEN 1:3-5` (a range in one
chapter) or `GEN 1:31-2:3` (a range over two chapters), always in one book. The interface
receives it in the long form as `"reference": {"book": "ISA", "chapter": 34, "verse": 11,
"end_chapter": 34, "end_verse": 11}`, the same shape as a note's passage.

Strong's numbers are written as an upper-case letter and a number with no leading zeros: `G746`,
`H1254`.

A break or heading sits in the verse it comes before. A paragraph that starts between verse 5
and verse 6 is the first node of verse 6.

The kinds of heading:

- `section`: an editorial heading over a stretch of text. Not part of the text.
- `title`: a title that belongs to the text, such as a psalm's ("A Psalm of David.").
- `summary`: what a chapter is about, as some editions print at the head of every chapter
  (Svenska 1917: "Syndafallet."). Not part of the text. There is one for a chapter, whole
  sentences in one heading however many lines it took in print, and it comes before the
  chapter's first words and before a psalm's title. Its first verse is not always verse 1:
  where the translation starts a chapter at another verse than the versification does, the
  summary is in that verse (Svenska 1917's sixth chapter of Leviticus starts at the King James
  Version's 6:8). USFM's `\cd` is imported as a summary.

Like other headings, a summary is left out of a verse's plain text, of search and of reading
aloud. `summary` was added to version 1 before anything was released, so the version stays 1; a
reader that predates it cannot read a verse that has one, as with any heading kind it does not
know.

Example, John 1:6 (wrapped here; stored on one line):

```text
[{"b":"paragraph"},"There ",{"t":"was","s":["G1096"]}," a ",{"t":"man","s":["G444"]}," ",
 {"t":"sent","s":["G649"]}," ",{"t":"from","s":["G3844"]}," ",{"t":"God","s":["G2316"]},
 ", ",{"t":"whose","s":["G846"]}," ",{"t":"name","s":["G3686"]}," ",
 {"t":"was","m":["added"]}," ",{"t":"John","s":["G2491"]},"."]
```

## Commentaries

A commentary (`kind` is `commentary`) has `meta` and `books` like a Bible, and its text in
`entries`: one row for each entry, on one verse or on several.

```sql
CREATE TABLE entries (
    book        TEXT NOT NULL REFERENCES books (code),
    chapter     INTEGER NOT NULL,  -- the first verse's chapter; 0 for the book's introduction
    verse       INTEGER NOT NULL,  -- the first verse; 0 for the chapter's introduction
    end_chapter INTEGER NOT NULL,  -- the last verse's chapter
    end_verse   INTEGER NOT NULL,  -- the last verse; the same as verse for one verse
    content     TEXT NOT NULL,     -- JSON, the same nodes as verse content
    PRIMARY KEY (book, chapter, verse)
);
```

- An entry is stored once, however many verses it covers. Two entries never start at the same
  verse; they do not overlap in the commentaries bundled so far, but nothing forbids it.
- Verse 0 is a chapter's introduction (an outline, a summary), and chapter 0 with verse 0 the
  book's. Both have `end_chapter` and `end_verse` equal to `chapter` and `verse`.
- `content` uses the nodes above. Commentaries use plain and annotated text, paragraph breaks,
  section headings, `italic` and `bold`, and references; never Strong's numbers or poetry lines.
- The entries covering a verse are those with `(chapter, verse) <= (c, v)` and
  `(end_chapter, end_verse) >= (c, v)`. A chapter's entries are those that reach into it, with
  the book's introduction before the first chapter's.
- Verses are numbered as in the commentary's own versification, which the module does not yet
  record: MHCC and JFB use the KJV's.
- A book's name is in English for the commentaries built so far. `meta` has no `source` of
  its own for each entry; the commentary's `source` covers it all.

### A chapter's outline

Most of Matthew Henry's chapter introductions (verse 0) are a short outline: a section heading
"Chapter Outline", then one paragraph a part, each ending in its verses, as
`The demoniac healed. (1-20)`. `Commentary::outline` reads those into parts with their verses,
for the head of a chapter when no guide has been written to it. An introduction headed with
anything else (chapter 1 holds the book's introduction, under the book's name) or long prose
with no verses is not an outline, and gives none.

## Guides

A guide module (`kind` is `guide`) holds a short explanation of each chapter, written for Sinai
in one language: what the chapter is about, what happens in it, why it matters, and words a
reader today may not know. The reader sees it above a chapter's first verse. It has `meta` and
`books` like a Bible, with `language` the guide's own, and its text in `guides`:

```sql
CREATE TABLE guides (
    book    TEXT NOT NULL REFERENCES books (code),
    chapter INTEGER NOT NULL,
    content TEXT NOT NULL,     -- JSON, the same nodes as verse content
    PRIMARY KEY (book, chapter)
) WITHOUT ROWID;
```

- `content` is paragraphs, section headings, `italic` and `bold`, and references. The first
  paragraph, before any heading, is the chapter's point. A paragraph that opens with a
  reference is a step through the chapter: `1–8` and then what happens in those verses.
- A chapter with no guide has no row. Verses are numbered as the KJV numbers them.
- The app takes the guide in the language of the translation being read (its primary subtag:
  `sv-FI` reads `sv`), and the English one when there are no guides in that language.

The guides are written as Markdown in [`data/guides`](../data/guides), one folder a language
and one file a book (`data/guides/en/MRK.md`), in the strict form `crates/import/src/guide.rs`
documents: `# Book`, `## 1` for a chapter, `### Heading`, `- ` for a step, `[1–8]` for verses
of the chapter and `[2:1–5]` or `[words](JHN 3:16)` for others. `pnpm module:guides` builds
`guide-en.sqlite` and `guide-sv.sqlite` from them with `bible build-guide`, and `--check`
refuses a guide whose references are not in the Bible named (the KJV for English, Svenska 1917
for Swedish).

## Cross-references

A cross-reference module (`kind` is `cross_references`) links verses to other passages on the
same thing. It has `meta` and `books` like a Bible; `books` holds the books the links are from,
and `language` is `zxx` (no language), as a link has no words.

```sql
CREATE TABLE cross_references (
    book    TEXT NOT NULL REFERENCES books (code),
    chapter INTEGER NOT NULL,
    verse   INTEGER NOT NULL,
    target  TEXT NOT NULL,     -- the passage it leads to, as a reference: JER 51:15, PRO 8:22-30
    votes   INTEGER NOT NULL,  -- how many readers found it useful, less those who did not
    PRIMARY KEY (book, chapter, verse, target)
) WITHOUT ROWID;
```

- `target` is written as a reference in verse content is (`ISA 34:11`, `GEN 1:3-5`,
  `GEN 1:31-2:3`), always in one book; the interface receives it in the long form.
- `votes` is above 0: a link no reader found useful is left out. A chapter's links are read
  verse by verse, the most votes first.
- Verses are numbered as the KJV numbers them, on both sides of a link.

The bundled one, `cross-references.sqlite`, is built by `pnpm module:cross-references` (`bible
build-cross-references`) from OpenBible.info's file in
[`data/sources/openbible-cross-references`](../data/sources/openbible-cross-references); what
was changed is in `crates/import/src/cross_references.rs`.

## Lexicons

A lexicon (`kind` is `lexicon`) explains the Hebrew and Greek words behind the Strong's numbers
in a Bible's verse content (`{"t": "called", "s": ["H7121"]}`). It has `meta` and an empty
`books`; `language` is the language it explains the words in.

```sql
CREATE TABLE entries (
    strong          TEXT PRIMARY KEY,  -- H7121, G25: H or G, then the number without zeros
    lemma           TEXT NOT NULL,     -- the word, pointed Hebrew or accented Greek
    transliteration TEXT NOT NULL,     -- qârâʼ, agapáō
    pronunciation   TEXT NOT NULL,     -- kaw-raw', ag-ap-ah'-o; may be empty
    derivation      TEXT NOT NULL,     -- where the word comes from; may be empty
    definition      TEXT NOT NULL,     -- what it means
    renderings      TEXT NOT NULL      -- how the KJV renders it; may be empty
) WITHOUT ROWID;
```

- The text is plain. A number named inside it is written with its transliteration, `H7121
  qârâʼ`; Strong's marks in the renderings are spelled out (`[idiom]` for his ×, `[phrase]` for
  his +).
- The lemmas are as the sources give them, not normalized: Unicode normalization would reorder
  the points of the Hebrew.
- The verses that use a word are not in the lexicon: `Module::uses_of` finds them in the
  Bible, with the words that put it into English there.

The bundled one, `strongs.sqlite`, is built by `pnpm module:lexicon` (`bible build-lexicon`) from
the Open Scriptures XML of Strong's dictionaries in
[`data/sources/strongs`](../data/sources/strongs); what was changed is in
`crates/import/src/strongs.rs`.

## Topical indexes

A topical index (`kind` is `topics`) says what the Bible says on each of many things
(forgiveness, prayer, Aaron), as Nave's Topical Bible does, and leads from each to its passages
and from each verse back to the topics. It has `meta` and an empty `books`.

```sql
CREATE TABLE topics (
    id    INTEGER PRIMARY KEY,   -- the topic's place in the index, from 0
    name  TEXT NOT NULL UNIQUE,  -- as it is shown: "Forgiveness", "Jesus, the Christ"
    lines TEXT NOT NULL,         -- JSON, below
    best  TEXT NOT NULL          -- JSON: the passages to show first, the best first
);
CREATE TABLE picked_topics (     -- the topics to show before the others, in order
    place   INTEGER PRIMARY KEY, -- from 0
    heading TEXT NOT NULL,       -- what it stands under: "Hard times"
    name    TEXT NOT NULL,       -- what it is called there: "Greed"
    topic   INTEGER NOT NULL REFERENCES topics (id)  -- the topic it opens: Covetousness
);
CREATE TABLE topic_lines (       -- what each line that has passages is about
    topic INTEGER NOT NULL REFERENCES topics (id),
    line  INTEGER NOT NULL,      -- its place in the topic's lines, from 0
    about TEXT NOT NULL,         -- the line's words as plain text; may be empty
    PRIMARY KEY (topic, line)
) WITHOUT ROWID;
CREATE TABLE topic_passages (    -- each passage, once for every chapter it covers
    book      TEXT NOT NULL,
    chapter   INTEGER NOT NULL,
    verse     INTEGER NOT NULL,  -- the first verse it covers in the chapter
    end_verse INTEGER NOT NULL,  -- the last, or 65535 when it runs on into the next chapter
    topic     INTEGER NOT NULL,
    line      INTEGER NOT NULL,
    PRIMARY KEY (book, chapter, verse, end_verse, topic, line),
    FOREIGN KEY (topic, line) REFERENCES topic_lines (topic, line)
) WITHOUT ROWID;
```

A topic's `lines` is a JSON array of lines in the index's order:
`{"h": true, "w": [{"text": "Of enemies"}], "p": ["EXO 23:4-5", "MAT 6:12"]}`. `h` is there when
the line heads the lines under it; `w` is its words, in runs, a run with a `topic` leading to the
topic of that name (`{"text": "Sin", "topic": "Sin"}`); `p` is its passages in the short form a
cross-reference uses. A line has words, passages or both. Verses are numbered as the KJV numbers
them. The interface receives a topic in the long form (`bible_core::module::Topic`). `best` is an
array of passages in the same short form, at most 60, taken from all its lines.

The bundled one, `nave.sqlite`, is built by `pnpm module:topics` (`bible build-topics`) from
CrossWire's Nave module in
[`data/sources/sword-dictionaries/Nave`](../data/sources/sword-dictionaries/Nave), checked against
the KJV; what was changed is in `crates/import/src/nave.rs`. The topics put first, with the verses
to show first for each, are [`data/themes/en.tsv`](../data/themes/en.tsv), written for Sinai; the
rest of `best` is ranked by `crates/import/src/themes.rs`, from the votes for the cross-references.

## Study modules: people and places

A module of kind `study` holds the people and places the Bible names, and the verses that name
each, by the Strong's number of the word that names them and, from the King James Version, the
word itself. The code is in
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
    word    TEXT,                      -- the word the KJV names them by there: Joseph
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

`word` is the first capitalised word of the KJV's verse that carries the number, cut at an
apostrophe (`Joseph’s` is `Joseph`); none where the KJV prints no such word (a psalm's title,
which it gives as a heading without numbers, or "house" in "the house of Millo"). It is how the
names are found in a translation without Strong's numbers
([`study/names.rs`](../crates/core/src/study/names.rs)): the reader learns, from the whole
translation, which of its words is a form of each KJV word, and needs no other file. It is
filled in when the module is built (`bible build-study --spelling kjv.sqlite`); without it the
names can only be found by their numbers.

## Not in version 1 yet

Full-text search index, a versification mapping between translations (and
a `versification` setting to go with it), and lexicons. Until a module can say how it numbers its
verses, the core knows it for Svenska 1917 and works out psalms whose title is counted
([`numbering.rs`](../crates/core/src/numbering.rs)). The study modules are in the King James
Version's numbers, and the service hands what they say to the app in those of the translation
being read (`Counting`).

// Who says every line of the Bible, for reading aloud with a voice for each speaker
// (src/lines.ts). Run by `pnpm prepare:lines`; its output, src/data/lines, is committed.
//
// Glyssen's list (data/sources/glyssen, MIT, SIL and Faith Comes By Hearing) says who speaks in a
// verse, but not from which word. The Berean Standard Bible has quotation marks, which do. The
// King James Version has none: there each word is given to the narrator or a speaker by which of
// them has the like word in the Berean, turning only where the King James turns (at a stop, as a
// rule before a capital). Where it prints the words of Jesus in red, those are taken as they are;
// the others are checked against them (see the end).
//
// Writes cast.json, [name, voice] for each speaker (casting.mjs), and <translation>.json,
// { <book>: { <chapter>: [verse, at, who, verse, at, who, …] } }: from character `at` of a verse's
// words, as `spokenText` in src/speech.ts makes them, `who` speaks, until the next. 0 is the
// narrator, as every chapter starts; the others count from 1 in the cast.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { casting, WOMAN } from "./casting.mjs";

const [from, modules, to] = process.argv.slice(2);
if (to === undefined) {
  console.error("usage: node lines.mjs CharacterVerse.txt <modules folder> <output folder>");
  process.exit(1);
}

// ---------- The texts ----------

/** A Bible's verses by book, chapter and verse: the words as spoken, and which are in red. */
function read(id) {
  const db = new DatabaseSync(join(modules, `${id}.sqlite`), { readOnly: true });
  const books = new Map();
  const rows = db.prepare(
    "SELECT v.book, v.chapter, v.verse, v.content FROM verses v JOIN books b ON b.code = v.book ORDER BY b.position, v.chapter, v.verse",
  );
  for (const { book, chapter, verse, content } of rows.iterate()) {
    let text = "";
    const red = [];
    const starts = new Set();
    const paragraphs = new Set();
    const add = (piece, isRed) => {
      for (const letter of piece.replace(/¶/g, "")) {
        const space = /\s/.test(letter);
        if (space && (text === "" || text.endsWith(" "))) continue;
        text += space ? " " : letter;
        red.push(isRed);
      }
    };
    for (const node of JSON.parse(content)) {
      if (typeof node === "string") add(node, false);
      else if ("n" in node) continue;
      else if ("h" in node || "b" in node) {
        add(" ", false);
        starts.add(text.length);
        if (node.b === "paragraph") paragraphs.add(text.length);
      } else add(node.t, node.m?.includes("words_of_jesus") ?? false);
    }
    text = text.trimEnd();
    if (text === "") continue;
    if (!books.has(book)) books.set(book, new Map());
    const chapters = books.get(book);
    if (!chapters.has(chapter)) chapters.set(chapter, new Map());
    chapters.get(chapter).set(verse, { text, red, starts, paragraphs });
  }
  return books;
}

// ---------- Who speaks ----------

const SPOKEN = new Set(["Normal", "Dialogue", "Implicit", "ImplicitWithPotentialSelfQuote"]);
const said = new Map();
for (const line of readFileSync(from, "utf8").split(/\r?\n/)) {
  const [book, chapter, verse, id, , , kind, , , position] = line.split("\t");
  if (book === undefined || book.startsWith("#") || id === undefined) continue;
  const key = `${book} ${chapter} ${verse}`;
  if (!said.has(key)) said.set(key, []);
  said.get(key).push({ id, kind, position });
}

/** The speakers of a verse, likeliest list first tried, and whether one has all of it. */
function speakers(book, chapter, verse) {
  const lines = (said.get(`${book} ${chapter} ${verse}`) ?? []).filter(
    ({ id }) => !id.startsWith("narrator") && id !== "Needs Review" && id !== "scripture",
  );
  const spoken = lines.filter(({ kind }) => SPOKEN.has(kind));
  // In the Song of Solomon every line is only a likely one.
  const chosen = spoken.length === 0 && book === "SNG" ? lines.slice(0, 1) : spoken;
  const whole =
    chosen.length === 1 && (chosen[0].position === "EntireVerse" || book === "SNG")
      ? chosen[0].id
      : null;
  return { ids: [...new Set(chosen.map(({ id }) => id))], whole, at: chosen[0]?.position ?? "" };
}

// ---------- The marks of the Berean ----------

/**
 * The stretches of `verse` inside quotation marks. `open` holds the marks still open from the
 * verses before, outermost first, and is left with those open after it.
 */
function quoted({ text, starts }, open) {
  const spans = [];
  let from = open.length > 0 ? 0 : -1;
  for (let i = 0; i < text.length; i++) {
    const letter = text[i];
    const top = open.at(-1);
    if (letter === "“") {
      // Inside a speech, a mark at the start of a paragraph says only that it goes on.
      if (top === undefined) {
        open.push(letter);
        from = i;
      } else if (top === "‘" && !starts.has(i) && i > 0) open.push(letter);
    } else if (letter === "‘" && top === "“" && (i === 0 || /[\s“(—]/.test(text[i - 1])))
      open.push(letter);
    else if (letter === "’" && top === "‘" && !/\p{L}/u.test(text[i + 1] ?? " ")) open.pop();
    else if (letter === "”" && top !== undefined) {
      if (top === "‘") open.pop();
      open.pop();
      if (open.length === 0) {
        spans.push([from, i + 1]);
        from = -1;
      }
    }
  }
  if (open.length > 0) spans.push([from, text.length]);
  return spans;
}

/** The words that name a speaker in the telling: of "officer of King Jehoshaphat", the officer. */
function callsOf(id) {
  if (id === "God") return ["God", "LORD", "Lord"];
  const head = /^\p{Ll}/u.test(id) ? id.split(/ (?:of|to|from|in|on|at|who|attending) /)[0] : id;
  return head
    .replace(/\p{Lu}\p{L}+['’]s? (?=\p{L})/gu, "")
    .replace(/[()']/g, " ")
    .split(/[^\p{L}]+/u)
    .filter(
      (word) => word.length > 2 && !/^(the|son|and|who|from|with|some|one|men|king)$/i.test(word),
    );
}
const isKing = (id) => /king\b|^(David|Saul)/.test(id);

const SAY =
  /\b(said|says|say|saying|saith|asked|answered|answering|replied|told|called|cried|declared|spoke|shouted|commanded|exclaimed|responded|inquired|thought)\b/i;

const PLURAL =
  /\/|\b(men|people|crowd|all|company|assembly)\b|\b\p{Ll}+s\b(?!['’])|^\p{Lu}\p{Ll}+(ites|ees|ans|ines|ews)\b/u;
const isDivine = (id) => /^(God|Jesus|Holy Spirit|Yahweh)/.test(id);

const HEARS =
  /\b(to|unto|for|with|before|of|by|asked|told|answered|commanded|called)\s+(\p{Ll}+\s+)?$/iu;

/**
 * How well words that tell of a speaker ("Jesus said to her") suit one of `ids`: less than 0, not
 * at all. `capitals`: the text writes He for God and Jesus. `tail`: the words come after the speech.
 */
function named(words, id, ids, capitals, tail = false) {
  const verb = words.search(SAY);
  if (verb === -1) return 0;
  // Of those named, the nearest to the verb speaks; the one told, asked or sent for does not.
  const hears = (at) => {
    const before = words.slice(0, at);
    if (/\b(men|people|children|elders|voice|princes|leaders|inhabitants) of (the )?$/.test(before))
      return false;
    return (tail ? /\b(to|unto|for|with|of)\s+(\p{Ll}+\s+)?$/iu : HEARS).test(before);
  };
  const near = (one) => {
    const at = callsOf(one).flatMap((name) =>
      [...words.matchAll(new RegExp(`\\b${name}${name.length > 4 ? "" : "\\b"}`, "gu"))].map(
        ({ index }) => index,
      ),
    );
    // "The king said", but not "Ahab king of Israel said" for another king.
    if (isKing(one))
      for (const { index } of words.matchAll(/\bking\b(?!['’])/gi))
        if (!/\p{Lu}\p{L}+,? (the )?$/u.test(words.slice(0, index))) at.push(index);
    const speaks = at.filter((place) => !hears(place) && place < verb + 24);
    if (at.length === 0) return null;
    return speaks.length === 0
      ? Number.POSITIVE_INFINITY
      : Math.min(...speaks.map((place) => Math.abs(verb - place)));
  };
  const mine = near(id);
  let points = 0;
  if (mine === Number.POSITIVE_INFINITY) points = -3;
  else if (mine !== null)
    points = ids.some((one) => one !== id && (near(one) ?? Number.POSITIVE_INFINITY) < mine)
      ? 1
      : 4;
  // The prophets tell in their own words: "Then said I".
  if (/\bI (said|answered|asked|replied)\b|\b(said|answered) I\b/.test(words))
    points += isDivine(id) ? -4 : 1;
  const [, pronoun] =
    words.match(
      /\b(he|she|they)\b(?=[^,.]{0,60}?\b(?:said|saith|asked|replied|answered|told|cried|called|declared))/i,
    ) ?? [];
  if (pronoun === undefined) return points;
  if (/^he$/i.test(pronoun)) {
    if (WOMAN.test(id) || PLURAL.test(id)) points -= 3;
    if (!capitals) return points;
    // Sure inside a sentence, likely at the start of one.
    if (pronoun === "he") points += isDivine(id) ? -3 : 1;
    else points += isDivine(id) ? 3 : -2;
  } else if (/^she$/i.test(pronoun)) points += WOMAN.test(id) ? 3 : -3;
  else points += PLURAL.test(id) ? 3 : -3;
  return points;
}

/** How well a speech suits a speaker, by whom it speaks to: You and Me are God or Jesus. */
function suits(speech, id) {
  const inside = speech.replace(/‘[^’]*’/g, "").replace(/(^|[.?!—:] ?|“)\p{L}+/gu, "$1");
  let points = 0;
  if (/\b(You|Your|Yours)\b/.test(inside)) points += isDivine(id) ? -3 : 1;
  if (/\b(Me|My|Mine|Myself)\b/.test(inside)) points += isDivine(id) ? 3 : -2;
  // Few say their own name, but to say who they are.
  if (
    !/\bI am\b|\bservant\b/.test(speech) &&
    callsOf(id).some((name) => /^\p{Lu}/u.test(name) && inside.includes(name))
  )
    points -= isDivine(id) ? 0 : 2;
  if (callsOf(id).some((name) => new RegExp(`^“(O )?${name}[,!.]`, "u").test(speech))) points -= 4;
  if (/^“(\p{L}+, )?(Lord|Rabbi|Teacher|Master|Rabboni)\b|\b(my lord|O king)\b/u.test(speech))
    points += isDivine(id) ? -3 : 1;
  return points;
}

/** What the King James tells before each of the Berean's speeches in a verse, and if it is in red. */
function inJames({ text, red }, like, spans) {
  const marks = [];
  let done = 0;
  spans.forEach(([start, end], n) => {
    if (start > done) marks.push(["", like.slice(done, start)]);
    marks.push([String(n), like.slice(start, end)]);
    done = end;
  });
  if (done < like.length) marks.push(["", like.slice(done)]);
  const turns = carry(text, marks);
  return spans.map((_, n) => {
    const at = turns.findIndex(([, id]) => id === String(n));
    if (at === -1) return {};
    const told =
      at > 0 && turns[at - 1][1] === "" ? text.slice(turns[at - 1][0], turns[at][0]) : "";
    return {
      told: told.match(/[^.?!]*[.?!]?\s*$/)?.[0] ?? "",
      red: red.includes(true) ? red[turns[at][0]] : undefined,
    };
  });
}

// Every verse where several speak was read through (December 2026). Where only the sense tells ("And
// he said … And he said"), the two found were the other way round in these:
const TURNED = new Set(
  `GEN 24:33 GEN 27:24 GEN 32:26 GEN 32:27 JDG 6:29 JDG 15:6 RUT 2:19 1SA 4:16 1KI 13:14 2KI 6:13
  2KI 8:14 2KI 9:5 2KI 9:11 2KI 9:22 DAN 4:19`.match(/\w+ \d+:\d+/g),
);
// and these are said by others altogether.
const SAID = {
  "JDG 12:5": ["Ephraimites", "Gilead, men of", "Ephraimites"],
  "ZEC 1:21": ["Zechariah the prophet, son of Berechiah", "God"],
  "ZEC 3:4": ["Yahweh's angel", "Yahweh's angel"],
};
// What the King James tells in the middle of a speech where the Berean tells nothing, or tells it
// so unlike that it is not found ("And they did so").
const TOLD = {
  "GEN 45:4": "And they came near. And he said, ",
  "EXO 3:14": "and he said, ",
  "JDG 9:29": "And he said to Abimelech, ",
  "1KI 19:11": "And, behold, the LORD passed by, ",
  // The Berean has "they replied" after the first word instead.
  "JHN 11:8": "His disciples say unto him, ",
};

// What the Berean has someone say from other old copies, and the King James does not ("Let us go
// out to the field"): there the narrator tells the whole verse. It is taken out as the file is
// written, after the voices are given, so that nobody's voice changes with it.
const UNSAID = new Set(["GEN 4:8"]);

// A speech given to the wrong one of a verse's speakers, and whose it is: [which speech of the
// verse, who]. Set right as the file is written too: through SAID it would give some 130 of the
// lesser speakers another voice, and the films are timed by the voices they have. Several speeches
// are a list (the Berean breaks one answer in two), and "" is the one who tells: in Ezekiel 37:3
// the prophet's answer was God's, and elsewhere in his book what he says is told by himself. Where
// the two Bibles break a verse unlike, each has its own. In place of a speech, the words one begins
// at, up to the end of a verse that is otherwise told, or up to the words named third.
const RATHER = {
  "1KI 19:20": [1, "Elisha"],
  "EZK 37:3": [[2, 3], ""],
  // "And I said, A plumbline": what the prophets and John answer and ask was read by God or the angel.
  "JER 1:11": [2, ""],
  "JER 1:13": [[2, 3], ""],
  "JER 11:5": [2, ""],
  "kjv JER 24:3": [2, ""],
  "bsb JER 24:3": [[3, 4], ""],
  "AMO 7:8": [2, ""],
  "AMO 8:2": [2, ""],
  "ZEC 1:9": [1, ""],
  "ZEC 1:19": [1, ""],
  "ZEC 2:2": [1, ""],
  "ZEC 4:2": [[2, 3], ""],
  "ZEC 4:5": [2, ""],
  "ZEC 4:13": [2, ""],
  "ZEC 5:2": [[2, 3], ""],
  "ZEC 5:6": [1, ""],
  "kjv REV 7:14": [1, ""],
  "bsb REV 7:14": [[1, 2], ""],
  "REV 10:9": [1, ""],
  // The Berean has "And I asked" where the King James has "And he said".
  "bsb ISA 40:6": [2, "Isaiah"],
  // "My righteous servant" is God's word, and he goes on in verse 12.
  "ISA 53:11": ["by his knowledge", "God"],
  // "And they say unto him": it is the Gospel of John that names Andrew.
  "MAT 14:17": [1, "disciples"],
  // The Berean tells it without a quotation: "supposing she was going to the tomb".
  "kjv JHN 11:31": ["she goeth", "Jews who had been with Mary and Martha"],
  // The Berean leaves out what Saul asks here.
  "kjv ACT 9:6": ["lord, what wilt thou", "Paul", "and the lord said"],
  "bsb ACT 9:20": ["“he is the son of god", "Paul"],
  // "Desiring him that he would not delay": told, where the Berean has the two men say it.
  "kjv ACT 9:38": [1, ""],
};

/** Gives each quoted stretch of a verse one of its speakers. */
function assign(place, here, spans, ids, before, last, like) {
  const said = SAID[place];
  if (said !== undefined) return spans.map((_, at) => said[Math.min(at, said.length - 1)]);
  const who = guess(here, spans, ids, before, last, like);
  if (!TURNED.has(place)) return who;
  const [one, other] = new Set(who);
  return who.map((id) => (id === one ? other : one));
}

function guess({ text, paragraphs }, spans, ids, before, last, like) {
  if (ids.length === 1) return spans.map(() => ids[0]);
  const other = like === undefined ? [] : inJames(like, text, spans);
  const between = spans.map(([start], at) => text.slice(at === 0 ? 0 : spans[at - 1][1], start));
  between.push(text.slice(spans.at(-1)[1]));
  const score = (at, id) => {
    // Before a speech, the last sentence tells of it; after it, words that go on in its sentence.
    const lead = between[at].match(/[^.?!]*$/)?.[0] ?? "";
    const after = between[at + 1];
    const goesOn =
      /^\s*\p{Ll}|^\s*(He|She|They|\p{Lu}\p{L}+( \p{Lu}\p{L}+)?) (said|asked|replied|answered|told|declared|inquired)/u;
    const tail = goesOn.test(after) ? ` ${after.match(/^[^.?!]*/)?.[0].trimStart()}` : "";
    const { told = "", red } = other[at] ?? {};
    const print = red === undefined ? 0 : (id === "Jesus") === red ? 5 : -5;
    return (
      named(lead, id, ids, true) +
      named(tail, id, ids, true, true) +
      named(told, id, ids, false) +
      print +
      suits(text.slice(...spans[at]), id)
    );
  };
  let best = { points: Number.NEGATIVE_INFINITY, who: [] };
  for (let n = 0; n < Math.min(ids.length ** spans.length, 20_000); n++) {
    const who = spans.map((_, at) => ids[Math.floor(n / ids.length ** at) % ids.length]);
    // Everyone the list names should have something to say.
    let points = 3 * new Set(who).size;
    who.forEach((id, at) => {
      points += score(at, id);
      if (at === 0) points += before !== null ? (id === before ? 8 : 0) : id === last ? 0 : 1.5;
      else {
        // The Berean starts a paragraph where the speaker turns. In one, `“Lord,” said Thomas,
        // “we do not know”` and `“Woman?” He asked. “Whom do you seek?”` are one speaker's.
        const one = id === who[at - 1];
        const [before, start] = [spans[at - 1][1], spans[at][0]];
        const turns = [...paragraphs].some((place) => place > before && place <= start);
        const goesOn = !turns && !/[.?!:].*[,:]\s*$/.test(between[at]);
        points += turns ? (one ? 0 : 4) : goesOn ? (one ? 4 : 0) : one ? 0 : 1;
      }
    });
    if (points > best.points) best = { points, who };
  }
  return best.who;
}

// ---------- Two texts, word by word ----------

const ALIKE = new Map(
  Object.entries({
    thou: "you",
    thee: "you",
    ye: "you",
    thy: "your",
    thine: "your",
    yours: "your",
    hath: "have",
    has: "have",
    hast: "have",
    had: "have",
    doth: "do",
    dost: "do",
    does: "do",
    did: "do",
    art: "are",
    is: "are",
    was: "are",
    were: "are",
    be: "are",
    shalt: "will",
    shall: "will",
    wilt: "will",
    behold: "look",
    lo: "look",
    spake: "say",
    spoke: "say",
    unto: "to",
    truly: "verily",
    son: "child",
    sons: "child",
    children: "child",
    came: "come",
    went: "go",
    gone: "go",
    brought: "bring",
    took: "take",
    taken: "take",
    gave: "give",
    given: "give",
    me: "i",
    my: "i",
    mine: "i",
    us: "we",
    our: "we",
    him: "he",
    his: "he",
    her: "she",
    them: "they",
    their: "they",
  }),
);
const stem = (word) => {
  const low = word.toLowerCase().replace(/[’']s$/, "");
  if (SAY.test(low)) return "say";
  const same = ALIKE.get(low);
  if (same !== undefined) return same;
  return low.length < 5 ? low : low.replace(/(ings?|eth|est|edst|ed|es|s|e)$/, "");
};
const wordsOf = (text) =>
  [...text.matchAll(/[\p{L}\d]+(?:[’'-]\p{L}+)*/gu)].map((found) => ({
    at: found.index,
    end: found.index + found[0].length,
    word: found[0],
    stem: stem(found[0]),
  }));

const heard = new Map();
const weigh = (word) => Math.min(3, Math.log(1 + 31_000 / (heard.get(word) ?? 1)) / 3);

/** Where words tell who speaks, "And Jesus answered and said unto them, ", up to the speech. */
function tellings(text) {
  const all = text.matchAll(
    /(?<=^|[.?!:;,)] |\()(?:(?<=^|[.?!:;)] |\()[^.?!:;]{0,120}?\b|(?!Thus|It|He|As)\p{Lu}\p{L}+ )?(?:said|saith|answered|asked|cried|saying|Saying|spake|commanded|(?:they|They)(?: all)? say)\b[^.?!:;]{0,70}?[,:.)]+ (?=\p{Lu})/gu,
  );
  return [...all]
    .filter(([words]) => !/\b(ye|you|your|thou|thee|thy|thine|my name|it is said)\b/i.test(words))
    .map((found) => [found.index, found.index + found[0].length]);
}

/**
 * The King James's turns in a verse, given the Berean's: `marks` is [who, text] in order. Speeches
 * come in the same order in both, whatever is told between them, so the words are walked through
 * speech by speech, with the telling before, between and after them. Each word is worth most where
 * the Berean has the like, and a turn costs least where this text could turn: the best way wins.
 */
function carry(text, marks) {
  const words = wordsOf(text);
  if (words.length === 0) return [];
  const told = tellings(text);
  const speeches = [];
  const telling = new Set();
  const place = [];
  const length = marks.reduce((sum, [, part]) => sum + part.length, 0);
  let far = 0;
  for (const [id, part] of marks) {
    const own = wordsOf(part).map(({ stem: word }) => word);
    if (id === "") for (const word of own) telling.add(word);
    else if (speeches.at(-1)?.id === id) for (const word of own) speeches.at(-1).bag.add(word);
    else speeches.push({ id, bag: new Set(own) });
    far += part.length / length;
    place.push([id === "" ? speeches.length * 2 : speeches.length * 2 - 1, far]);
  }
  // State 0 is the telling before the first speech, 1 the first speech, 2 the telling after it, …
  const states = Array.from({ length: speeches.length * 2 + 1 }, (_, n) =>
    n % 2 === 0 ? { id: "", bag: telling } : speeches[(n - 1) / 2],
  );
  const worth = (state, at) => {
    const { stem: word, at: here } = words[at];
    const holders = [{ bag: telling }, ...speeches].filter(({ bag }) => bag.has(word)).length;
    const shared =
      states[state].bag.has(word) && holders <= speeches.length ? weigh(word) / holders : 0;
    const there = place.find(([, end]) => (at + 0.5) / words.length <= end)?.[0] === state;
    const tells = state % 2 === 0 && told.some(([from, to]) => from <= here && here < to);
    return shared + (there ? 0.3 : 0) + (tells ? 1.2 : 0);
  };
  const turn = (one, other, at) => {
    const spoken = told.some(([, to]) => to === words[at].at);
    if (one === other) return one % 2 === 0 && spoken ? -3 : 0;
    const gap = text.slice(words[at - 1].end, words[at].at);
    const next = words[at].word;
    if (!/[,.;:?!)(—]/.test(gap)) return -9;
    if (other % 2 === 0) {
      if (/[.?!:;(]/.test(gap))
        return /^(And|Then|But|So|Now|For|he|she|they|said|saith)$/.test(next) ? -1 : -2;
      return /^(he|she|they|said|saith|quoth)$/.test(next) ? -2 : -5;
    }
    // On to the next speech; or back into one that a "said he" broke off.
    const back = other < one ? -1 : 0;
    if (!/^\p{Lu}/u.test(next)) return -5 + back;
    return back + (spoken ? -0.3 : /[:.?!]/.test(gap) ? -2 : -3);
  };
  const NEVER = Number.NEGATIVE_INFINITY;
  const first = marks[0][0] === "" || told[0]?.[0] === 0 ? 0 : 1;
  let row = states.map((_, state) => ({
    points: state > 1 ? NEVER : worth(state, 0) + (state === first ? 2 : 0),
    path: [state],
  }));
  for (let at = 1; at < words.length; at++) {
    row = states.map((_, state) => {
      const near = state % 2 === 0 ? [state, state - 1] : [state, state - 1, state - 2, state + 1];
      let best = null;
      for (const from of near) {
        if (row[from] === undefined) continue;
        const points = row[from].points + turn(from, state, at);
        if (best === null || points > best.points) best = { points, path: row[from].path };
      }
      return { points: best.points + worth(state, at), path: [...best.path, state] };
    });
  }
  const last = states.length - 1;
  const ends = marks.at(-1)[0] === "" ? [2, 0] : [0, 2];
  const { path } =
    row[last].points + ends[0] > row[last - 1].points + ends[1] ? row[last] : row[last - 1];
  const turns = [];
  path.forEach((state, at) => {
    const { id } = states[state];
    if (at === 0 || id !== turns.at(-1)[1]) turns.push([at === 0 ? 0 : words[at].at, id]);
  });
  return turns;
}

/** Turns as the marks of the stretches between them. */
const stretches = (text, turns) =>
  turns.map(([at, id], n) => [id, text.slice(at, turns[n + 1]?.[0] ?? text.length)]);

/** Where a speech starts in a verse without marks, that ends with it: after the telling's "said". */
function opening(text) {
  const found = [...text.matchAll(/[,:.]\s+(?=[“‘(]?\p{Lu})/gu)];
  const after = found.find((stop) => SAY.test(text.slice(0, stop.index)));
  return after === undefined ? null : after.index + after[0].length;
}

// ---------- Every verse ----------

const berean = read("bsb");
const james = read("kjv");
for (const books of [berean, james]) {
  for (const chapters of books.values())
    for (const verses of chapters.values())
      for (const { text } of verses.values())
        for (const word of new Set(wordsOf(text).map((found) => found.stem)))
          heard.set(word, (heard.get(word) ?? 0) + 0.5);
}

/** The Berean's turns, verse by verse. */
function bereanTurns() {
  const all = new Map();
  for (const [book, chapters] of berean) {
    const open = [];
    let last = null;
    for (const [chapter, verses] of chapters) {
      for (const [verse, here] of verses) {
        const { ids, whole, at } = speakers(book, chapter, verse);
        const { text } = here;
        // A speech that goes on where the list names no one is still its speaker's.
        const goesOn = open.length > 0 ? last : null;
        const spoke = last;
        const spans = quoted(here, open);
        let turns = [[0, ""]];
        if (spans.length > 0 && (ids.length > 0 || goesOn !== null)) {
          const like = james.get(book)?.get(chapter)?.get(verse);
          const who = assign(
            `${book} ${chapter}:${verse}`,
            here,
            spans,
            ids.length > 0 ? ids : [goesOn],
            goesOn,
            spoke,
            like,
          );
          turns = [];
          let done = 0;
          spans.forEach(([start, end], n) => {
            if (start > done || (n === 0 && start > 0)) turns.push([done, ""]);
            turns.push([start, who[n]]);
            done = end;
          });
          if (done < text.length && /\p{L}/u.test(text.slice(done))) turns.push([done, ""]);
          last = who.at(-1);
        } else if (whole !== null) {
          turns = [[0, whole]];
          last = whole;
        } else if (ids.length === 1 && spans.length === 0) {
          const start = opening(text);
          if (start !== null && at !== "StartOfVerse")
            turns = [
              [0, ""],
              [start, ids[0]],
            ];
          last = ids[0];
        } else last = null;
        // The space between two stretches goes with the one before it.
        turns = turns.map(([start, id]) => [
          start + (text.slice(start).match(/^\s*/)?.[0].length ?? 0),
          id,
        ]);
        all.set(
          `${book} ${chapter} ${verse}`,
          turns.filter(([, id], n) => n === 0 || id !== turns[n - 1][1]),
        );
      }
    }
  }
  return all;
}

const marked = bereanTurns();
const tried = { verses: 0, same: 0, near: 0 };

/** Whether a verse ends by giving someone the word: "And the LORD spake unto Moses, saying,". */
const handsOver = (text) =>
  /\b(?:said|saith|saying|answered|spake|commanded|cried|asked)\b[^.?!;:]*[,:]$/.test(text.trim());

/**
 * One speaker's verse, less what the King James tells first where the Berean tells nothing. After a
 * verse that gave them the word, that is theirs too: "Speak unto the children of Israel, saying,".
 */
function begun(text, id, like, given) {
  const theirs = given && !/^(And|Then|Saying)\b/.test(text);
  const start =
    id === "" || theirs || SAY.test(like) || like.includes("‘") ? undefined : tellings(text)[0];
  return start?.[0] === 0 && !/\b(I|me|my)\b/.test(text.slice(...start))
    ? [
        [0, ""],
        [start[1], id],
      ]
    : [[0, id]];
}

/** The King James's turns in a verse. */
function jamesTurns(book, chapter, verse, { text, red }) {
  const like = berean.get(book)?.get(chapter)?.get(verse);
  const turns = marked.get(`${book} ${chapter} ${verse}`);
  const { ids, whole } = speakers(book, chapter, verse);
  if (like === undefined || turns === undefined) return whole === null ? [[0, ""]] : [[0, whole]];
  const marks = stretches(like.text, turns);
  const before =
    james
      .get(book)
      ?.get(chapter)
      ?.get(verse - 1)?.text ?? "";
  const guess =
    marks.length > 1 ? carry(text, marks) : begun(text, marks[0][0], like.text, handsOver(before));
  if (!ids.includes("Jesus") || !red.includes(true)) return guess;
  const print = [];
  for (const { at } of wordsOf(text)) {
    const id = red[at] ? "Jesus" : (guess.findLast(([start]) => start <= at)?.[1] ?? "");
    const kept = id === "Jesus" && !red[at] ? "" : id;
    if (print.length === 0 || print.at(-1)[1] !== kept)
      print.push([print.length === 0 ? 0 : at, kept]);
  }
  // How well the guess does where the print can tell.
  tried.verses++;
  const mine = guess.map(([at, id]) => `${at}${id}`).join();
  if (mine === print.map(([at, id]) => `${at}${id}`).join()) tried.same++;
  else if (process.env.SHOW)
    console.log(
      book,
      chapter,
      verse,
      JSON.stringify(guess),
      JSON.stringify(print),
      text,
      "||",
      JSON.stringify(marks),
    );
  return print;
}

/** A verse's turns, with the words of TOLD given to the narrator. */
function interrupted(told, text, turns) {
  if (told === undefined) return turns;
  const at = text.indexOf(told);
  if (at < 0) throw new Error(`The King James no longer says "${told}" there.`);
  const [, id] = turns.findLast(([start]) => start <= at);
  const end = at + told.length;
  // Told at the end of a speech, another turn begins there already: nobody takes it up again.
  const again = turns.some(([start]) => start === end) ? [] : [[end, id]];
  // Told where a speech was thought to begin, it takes that turn's place.
  const others = turns.filter(([start]) => start !== at);
  return [...others, [at, ""], ...again].sort(([a], [b]) => a - b);
}

const out = { bsb: new Map(), kjv: new Map() };
for (const [book, chapters] of berean)
  for (const [chapter, verses] of chapters)
    for (const verse of verses.keys())
      out.bsb.set([book, chapter, verse], marked.get(`${book} ${chapter} ${verse}`));
for (const [book, chapters] of james)
  for (const [chapter, verses] of chapters)
    for (const [verse, here] of verses)
      out.kjv.set(
        [book, chapter, verse],
        interrupted(
          TOLD[`${book} ${chapter}:${verse}`],
          here.text,
          jamesTurns(book, chapter, verse, here),
        ),
      );

// ---------- The cast, and the files ----------

const { cast, index } = casting([...out.bsb, ...out.kjv]);
mkdirSync(to, { recursive: true });
writeFileSync(join(to, "cast.json"), `${JSON.stringify(cast)}\n`);
for (const [id, verses] of Object.entries(out)) {
  const books = {};
  let who = 0;
  let last = "";
  for (const [[book, chapter, verse], turns] of verses) {
    if (last !== `${book} ${chapter}`) who = 0;
    last = `${book} ${chapter}`;
    const place = `${book} ${chapter}:${verse}`;
    const narrated = id === "kjv" && UNSAID.has(place);
    const [nth, rather, again] = RATHER[`${id} ${place}`] ?? RATHER[place] ?? [];
    const nths = [nth].flat();
    let speech = 0;
    if (typeof nth === "string") {
      const { text } = { bsb: berean, kjv: james }[id].get(book).get(chapter).get(verse);
      const from = text.toLowerCase().indexOf(nth);
      if (from < 0) throw new Error(`${place} no longer says "${nth}".`);
      turns.push([from, rather]);
      if (again !== undefined) {
        const to = text.toLowerCase().indexOf(again, from);
        if (to < 0) throw new Error(`${place} no longer says "${again}".`);
        turns.push([to, ""]);
        turns.sort(([a], [b]) => a - b);
      }
    }
    for (const [at, speaker] of narrated ? [[0, ""]] : turns) {
      const now = index(speaker !== "" && nths.includes(++speech) ? rather : speaker);
      if (now === undefined) throw new Error(`${rather} speaks nowhere else: give ${book} a SAID.`);
      if (now === who) continue;
      who = now;
      books[book] ??= {};
      books[book][chapter] ??= [];
      books[book][chapter].push(verse, at, now);
    }
    if (speech < Math.min(...nths))
      throw new Error(`${book} ${chapter}:${verse} has no speech ${nth}.`);
  }
  writeFileSync(join(to, `${id}.json`), `${JSON.stringify(books)}\n`);
}
console.log(`${cast.length} speakers.`);
console.log(
  `Words of Jesus in the King James: ${tried.same} of ${tried.verses} verses found to the word.`,
);

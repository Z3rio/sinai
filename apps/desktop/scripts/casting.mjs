// The cast for reading aloud (lines.mjs): the name to show for each of Glyssen's speakers, and the
// voice that reads them (src-tauri/src/voices has the voices).

export const WOMAN =
  /\b(woman|women|mother|wife|daughters?|queen|widow|maidens?|girl|prostitute|midwife|sisters?|beloved|Eve|Sarah|Rebekah|Rachel|Leah|Hagar|Miriam|Deborah|Jael|Delilah|Naomi|Ruth|Hannah|Michal|Abigail|Bathsheba|Esther|Jezebel|Huldah|Athaliah|Rahab|Achsah|Zipporah|Tamar|Mary|Martha|Elizabeth|Rhoda|Lydia|Sapphira|Herodias|Zeresh|Orpah|Shiphrah|Wisdom|Folly)\b/;

// ---------- Names ----------

/** Names the rules below would not make, or would make badly. */
const NAMES = {
  "all in Nazareth synagogue": "Everyone",
  "all who heard (in synagogues)": "Everyone",
  "angel or messenger (Greek variant: someone speaking to John)": "The angel",
  "apostles, elders, and whole church at Jerusalem/Peter (Simon)/John": "The church",
  "army officer, one of": "An army officer",
  "disciples of John the Baptist/a Jew": "John’s disciples",
  "Book of the Wars of Yahweh": "The Book of the Wars",
  "Canaanite (Syrophoenician) mother of possessed girl": "The woman of Canaan",
  "company of the prophets, one of (young man)": "The young prophet",
  "army cry": "The army",
  "attendents of Phineas' wife": "The women",
  "Eleven/those with the Eleven": "The Eleven",
  "eagle crying woe": "The eagle",
  "figure like that of a man (in vision)": "The one like a man",
  "Herod Antipas (the tetrarch)": "Herod",
  "Herod the Great": "Herod",
  "him who hears": "He that hears",
  "Holy Spirit, the": "The Holy Spirit",
  "Holy Spirit, the/bride, the (referring to the Church)": "The Spirit and the bride",
  "James, the disciple/John": "James and John",
  "husband of Shunammite": "The husband",
  "Israelite spies Joshua sent to Ai": "The spies",
  "Jews, leaders of the (in Rome)": "The leaders of the Jews",
  "Judas, apostle (not Judas Iscariot)": "Judas, not Iscariot",
  "King Herod Agrippa II": "Agrippa",
  "King Xerxes' personal servants": "The king’s servants",
  "King Xerxes' servants at the gate": "The king’s servants",
  "Needs Review": "Someone",
  "one at table of Pharisee (expert in religious law)": "A guest",
  "one of the others who stood on the river bank": "One by the river",
  "Israelite assembly, elders of": "The elders",
  "Levite husband of concubine": "The Levite",
  "men of David, one": "One of David’s men",
  "message from Tamar, daughter-in-law of Judah": "Tamar",
  "messengers Moses sent to king of Edom": "The messengers",
  "person sacrificing": "The man",
  "Paul's traveling companions, Luke and": "Paul’s companions",
  "Pharisee (Simon)": "Simon the Pharisee",
  "Philip the apostle": "Philip",
  "Philip the evangelist": "Philip",
  "prophet of Yahweh sent to Israel": "The prophet",
  "prostitute, one": "One woman",
  "prostitute, other": "The other woman",
  "Rechabite family, men of": "The Rechabites",
  "seraph, one of the": "One of the seraphim",
  seraphs: "The seraphim",
  "servant girl, another": "Another maid",
  "Solomon, king": "Solomon",
  "voice of one calling (preparing way for Christ)": "A voice calling",
  "woman medium": "The medium",
  "woman, Samaritan": "The woman of Samaria",
  "woman, bleeding for twelve years": "The woman",
  "woman, caught in adultery": "The woman",
  "Xerxes, king of Persia and Media (Ahasuerus)": "The king",
  "Yahweh's angel": "The angel of the Lord",
  beloved: "The bride",
  someone: "Someone",
  scripture: "Scripture",
};

const small = (name) =>
  name.replace(/^(The|A|An|All|Some|Another|One|Two|Other|Many|Those) /, (word) =>
    word.toLowerCase(),
  );
const COUNTS = { two: "Two", three: "Three", four: "Four", five: "Five", ten: "Ten" };

/** The name to show for one of Glyssen's: "angel who talked with Zechariah" is The angel. */
export function nameOf(id) {
  if (NAMES[id] !== undefined) return NAMES[id];
  if (/^living creature, first\/living/.test(id)) return "The living creatures";
  if (/^Epicurean/.test(id)) return "The philosophers";
  const bare = id
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/ \d+\b/, "")
    .replace(/'/g, "’")
    .trim();
  if (bare.includes("/")) {
    const parts = [...new Set(bare.split("/").map(nameOf))];
    if (parts.length > 4 && /Levi/.test(bare) && /Judah/.test(bare)) return "The brothers";
    if (parts.length === 1) return parts[0];
    return parts.length === 2 ? `${parts[0]} and ${small(parts[1])}` : `${parts[0]} and others`;
  }
  // "Judah, men of", "angels at Sodom, two", "Pharisees, some".
  const [head, tail = ""] = bare.split(/, (.*)/s);
  const plain = article(head).replace(/^(The|A) /, "");
  if (/^all\b/.test(tail)) return `All ${small(article(head))}`;
  if (/^one of\b/.test(tail)) return `One of ${small(article(head))}`;
  const about = tail.match(/^(men|people|elders|leaders|family heads|messenger)\b/)?.[1];
  if (about !== undefined) return `The ${about} of ${head}`;
  const which = tail.match(/^(some|others?|many)\b/)?.[1];
  if (plain === "crowd" && which !== undefined)
    return which === "other" || which === "others" ? "Others" : "Some";
  if (which !== undefined)
    return `${which[0].toUpperCase()}${which.slice(1).replace(/s$/, "")} ${plain}`;
  if (COUNTS[tail.split(" ")[0]] !== undefined) return `${COUNTS[tail.split(" ")[0]]} ${plain}`;
  if (/\banother\b/.test(tail)) return `Another ${plain}`;
  if (/^(first|second|third|wise|powerful)$/.test(tail)) return `The ${tail} ${plain}`;
  return article(head);
}

const CUT =
  / (who|that|from|with|in|at|on|for|sent|during|above|near|after|coming|caught|between|standing|flying|to|outside|having|over|like|by|before|under|answered|reporting|crying|appointed|seeing|dressed|delivered|possessed|praying|preparing) .*/;

function article(head) {
  if (/^those standing/.test(head)) return "The bystanders";
  if (/^(all|another|those|someone|everyone|many)\b/.test(head))
    return head
      .replace(CUT, "")
      .replace(/ of .*/, "")
      .replace(/^./, (letter) => letter.toUpperCase());
  if (/^(person who|report|informer)\b/.test(head)) return "A messenger";
  if (/^voice\b/.test(head)) return "A voice";
  // "Israelite soldier in Saul's army" is a kind of person; "Joseph's brothers" and "Hazael of
  // Aram" are named already.
  const kind =
    /^\p{Lu}\p{L}+ (?!of |the |and )\p{Ll}/u.test(head) ||
    /^\p{Lu}\p{L}*(ites?|ines|ees?|ians?|ews|eeks)$/u.test(head);
  if (/^\p{Lu}/u.test(head) && !kind) return head;
  return `The ${head.replace(CUT, "").replace(/ of (?!\p{Lu}[^ ]*$|the \p{Ll}+$|God).*/u, "")}`;
}

// ---------- Voices ----------

/** Read by one voice alone, that no one else has. */
const OWN = {
  Jesus: "hugh",
  God: "vyrmathrax",
  "Holy Spirit, the": "vyrmathrax",
  "Samuel (boy)": "fennick",
};

/** Those who say most, given a voice that suits them; the rest are cast around them. */
const CAST = {
  Moses: "edwin",
  David: "miles",
  "David (old)": "mortlake",
  Job: "mortlake",
  Jeremiah: "teddy",
  Paul: "sterling",
  "Peter (Simon)": "grub",
  "Elihu, son of Barakel": "teddy",
  "Eliphaz the Temanite": "edwin",
  "Bildad the Shuhite": "sterling",
  "Zophar the Naamathite": "grub",
  "Jacob (Israel)": "miles",
  "Solomon, king": "sterling",
  beloved: "morwenna",
  Saul: "sterling",
  Joseph: "teddy",
  Daniel: "teddy",
  Samuel: "edwin",
  "Samuel (dead)": "edwin",
  Joshua: "miles",
  "Joshua (old)": "edwin",
  Elisha: "edwin",
  Elijah: "grub",
  Isaiah: "edwin",
  Ezekiel: "miles",
  Stephen: "alfie",
  Wisdom: "bryony",
  "Hezekiah, king of Judah": "miles",
  "Abraham (Abram)": "mortlake",
  "John the Baptist": "grub",
  "Nebuchadnezzar, king of Babylon": "sterling",
  Pilate: "sterling",
  "Satan (Devil)": "stairs",
  serpent: "stairs",
  Eve: "everly",
  Adam: "miles",
  Eli: "mortlake",
  "Mary, Jesus' mother": "everly",
  Ruth: "everly",
  Naomi: "morwenna",
  Boaz: "sterling",
  "woman, Samaritan": "bryony",
  Noah: "mortlake",
  "Isaac (old)": "mortlake",
  Gabriel: "edwin",
  "Goliath, Philistine champion": "grub",
  "Esther, queen": "bryony",
  "donkey (female)": "morwenna",
  "message from Tamar, daughter-in-law of Judah": "everly",
  Shimei: "grub",
  "Absalom, son of David": "alfie",
};

// Given another voice once everyone has one. In CAST it would change those of some twenty others,
// and the films are timed by the voices they have. John had Peter's, and both speak in Matthew 14;
// of the men's voices this one meets another speaker with it in one of his chapters alone, Luke 7.
const RECAST = { "John the Baptist": "mortlake" };

const MEN = ["edwin", "sterling", "miles", "alfie", "teddy", "grub"];
const WOMEN = ["bryony", "everly", "morwenna"];

/** The voices that would do for a speaker. */
function wouldDo(id) {
  // The one who speaks, not those they are told by: "father of possessed boy" is a father.
  const first = id
    .split("/")[0]
    .replace(/\((?!boy|child|young|old|dead)[^)]*\)/g, "")
    .replace(
      /, (son|father|brother|husband|cousin) .*|\b(of|to|who|at|with|from|in|for|sent)\b.*/,
      "",
    )
    .replace(
      /\p{Lu}\p{L}+'s? (?=men|father|husband|servants?|brothers?|uncle|half|messenger|sons)/u,
      "",
    );
  if (/^demons?\b|evil spirit|^man possessed/.test(first)) return ["azgorath"];
  if (/\((child|boy|young)\)|^boys\b|servant girl|^Rhoda|^son of (widow|Shunammite)/.test(id))
    return ["fennick"];
  if (WOMAN.test(first)) return WOMEN;
  if (/\((old|dead)\)|\belders?\b|^old /.test(first)) return ["mortlake", "edwin", "sterling"];
  return MEN;
}

/** Every speaker's name and voice. `verses` are the turns of every verse, as [place, turns]. */
export function casting(verses) {
  const says = new Map();
  const meets = new Map();
  let chapter = "";
  let there = new Set();
  for (const [[book, number], turns] of verses) {
    if (chapter !== `${book} ${number}`) there = new Set();
    chapter = `${book} ${number}`;
    for (const [, id] of turns) {
      if (id === "") continue;
      says.set(id, (says.get(id) ?? 0) + 1);
      if (!meets.has(id)) meets.set(id, new Map());
      for (const other of there) {
        if (other === id) continue;
        meets.get(id).set(other, (meets.get(id).get(other) ?? 0) + 1);
        meets.get(other).set(id, (meets.get(other).get(id) ?? 0) + 1);
      }
      there.add(id);
    }
  }
  // Those who say most choose first; no two in a chapter share a voice while there is another.
  const ids = [...says.keys()].sort((a, b) => says.get(b) - says.get(a) || (a < b ? -1 : 1));
  const voice = new Map();
  for (const id of ids) if ((OWN[id] ?? CAST[id]) !== undefined) voice.set(id, OWN[id] ?? CAST[id]);
  const used = new Map();
  for (const id of ids) {
    if (voice.has(id)) continue;
    const clash = (one) =>
      [...meets.get(id)].reduce(
        (sum, [other, times]) => sum + (voice.get(other) === one ? times : 0),
        0,
      );
    const best = wouldDo(id)
      .map((one, order) => ({ one, order, cost: clash(one) * 1000 + (used.get(one) ?? 0) }))
      .sort((a, b) => a.cost - b.cost || a.order - b.order)[0].one;
    voice.set(id, best);
    used.set(best, (used.get(best) ?? 0) + 1);
  }
  for (const [id, reads] of Object.entries(RECAST)) voice.set(id, reads);
  // One row for each name and voice: the kings of a name who sound alike are told apart by no one.
  const cast = [];
  const at = new Map([["", 0]]);
  for (const id of ids) {
    const [name, reads] = [nameOf(id), voice.get(id)];
    let row = cast.findIndex(([one, other]) => one === name && other === reads);
    if (row === -1) row = cast.push([name, reads]) - 1;
    at.set(id, row + 1);
  }
  const alike = ids.flatMap((id) =>
    [...meets.get(id)]
      .filter(([other]) => voice.get(other) === voice.get(id))
      .map(([other, times]) => [id, other, times]),
  );
  if (process.env.NAMES) {
    console.log(ids.map((id) => `${id} = ${nameOf(id)} [${voice.get(id)}]`).join("\n"));
    console.log(
      alike
        .sort((a, b) => b[2] - a[2])
        .slice(0, 60)
        .map((pair) => pair.join(" + "))
        .join("\n"),
    );
  }
  return { cast, index: (id) => at.get(id) };
}

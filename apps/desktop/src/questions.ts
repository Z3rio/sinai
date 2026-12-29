// Questions people ask about Christianity, each answered on a page of its own: what the Bible says,
// how it has been understood, by whom and why, what the others answer, and at the end what to take
// with you and one thing to try. Written for Sinai by hand.
//
// The rules they are written by: where Christians disagree the page says so, gives each side its
// best reason and the objection to it, and takes no side. What someone is said to have held is
// checked before it goes out, and the works the ideas come from stand at the foot. The verses quoted are shown in the translation being
// read, so the words around them must hold in every one; they are numbered as in the King James
// Version, and none is from a chapter another translation here numbers differently.

import { minutesFor } from "./today";
import type { Reference } from "./types";

/**
 * A way of understanding something: who holds it (after "Held by"), why, a verse for it, and what is
 * said against it.
 */
export interface View {
  name: string;
  held: string;
  because: string;
  verse: string;
  against: string;
}

/** A piece of a question's page. In the words, `*…*` is set in italics. */
export type Piece =
  | { heading: string }
  | { text: string }
  /** Verses, as "MAT 25:46" or "EPH 2:8-10". */
  | { verse: string }
  /** Words or names, each with what it is about. */
  | { terms: readonly (readonly [string, string])[] }
  | { views: readonly View[] };

export interface Question {
  id: string;
  /** The question as it is asked. */
  asks: string;
  /** What the page holds, in a line under the question. */
  line: string;
  /** The whole of it in a few sentences. */
  short: string;
  pieces: readonly Piece[];
  /** What to take with you. */
  take: readonly string[];
  /** One thing to do this week. */
  attempt: string;
  /** Where to read on, and what is there. */
  read: { verse: string; about: string };
  /** The books and texts the ideas come from. */
  sources: readonly string[];
}

export const QUESTIONS: readonly Question[] = [
  {
    id: "hell",
    asks: "What is hell?",
    line: "Four words, one valley, and four ways to understand it",
    short:
      "The Bible warns of a judgement after death, and Jesus speaks of it more than once. What that judgement is, Christians have never fully agreed on. Some say punishment without end, some say being cut off from God, some say an end to existing, and a few believe that nobody is lost for ever.",
    pieces: [
      { heading: "One word that hides four" },
      {
        text: "Older English Bibles, such as the King James Version, say “hell” for four different words. They do not mean the same thing.",
      },
      {
        terms: [
          [
            "Sheol",
            "Hebrew. Where the dead go, good and bad alike. It is a silent, shadowy place and not a punishment. Newer translations keep the word, or say “the grave”.",
          ],
          [
            "Hades",
            "Greek for much the same. In one story Jesus tells, the rich man and Lazarus, there is torment in it.",
          ],
          [
            "Gehenna",
            "The word Jesus uses when he warns of judgement. It is the name of a real place: the valley of Hinnom, just outside Jerusalem.",
          ],
          [
            "Tartarus",
            "Used once, in 2 Peter, for the prison of the angels who sinned. The word comes from Greek myth.",
          ],
        ],
      },
      {
        text: "Jacob, who thinks his son Joseph is dead, expects to go down to Sheol himself. He is not saying that either of them is damned.",
      },
      { verse: "GEN 37:35" },
      {
        text: "Gehenna has a darker history. In that valley children had been burned as sacrifices, and the prophet Jeremiah called down God’s judgement on it. Whoever heard Jesus say the name knew what had been done there.",
      },
      { verse: "JER 7:31" },
      {
        text: "You may hear that Gehenna was the city’s burning rubbish dump. The oldest known source for that was written around the year 1200, more than a thousand years later, and nothing older backs it up.",
      },
      { heading: "Where the flames come from" },
      {
        text: "Jesus speaks of a fire that is never put out and a worm that does not die. He is quoting the last verse of Isaiah, where they are at work on the bodies of the dead.",
      },
      { verse: "ISA 66:24" },
      {
        text: "He also speaks of “outer darkness”. Fire and darkness hardly fit in one description, and that is a reason why many take both as pictures of something worse than either. John Calvin did. Augustine, more than a thousand years before him, thought the fire was real.",
      },
      {
        text: "Much of what we see in our heads is not from the Bible at all. The circles, and a torment to fit every sin, come from Dante’s poem *Inferno*, written in the early 1300s. And in the Bible the devil does not rule hell: he is thrown into the fire himself.",
      },
      { heading: "Four ways to understand it" },
      {
        views: [
          {
            name: "Punishment that never ends",
            held: "Augustine, Thomas Aquinas, and most churches through history",
            because:
              "Jesus puts eternal punishment and eternal life side by side in one sentence. Augustine’s argument is that you cannot make the first one short and keep the second one endless.",
            verse: "MAT 25:46",
            against:
              "The Greek word for “eternal”, *aionios*, comes from the word for an age, and some scholars hold that it says what kind of punishment it is, not how long it lasts. Others ask how the wrongs of one short life can deserve pain without end.",
          },
          {
            name: "Being cut off from God",
            held: "C. S. Lewis, many modern theologians, and the Catholic Church in how it explains hell today",
            because:
              "If God is the source of everything good, then losing him is the worst that can happen, and the flames are a picture of that loss. The Catholic Catechism calls separation from God the chief punishment of hell. Pope John Paul II said that hell is a state more than a place, the state of those who freely cut themselves off. Lewis wrote that its doors are locked on the inside.",
            verse: "2TH 1:9",
            against:
              "This says what hell is and not how long it lasts, so many hold it together with the first, the Catholic Church among them. Critics find it too mild: in the Bible people are sent away by a judge, they do not only walk off. And some Orthodox Christians turn it round. Nobody can get away from God, they say, and it is his love itself that burns those who hate it.",
          },
          {
            name: "An end to existing",
            held: "Seventh-day Adventists and some evangelical scholars, among them Edward Fudge and, “tentatively”, John Stott",
            because:
              "Jesus speaks of destroying, Paul says that the wages of sin is death, and Revelation calls the lake of fire “the second death”. On this view nobody lives for ever unless God gives it to them, so the punishment is final, but the pain is not endless.",
            verse: "MAT 10:28",
            against:
              "Revelation also speaks of torment that goes up for ever and ever. And the Greek word for “destroy” can mean to ruin or to lose: it is the word for the lost sheep, which was still very much alive.",
          },
          {
            name: "Nobody is lost for ever",
            held: "Origen and, as he is usually read, Gregory of Nyssa in the first centuries, David Bentley Hart today. A small minority",
            because:
              "Punishment is there to heal, and it ends when its work is done. Paul writes that God means to reconcile all things to himself, and that as everyone dies in Adam, so everyone will be made alive in Christ.",
            verse: "COL 1:20",
            against:
              "Most churches have rejected it, and teachings linked with Origen were condemned in the 500s, though historians still argue over which. Why would Jesus warn so sharply of something that ends well for everyone? And can God save people who will not have him? A milder form only hopes that all will be saved, without claiming to know.",
          },
        ],
      },
      { heading: "The hard question" },
      {
        text: "“How can a loving God send anyone to hell?” It is the question most people really mean, and each view answers it in its own way.",
      },
      {
        terms: [
          [
            "The first",
            "A God who shrugged at cruelty would not be loving. Evil is worse than we think, and so is what it deserves.",
          ],
          ["The second", "He sends nobody. He lets people have what they chose."],
          ["The third", "He keeps nobody alive in order to suffer."],
          ["The fourth", "In the end, he does not."],
        ],
      },
      { heading: "What the warnings are for" },
      {
        text: "When Jesus says Gehenna he is talking to his own followers or to religious leaders. He does not use it to frighten outsiders. And in his longest scene of judgement, in Matthew 25, the ones sent away are not asked what they believed. They are told whom they walked past.",
      },
      { verse: "MAT 25:45" },
    ],
    take: [
      "“Hell” is one English word for several ideas. When someone uses it, ask which one they mean.",
      "The Bible speaks of fire and of darkness. Whether they are pictures, and of what, is where serious Christians differ.",
      "Jesus used the warning to change how his listeners lived, not to satisfy their curiosity.",
    ],
    attempt:
      "Matthew 25 names the hungry, the stranger, the sick and the prisoner. Think of one person near you who fits, and do one thing for them before the week is over.",
    read: { verse: "LUK 16:19", about: "the rich man and Lazarus" },
    sources: [
      "Augustine, *The City of God*, book 21",
      "*Catechism of the Catholic Church*, 1033 to 1035",
      "John Paul II, general audience of 28 July 1999",
      "C. S. Lewis, *The Problem of Pain* (1940), the chapter “Hell”",
      "Edward Fudge, *The Fire That Consumes* (1982)",
      "David L. Edwards and John Stott, *Essentials* (1988)",
      "David Bentley Hart, *That All Shall Be Saved* (2019)",
      "Lloyd R. Bailey, “Gehenna: The Topography of Hell”, *Biblical Archaeologist* (1986)",
    ],
  },
  {
    id: "how-to-live",
    asks: "How should you live your life?",
    line: "Two commandments, and what Christians have made of them",
    short:
      "Asked what matters most, Jesus gave two answers in one: love God with all you have, and love the person next to you as yourself. Christians agree on that. They differ on how literally to take the rest of what he said, and on whether a good life is something you do or something you become.",
    pieces: [
      { heading: "The short answer" },
      { verse: "MAT 22:37-39" },
      {
        text: "Neither line was new. Both come from the law of Moses, from Deuteronomy 6 and Leviticus 19. Jesus sets them side by side and says that everything else hangs on them. Some seven hundred years earlier, the prophet Micah had put it almost as briefly.",
      },
      { verse: "MIC 6:8" },
      {
        text: "Love here is less a feeling than something you do. When Jesus is asked who counts as a neighbour, he tells of a man beaten up by the road, and of the one who stopped to help: a Samaritan, from a people his listeners looked down on.",
      },
      { heading: "What comes first" },
      {
        text: "People often hear Christianity like this: behave well, and God will accept you. The Bible mostly tells it the other way round. The Ten Commandments do not open with a rule. They open with a rescue.",
      },
      { verse: "EXO 20:2" },
      {
        text: "First God sets them free, then he shows them how free people live. Paul says the same of faith: you are saved by grace, as a gift, and made for good works. James adds the warning that faith without works is dead.",
      },
      { verse: "EPH 2:8-10" },
      {
        text: "How those two fit together helped to split the church in the 1500s. Martin Luther held so hard to Paul that he called the letter of James “an epistle of straw”, a line he later took out. In 1999 the Catholic Church and the Lutheran World Federation signed a common answer: we are accepted by grace alone and not for any merit of ours, and that same grace calls us to do good.",
      },
      { heading: "How literally do you take it?" },
      {
        text: "Jesus’ longest answer is the Sermon on the Mount, Matthew 5 to 7. Turn the other cheek. Love your enemies. Do not worry about tomorrow. Christians have never agreed on what to do with it.",
      },
      {
        views: [
          {
            name: "Do what it says",
            held: "the Anabaptists of the 1500s and their heirs, such as the Mennonites, and the Quakers",
            because:
              "The words are plain, and they are meant for everyone who follows him. So no violence, no revenge and no oaths, whatever it costs. Many of them still refuse to go to war.",
            verse: "MAT 5:44",
            against:
              "It is one thing to turn your own cheek, and another to turn someone else’s. Critics ask who is to stop the violent if every Christian steps aside.",
          },
          {
            name: "Rules for all, and more for some",
            held: "the Catholic Church of the Middle Ages, Thomas Aquinas among its teachers",
            because:
              "The commandments bind everyone. The hardest sayings, such as giving away all you own, are advice for those who want to go the whole way: monks and nuns.",
            verse: "MAT 19:21",
            against:
              "Luther objected that it makes ordinary life second best, while Jesus is speaking to everyone. The Catholic Church itself now stresses that every Christian is called to holiness, whatever their work.",
          },
          {
            name: "It shows you that you need help",
            held: "Martin Luther, and much of Protestantism after him",
            because:
              "Nobody lives up to it, and seeing that is part of the point: it sends you to God for mercy. Luther also told two roles apart. For yourself you give way, but as a judge or a parent you must protect others.",
            verse: "MAT 5:48",
            against:
              "It can become an excuse. Dietrich Bonhoeffer, a Lutheran himself, warned in 1937 of “cheap grace”: being forgiven without being changed. He was executed in 1945 for his part in the resistance to Hitler.",
          },
        ],
      },
      { heading: "What to do, or who to become" },
      {
        text: "There is another way to ask the question. Instead of “what must I do?”, ask “who am I turning into?” Some of the deepest Christian thinking starts there.",
      },
      {
        terms: [
          [
            "Augustine",
            "“Love, and do what you will.” He did not mean that anything goes. Whether you speak up or keep quiet, correct someone or let it pass, do it out of love.",
          ],
          [
            "Thomas Aquinas",
            "A good life is made of good habits, trained until they are part of you. Above them stand faith, hope and love, which only God can give.",
          ],
          [
            "The Orthodox churches",
            "The goal is *theosis*: to share in God’s own life and grow like him. Athanasius wrote in the 300s that God became man so that we might be made divine.",
          ],
        ],
      },
      {
        text: "Paul’s word for it is fruit. You do not build fruit. You look after the tree.",
      },
      { verse: "GAL 5:22-23" },
      { heading: "The hard question" },
      {
        text: "“Can’t you be a good person without God?” Paul himself writes that people who do not have God’s law can still do what it asks, because it is written in their hearts. What Christians add is where they believe that goodness comes from, and what there is to fall back on when you fail.",
      },
      { verse: "ROM 2:14-15" },
    ],
    take: [
      "Love God, and love the person next to you. Jesus hangs everything else on those two.",
      "In the Bible’s order you are loved first. How you live is the answer to it, not the price of it.",
      "Ask what you are doing, and also who you are turning into.",
    ],
    attempt:
      "Is there someone you have fallen out with? Jesus says to go and put that right before you do anything religious (Matthew 5:23–24). Take the first step this week, even if it is only a message.",
    read: { verse: "MAT 5:1", about: "the Sermon on the Mount" },
    sources: [
      "Augustine, *Homilies on the First Epistle of John*, homily 7",
      "Athanasius, *On the Incarnation*, 54",
      "Thomas Aquinas, *Summa Theologiae*, on the virtues and on the counsels",
      "Martin Luther, *On Secular Authority* (1523), and the preface to his New Testament (1522)",
      "Dietrich Bonhoeffer, *The Cost of Discipleship* (1937)",
      "*Joint Declaration on the Doctrine of Justification* (1999), 15",
    ],
  },
];

/**
 * The question open on Explore, and the verse of it that was pressed: kept while the reader is in
 * the text or at another place, so the page is found again where it was left.
 */
export const leftAt: { question: Question | null; verse: string | null } = {
  question: null,
  verse: null,
};

/** A verse reference as the pages write it: "MAT 25:46", or "EPH 2:8-10" within a chapter. */
export function referenceOf(verse: string): Reference {
  const found = /^([1-3A-Z]{3}) (\d+):(\d+)(?:-(\d+))?$/.exec(verse);
  if (found === null) throw new Error(`not a verse: ${verse}`);
  const [, book = "", chapter, from, to = from] = found;
  return {
    book,
    chapter: Number(chapter),
    verse: Number(from),
    end_chapter: Number(chapter),
    end_verse: Number(to),
  };
}

/** The verses a question's page quotes, in the order they stand. */
export const versesOf = (question: Question): string[] =>
  question.pieces.flatMap((piece) =>
    "verse" in piece
      ? [piece.verse]
      : "views" in piece
        ? piece.views.map((view) => view.verse)
        : [],
  );

/** About how many words a verse has, for the time a page takes. */
const WORDS_A_VERSE = 30;

/** About how many minutes a question's page takes to read, its verses with it. */
export function minutesOf(question: Question): number {
  const words = (piece: Piece): string[] =>
    "heading" in piece
      ? [piece.heading]
      : "text" in piece
        ? [piece.text]
        : "terms" in piece
          ? piece.terms.flat()
          : "views" in piece
            ? piece.views.flatMap(({ name, held, because, against }) => [
                name,
                held,
                because,
                against,
              ])
            : [];
  const own = [
    question.short,
    ...question.pieces.flatMap(words),
    ...question.take,
    question.attempt,
  ];
  return minutesFor(own.join(" ").split(/\s+/).length + versesOf(question).length * WORDS_A_VERSE);
}

/** The question after one, and after the last the first. */
export function questionAfter(question: Question): Question | null {
  const next = QUESTIONS[(QUESTIONS.indexOf(question) + 1) % QUESTIONS.length];
  return next === undefined || next === question ? null : next;
}

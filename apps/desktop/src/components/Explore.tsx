import { ArrowRight, ChevronDown, CircleQuestionMark, Hourglass } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { getChapter, lexiconEntries, placesOnMap, themeNames } from "../api";
import { FEELINGS, type Feeling, personFor, placeFor, themeFor, wordFor } from "../explore";
import { changePage } from "../motion";
import { bookName, chapterBook } from "../navigation";
import { loadChapterNames, namedInChapter } from "../people";
import { addDays } from "../plans";
import { leftAt, minutesOf, QUESTIONS, type Question } from "../questions";
import { openTheme, openTool, type StudyTool, TOOLS } from "../study";
import { verseFor } from "../today";
import type { Book, Favourite, Location, ModuleInfo, ReadChapter } from "../types";
import { ByHeartPanel } from "./ByHeart";
import { PlaceHead, usePaneGoTo } from "./HomePage";
import { TAGGED } from "./PassageList";
import { PeoplePlacesCard } from "./PeoplePlacesCard";
import { QuestionPage } from "./QuestionPage";
import { RecallPanel } from "./Recall";
import { Sitting } from "./Sitting";
import { Lemma, wordsOf } from "./WordsPane";

const count = new Intl.NumberFormat("en-GB");

/** How many days' verses are looked through for a chapter that names someone. */
const DAYS_AHEAD = 14;

/** What a tool has for the day, once it is found; null until then, and where there is none. */
function useFound<Found>(key: string, find: () => Promise<Found | null>): Found | null {
  const [found, setFound] = useState<{ key: string; value: Found | null } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for what is looked for
  useEffect(() => {
    let live = true;
    find().then(
      (value) => live && setFound({ key, value }),
      // A tool that cannot be had shows what it is, without a pick.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [key]);
  return found?.key === key ? found.value : null;
}

/** The first of the coming days' verses whose chapter names a person, and whose turn it is. */
async function findPerson(today: string, translation: string) {
  for (let ahead = 0; ahead < DAYS_AHEAD; ahead++) {
    const verse = verseFor(addDays(today, ahead));
    if (verse === null) continue;
    const chapter: Location = { book: verse.book, chapter: verse.chapter };
    const person = personFor(namedInChapter(await loadChapterNames(chapter, translation)), today);
    if (person !== null) return { person, chapter };
  }
  return null;
}

/** The word to look at in the day's verse, with what the lexicon says of it. */
async function findWord(today: string, translation: string) {
  const at = verseFor(today);
  if (at === null) return null;
  const chapter = await getChapter(at.book, at.chapter, TAGGED, translation);
  const verse = chapter.verses.find((one) => one.number === at.from);
  const word = verse === undefined ? null : wordFor(wordsOf(verse));
  if (word?.strong === undefined) return null;
  const entry = (await lexiconEntries([word.strong]))?.entries[0];
  return entry === undefined ? null : { at, entry, english: word.english };
}

/**
 * Explore: the study tools, out of their menu. A card each with what it is and what it has for
 * today, which changes at midnight (`src/explore.ts`); a press opens it in the tool itself.
 * Nothing here is a tool of its own. Before them the questions people ask, each opening a page of
 * its own in the place of the cards (`QuestionPage.tsx`), and with them five minutes on a theme: a
 * word for how the reader is opens a sitting there (`Sitting.tsx`).
 * Besides the tools, practice: verses by heart (`ByHeart.tsx`) and Recall's questions.
 */
export function Explore({
  info,
  books,
  today,
  read,
  favourites,
  target,
}: {
  info: ModuleInfo;
  books: readonly Book[];
  today: string;
  read: readonly ReadChapter[];
  favourites: readonly Favourite[];
  /** Where reading goes on: what Recall sends a reader to who has read nothing. */
  target: Location;
}) {
  const goTo = usePaneGoTo();
  const index = useFound("themes", themeNames);
  const theme = index === null ? null : themeFor(index, today);
  // Only the words whose theme is in the index that is here.
  const feelings = FEELINGS.filter(({ topic }) => index?.names.includes(topic));
  // The question or the sitting open in the place of the cards. Each opens at its head.
  const [open, setOpen] = useState<Feeling | Question | null>(leftAt.question);
  const page = useRef<HTMLDivElement>(null);
  const show = (next: Feeling | Question | null) =>
    void changePage(() => {
      setOpen(next);
      leftAt.question = next !== null && "asks" in next ? next : null;
      const scroller = page.current?.closest(".scroller");
      if (scroller != null) scroller.scrollTop = 0;
    });
  const named = useFound(`person ${today} ${info.id}`, () => findPerson(today, info.id));
  const place = useFound(`place ${today}`, async () => {
    const places = await placesOnMap();
    return Array.isArray(places) ? placeFor(places, today) : null;
  });
  const word = useFound(`word ${today} ${info.id}`, () => findWord(today, info.id));
  // The card of the person or the place, opened under its name: it opens its own room.
  const [opened, setOpened] = useState<string | null>(null);
  const card = (id: string) =>
    opened === id ? (
      <div className="unfold">
        <div>
          <div className="names-pane-card">
            <PeoplePlacesCard
              id={id}
              onGo={(at) => void goTo(at)}
              onClose={() => setOpened(null)}
            />
          </div>
        </div>
      </div>
    ) : null;
  const toggle = (id: string) => setOpened(opened === id ? null : id);

  const questions = (
    <section
      className="home-panel explore-card"
      style={{ order: -2 }}
      aria-labelledby="explore-questions"
    >
      <h2 id="explore-questions" className="home-heading">
        <CircleQuestionMark size={13} strokeWidth={1.75} aria-hidden="true" />
        Questions
      </h2>
      <p className="explore-about">
        What Christians believe and why, where they disagree, and what to do with it.
      </p>
      {QUESTIONS.map((question) => (
        <Pick
          key={question.id}
          name={question.asks}
          line={`${question.line} · ${minutesOf(question)}\u00a0min`}
          onPress={() => show(question)}
        />
      ))}
    </section>
  );
  const five =
    feelings.length === 0 ? null : (
      <section
        className="home-panel explore-card"
        style={{ order: -1 }}
        aria-labelledby="explore-five"
      >
        <h2 id="explore-five" className="home-heading">
          <Hourglass size={13} strokeWidth={1.75} aria-hidden="true" />
          Five minutes on a theme
        </h2>
        <p className="explore-about">A few short passages for how you are today.</p>
        <ul className="today-ways explore-feelings" aria-label="How you are">
          {feelings.map((feeling) => (
            <li key={feeling.word}>
              <button type="button" className="today-way" onClick={() => show(feeling)}>
                {feeling.word}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  const themes = (
    <Card tool="themes" order={0} about="What the Bible says on a subject, passage by passage.">
      {theme === null ? null : (
        <Pick name={theme.name} line="Today’s theme" onPress={() => openTheme(theme.topic)} />
      )}
    </Card>
  );
  const people = (
    <Card
      tool="people"
      order={1}
      about="Who a person was and what a place is, with the verses that name them."
    >
      {named === null ? null : (
        <>
          <Pick
            name={named.person.name}
            line={`${named.person.about ?? "Today’s person"}, in ${chapterBook(
              books,
              named.chapter.book,
            )} ${named.chapter.chapter}`}
            expanded={opened === named.person.id}
            onPress={() => toggle(named.person.id)}
          />
          {card(named.person.id)}
        </>
      )}
    </Card>
  );
  const map = (
    <Card tool="map" order={2} about="The lands of the Bible, and where its places are today.">
      {place === null ? null : (
        <>
          <Pick
            name={place.name}
            line={`Today’s place, named in ${count.format(place.verses)} ${
              place.verses === 1 ? "verse" : "verses"
            }`}
            expanded={opened === place.id}
            onPress={() => toggle(place.id)}
          />
          {card(place.id)}
        </>
      )}
    </Card>
  );
  const recall =
    read.length + favourites.length === 0 ? (
      <section className="home-panel explore-card home-recall" aria-labelledby="explore-recall">
        <h2 id="explore-recall" className="home-heading">
          Recall
        </h2>
        <p className="explore-about">
          A question at a time on what you have read: the first stands here once a chapter is marked
          as read.
        </p>
        <button type="button" className="today-way" onClick={() => void goTo(target)}>
          Read {chapterBook(books, target.book)} {target.chapter}
          <ArrowRight className="today-way-arrow" size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </section>
    ) : (
      <RecallPanel info={info} books={books} read={read} favourites={favourites} />
    );
  const words = (
    <Card
      tool="words"
      order={4}
      about="The Hebrew and Greek words behind the English, verse by verse."
    >
      {word === null ? null : (
        <Pick
          name={
            <>
              <Lemma entry={word.entry} className="explore-lemma" />{" "}
              <span className="explore-said">{word.entry.transliteration}</span>
            </>
          }
          line={`“${word.english.replace(/[^\p{L}]+$/u, "")}” in today’s verse, ${bookName(
            books,
            word.at.book,
          )} ${word.at.chapter}:${word.at.from}`}
          onPress={() => {
            void goTo({ book: word.at.book, chapter: word.at.chapter, verse: word.at.from });
            openTool("words");
          }}
        />
      )}
    </Card>
  );

  // Two columns, so a card opened under a name lengthens its own column alone. In a narrow
  // pane they are one, in the cards' own order.
  return (
    <div ref={page}>
      {open === null ? (
        <>
          <PlaceHead title="Explore" />
          <div className="home-grid explore">
            <div className="explore-column">
              {questions}
              {themes}
              {map}
              {words}
            </div>
            <div className="explore-column">
              {five}
              <ByHeartPanel info={info} books={books} today={today} favourites={favourites} />
              {people}
              {recall}
            </div>
          </div>
        </>
      ) : "asks" in open ? (
        <QuestionPage key={open.id} question={open} info={info} books={books} onOpen={show} />
      ) : (
        <Sitting feeling={open} info={info} books={books} today={today} onBack={() => show(null)} />
      )}
    </div>
  );
}

/** A study tool's card: its name, what it is, what it has for today, and the way into it. */
function Card({
  tool,
  order,
  about,
  children,
}: {
  tool: StudyTool;
  /** Its place among the cards where they stand in one column. */
  order: number;
  about: string;
  children?: ReactNode;
}) {
  const { title, the, icon: Icon } = TOOLS[tool];
  const id = `explore-${tool}`;
  return (
    <section className="home-panel explore-card" style={{ order }} aria-labelledby={id}>
      <h2 id={id} className="home-heading">
        <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
        {title}
      </h2>
      <p className="explore-about">{about}</p>
      {children}
      <button type="button" className="home-more" onClick={() => openTool(tool)}>
        Open {the}
      </button>
    </section>
  );
}

/** What a tool has for today: a press opens it, in the tool or, with `expanded`, under itself. */
function Pick({
  name,
  line,
  expanded,
  onPress,
}: {
  name: ReactNode;
  line: string;
  /** Given when the press opens a card here, not the tool. */
  expanded?: boolean;
  onPress: () => void;
}) {
  const Mark = expanded === undefined ? ArrowRight : ChevronDown;
  return (
    <button type="button" className="explore-pick" aria-expanded={expanded} onClick={onPress}>
      <span className="explore-pick-name">{name}</span>
      <span className="explore-pick-line">{line}</span>
      <Mark className="explore-pick-mark" size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

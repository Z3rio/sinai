import { ArrowRight, CalendarDays, Check, Footprints } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { bookName, chapterBook } from "../navigation";
import { useNotes } from "../notes";
import {
  byBook,
  changeDayMinutes,
  countedIn,
  DAY_MINUTES,
  dayInWords,
  FIRST_STEPS,
  lasting,
  PLAN_INFO,
  planName,
  standingOf,
  startForToday,
} from "../plans";
import { sectionOf } from "../sections";
import { useReader } from "../store";
import type { Book, FollowedPlan, ReadChapter, ReadingPlan } from "../types";
import { sectionColour } from "./HomePage";
import { Segments } from "./Segments";

const startDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

const chapters = (count: number) => `${count} ${count === 1 ? "chapter" : "chapters"}`;
const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/**
 * Today's reading in the plan the reader follows, beside the way back into the text. Where the
 * reader "should" be is said gently: ahead is a plain fact, and behind is never counted. The
 * card offers to move the plan so that the next day is today's instead.
 */
export function PlanCard({
  books,
  plan,
  followed,
  read,
  today,
}: {
  books: readonly Book[];
  plan: ReadingPlan;
  followed: FollowedPlan;
  read: readonly ReadChapter[];
  today: string;
}) {
  const goTo = useReader((state) => state.goTo);
  const startPlan = useNotes((state) => state.startPlan);
  const restartPlan = useNotes((state) => state.restartPlan);
  const minutes = useNotes((state) => state.progress.minutes);
  const standing = standingOf(plan, followed.start, today, countedIn(followed, read));
  const name = planName(plan.id, minutes);
  const target = standing.reading.find((item) => !item.read) ?? standing.reading[0];
  const section = sectionOf({ code: target?.book ?? plan.days[0]?.[0]?.book ?? "" });
  const onTrack = !standing.finished && !standing.todayDone && !standing.behind;

  let note: string | null = null;
  if (standing.finished) note = "The whole plan is read.";
  else if (standing.ahead > 0) note = `You are ${days(standing.ahead)} ahead.`;
  else if (standing.todayDone) note = "Today’s reading is done. This is the next day’s.";
  else if (standing.behind) note = "Pick up where you left off.";

  return (
    <section className="home-plan tint" style={sectionColour(section)} aria-label="Reading plan">
      <p className="home-plan-label">
        <CalendarDays size={14} strokeWidth={1.75} aria-hidden="true" />
        <span className="truncate">{name}</span>
      </p>
      <h2 className="home-plan-day">
        {standing.finished ? (
          "Every day is read"
        ) : (
          <>
            Day {standing.next + 1}{" "}
            <span className="home-plan-count">
              · {chapters(standing.reading.length)}
              {onTrack ? " today" : ""}
            </span>
          </>
        )}
      </h2>
      {note === null ? null : (
        <p className="home-plan-note">
          {note}
          {standing.behind ? (
            <>
              {" "}
              <button
                type="button"
                className="home-plan-move"
                title="Moves the plan’s first day, so the days run on from today"
                onClick={() => void startPlan(followed.plan, startForToday(standing, today))}
              >
                Make today day {standing.next + 1}
              </button>
            </>
          ) : null}
          {standing.finished ? (
            <>
              {" "}
              <button
                type="button"
                className="home-plan-move"
                title="Starts the plan again from today. The chapters read stay read."
                onClick={() => void restartPlan(followed.plan, today)}
              >
                Read it again
              </button>
              , or start another whenever you like.
            </>
          ) : null}
        </p>
      )}
      {standing.reading.length > 0 ? (
        <ul className="home-plan-books" aria-label={`Day ${standing.next + 1}`}>
          {byBook(standing.reading).map((group) => {
            const title = bookName(books, group.book);
            return (
              <li
                key={`${group.book} ${group.chapters[0]?.chapter}`}
                className="home-plan-book tint"
                style={sectionColour(sectionOf({ code: group.book }))}
              >
                <span className="home-plan-book-name">{title}</span>
                <span className="home-plan-cells">
                  {group.chapters.map((item) => (
                    <button
                      key={item.chapter}
                      type="button"
                      className="home-plan-cell"
                      data-read={item.read ? "" : undefined}
                      aria-label={`${chapterBook(books, item.book)} ${item.chapter}${item.read ? ", read" : ""}`}
                      onClick={() => void goTo({ book: item.book, chapter: item.chapter })}
                    >
                      {item.chapter}
                    </button>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="home-plan-foot">
        <span className="meter" aria-hidden="true">
          <span style={{ width: `${(standing.done / plan.days.length) * 100}%` }} />
        </span>
        <span>
          {standing.done} of {days(plan.days.length)} read
        </span>
        {target === undefined || standing.finished ? null : (
          <button
            type="button"
            className="home-plan-go"
            onClick={() => void goTo({ book: target.book, chapter: target.chapter })}
          >
            Read {chapterBook(books, target.book)} {target.chapter}
            <ArrowRight
              className="home-plan-arrow"
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Where to start, in the plan card's place, for a reader who has read nothing yet and follows
 * no plan: a month of short chapters, a chapter a day, beginning with Mark.
 */
export function FirstSteps({ today }: { today: string }) {
  const startPlan = useNotes((state) => state.startPlan);
  // With a time for a day said, the plan runs as long as that makes it.
  const paced = useNotes((state) => state.progress.minutes) !== null;
  return (
    <section
      className="home-plan tint"
      style={sectionColour(sectionOf({ code: "MRK" }))}
      aria-label="Where to start"
    >
      <p className="home-plan-label">
        <Footprints size={14} strokeWidth={1.75} aria-hidden="true" />
        <span className="truncate">New to the Bible?</span>
      </p>
      <h2 className="home-plan-day">Start with Mark</h2>
      <p className="home-plan-note">
        The shortest account of the life of Jesus, then the chapters the whole story turns on, from
        the making of the world to the new one.{" "}
        {paced
          ? "Thirty short chapters, spread for the time you have for a day."
          : "A chapter a day for a month, a few minutes each."}
      </p>
      <div className="home-plan-foot">
        <span>{paced ? "30 chapters" : "30 days · 30 chapters"}</span>
        <button
          type="button"
          className="home-plan-go"
          onClick={() => void startPlan(FIRST_STEPS, today)}
        >
          Start First steps
          <ArrowRight className="home-plan-arrow" size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

interface PlanDaysProps {
  books: readonly Book[];
  plan: ReadingPlan;
  /** The plan, when it is the one being followed. */
  followed: FollowedPlan | null;
  read: readonly ReadChapter[];
  today: string;
}

/** What a plan reads on each of its days, to look over before starting it or while following it. */
function PlanDays(props: PlanDaysProps) {
  const [open, setOpen] = useState(false);
  return (
    <details className="home-plan-days" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>See the days</summary>
      {open ? <DayList key={props.plan.id} {...props} /> : null}
    </details>
  );
}

/**
 * The days themselves. Each opens its first chapter not yet read. They are numbered, not dated: a
 * date gone by would count what is missed, which the app never does.
 */
function DayList({ books, plan, followed, read, today }: PlanDaysProps) {
  const goTo = useReader((state) => state.goTo);
  const list = useRef<HTMLOListElement>(null);

  // It opens where the reader has come to, with the day before in sight.
  useLayoutEffect(() => {
    const here = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (list.current && here) list.current.scrollTop = here.offsetTop - here.offsetHeight;
  }, []);

  const counted = followed === null ? read : countedIn(followed, read);
  const chapters = new Set(counted.map((entry) => `${entry.book} ${entry.chapter}`));
  const next = followed === null ? -1 : standingOf(plan, followed.start, today, counted).next;

  return (
    <ol ref={list}>
      {plan.days.map((day, index) => {
        const unread = day.find((at) => !chapters.has(`${at.book} ${at.chapter}`));
        const target = unread ?? day[0];
        if (target === undefined) return null;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a day is its number
          <li key={index} aria-current={index === next ? "step" : undefined}>
            <button
              type="button"
              data-read={unread === undefined ? "" : undefined}
              onClick={() => void goTo({ book: target.book, chapter: target.chapter })}
            >
              <span className="home-plan-days-number">
                <span className="sr-only">Day </span>
                {index + 1}
              </span>{" "}
              <span>{dayInWords(books, day)}</span>
              {unread === undefined ? <Check size={14} strokeWidth={2} aria-label="read" /> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** The times a day may take, the first of them none: each plan then runs its own length. */
const TIMES = [
  { value: 0, label: "Any" },
  ...DAY_MINUTES.map((minutes) => ({ value: minutes, label: `${minutes} min` })),
];

/**
 * How long a day may take, where plans are chosen and in Settings: the plans are made for it and
 * Today keeps to it. Changed in the middle of a plan, the reader keeps their place.
 */
export function DayTime({ today, className = "" }: { today: string; className?: string }) {
  const minutes = useNotes((state) => state.progress.minutes);
  const translation = useReader((state) =>
    state.library.status === "ready" ? state.library.info.id : null,
  );
  return (
    <Segments
      className={className}
      options={TIMES}
      // A time from elsewhere that is none of these lies between them.
      value={minutes === null ? 0 : DAY_MINUTES.includes(minutes) ? minutes : null}
      onChange={(value) => {
        if (translation !== null)
          void changeDayMinutes(translation, value === 0 ? null : value, today);
      }}
    />
  );
}

/**
 * Where a plan is started, changed or stopped. It begins with how long a day may take; then one
 * row for each plan the app offers, with a choice of order where the same reading comes in
 * several.
 */
export function PlanChooser({
  books,
  plans,
  followed,
  read,
  today,
}: {
  books: readonly Book[];
  plans: readonly ReadingPlan[] | null;
  followed: FollowedPlan | null;
  read: readonly ReadChapter[];
  today: string;
}) {
  const startPlan = useNotes((state) => state.startPlan);
  const stopPlan = useNotes((state) => state.stopPlan);
  const minutes = useNotes((state) => state.progress.minutes);
  const [stopping, setStopping] = useState(false);
  /** The order looked at, by the plan's name; until one is, the followed one or the first. */
  const [looking, setLooking] = useState<Record<string, string>>({});
  if (plans === null) return null;

  const offered = PLAN_INFO.flatMap((info) => {
    const plan = plans.find((candidate) => candidate.id === info.id);
    return plan === undefined ? [] : [{ info, plan }];
  });
  const unknown = followed !== null && !offered.some(({ info }) => info.id === followed.plan);
  const names = [...new Set(offered.map(({ info }) => info.name))];

  const stop = (
    <button
      type="button"
      className="home-plan-action"
      data-asking={stopping ? "" : undefined}
      title="The chapters you have read stay read"
      onBlur={() => setStopping(false)}
      onClick={() => {
        if (!stopping) setStopping(true);
        else {
          setStopping(false);
          void stopPlan();
        }
      }}
    >
      {stopping ? "Stop this plan?" : "Stop"}
    </button>
  );

  return (
    <section aria-labelledby="home-plans" className="home-panel home-plans">
      <h2 id="home-plans" className="home-heading">
        Reading plans
      </h2>
      {followed === null ? (
        <p className="home-plans-intro">
          A part of the Bible spread over days. Chapters you have already read count.
        </p>
      ) : null}
      <fieldset className="home-plan-time m-0 min-w-0 border-0 p-0">
        <legend>Time for a day</legend>
        <DayTime today={today} />
        <p>
          {minutes === null
            ? "Each plan runs its own length."
            : `Each plan is spread for about ${minutes} minutes a day, and Today keeps to them.`}
        </p>
      </fieldset>
      <ul className="home-plan-options">
        {names.map((name) => {
          const orders = offered.filter(({ info }) => info.name === name);
          const chosen =
            orders.find(({ info }) => info.id === looking[name]) ??
            orders.find(({ info }) => info.id === followed?.plan) ??
            orders[0];
          if (chosen === undefined) return null;
          const { info, plan } = chosen;
          const following = followed?.plan === info.id;
          const total = plan.days.reduce((sum, day) => sum + day.length, 0);
          const perDay = Math.max(1, Math.round(total / plan.days.length));
          const shown = planName(info.id, minutes);
          return (
            <li key={name} className="home-plan-option" data-following={following ? "" : undefined}>
              <span className="home-plan-option-text">
                <span className="home-plan-option-name">{shown}</span>
                <span className="home-plan-option-meta">
                  {following && followed !== null
                    ? `Following since ${startDate.format(new Date(`${followed.start}T12:00`))}`
                    : minutes === null
                      ? `${info.covers} · about ${chapters(perDay)} a day`
                      : `${info.covers} · ${lasting(plan.days.length)}`}
                </span>
              </span>
              {following ? (
                stop
              ) : (
                <button
                  type="button"
                  className="home-plan-action"
                  aria-label={`Start ${shown.replace(/^The /, "the ")}${orders.length > 1 && info.order !== undefined ? `, ${info.order.toLowerCase()}` : ""}`}
                  onClick={() => void startPlan(info.id, today)}
                >
                  Start
                </button>
              )}
              {orders.length > 1 ? (
                <fieldset className="home-plan-orders m-0 min-w-0 border-0 p-0">
                  <legend className="sr-only">The order to read it in</legend>
                  <Segments
                    options={orders.map(({ info }) => ({
                      value: info.id,
                      label: info.order ?? info.name,
                    }))}
                    value={info.id}
                    onChange={(id) => {
                      setStopping(false);
                      setLooking((before) => ({ ...before, [name]: id }));
                    }}
                  />
                </fieldset>
              ) : null}
              <PlanDays
                books={books}
                plan={plan}
                followed={following ? followed : null}
                read={read}
                today={today}
              />
            </li>
          );
        })}
        {unknown ? (
          <li className="home-plan-option" data-following="">
            <span className="home-plan-option-text">
              <span className="home-plan-option-name">A plan this translation cannot show</span>
              <span className="home-plan-option-meta">
                Perhaps from a newer version of the app, on another device.
              </span>
            </span>
            {stop}
          </li>
        ) : null}
      </ul>
    </section>
  );
}

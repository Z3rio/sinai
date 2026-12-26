import {
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  Clapperboard,
  Footprints,
  Headphones,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNews } from "../news";
import { canRemind, useReminder } from "../reminder";
import { useReader } from "../store";
import type { Location } from "../types";
import { type TakenIn, useWelcome } from "../welcome";
import { PlaceHead } from "./HomePage";
import { TodayRow } from "./Today";

interface Choice<T> {
  value: T;
  title: string;
  note: string;
  icon: LucideIcon;
}

const NEW: readonly Choice<boolean>[] = [
  {
    value: true,
    title: "It is new to me",
    note: "Today begins with Mark, the shortest account of the life of Jesus.",
    icon: Footprints,
  },
  {
    value: false,
    title: "I have read it",
    note: "Today goes on from wherever you stop reading.",
    icon: BookOpen,
  },
];

const WAYS: readonly Choice<TakenIn>[] = [
  {
    value: "read",
    title: "Reading",
    note: "The text on the page, set the way you like it.",
    icon: BookOpen,
  },
  {
    value: "listen",
    title: "Listening",
    note: "A voice reads the chapter, and the page follows.",
    icon: Headphones,
  },
  {
    value: "watch",
    title: "Watching",
    note: "Chapters that are stories, as short films.",
    icon: Clapperboard,
  },
];

const REMIND: readonly Choice<boolean>[] = [
  {
    value: true,
    title: "Yes, remind me",
    note: "The phone asks whether Sinai may show notices. Settings changes the hour.",
    icon: Bell,
  },
  {
    value: false,
    title: "No reminder",
    note: "Sinai stays quiet until you open it.",
    icon: BellOff,
  },
];

/**
 * The welcome, in Today's place the first time it opens for a reader who has read and written
 * nothing: two questions, and a third on a phone that can remind (`reminder.ts`), each of which
 * can be skipped, then Today. What is answered stays on the device, and it is never shown again.
 */
export function Welcome({ book, begins }: { book: string; begins: Location | null }) {
  const set = useWelcome((state) => state.set);
  const [step, setStep] = useState(1);
  const reminds = canRemind();
  const of = reminds ? 3 : 2;
  const finish = () => {
    set({ seen: true });
    // A reader who is welcomed is not also told what is new.
    useNews.getState().dismiss();
  };
  const afterWay = () => (reminds ? setStep(3) : finish());
  return step === 1 ? (
    <Step
      key={1}
      at={1}
      of={of}
      book={book}
      title="Have you read the Bible before?"
      words="Either answer is a good one. It decides where Today begins, and it stays on this device: there is no account, and nothing is sent anywhere."
      choices={NEW}
      onPick={(newcomer) => {
        set({ newcomer });
        // The text is turned there behind the welcome, so that Read begins where Today does.
        if (newcomer && begins !== null) void useReader.getState().goTo(begins, false);
        setStep(2);
      }}
      onSkip={() => setStep(2)}
    />
  ) : step === 2 ? (
    <Step
      key={2}
      at={2}
      of={of}
      book={book}
      title="How do you like to take it in?"
      words="Today puts that first. All three are always there, and Settings changes it."
      choices={WAYS}
      onPick={(first) => {
        set({ first });
        afterWay();
      }}
      onSkip={afterWay}
    />
  ) : (
    <Step
      key={3}
      at={3}
      of={of}
      book={book}
      title="Would you like a reminder each day?"
      words="One notice a day with the day’s verse, at eight in the morning. It says nothing of days missed, and it stops by itself when Sinai has not been opened for two weeks."
      choices={REMIND}
      onPick={(on) => {
        // Yes asks the phone's leave now; no leaves it off, to be turned on in Settings.
        if (on) useReminder.getState().set({ on: true });
        finish();
      }}
      onSkip={finish}
    />
  );
}

function Step<T>({
  at,
  of,
  book,
  title,
  words,
  choices,
  onPick,
  onSkip,
}: {
  at: number;
  /** How many questions there are. */
  of: number;
  /** The book being read, whose part of the Bible colours the page. */
  book: string;
  title: string;
  words: string;
  choices: readonly Choice<T>[];
  onPick: (value: T) => void;
  onSkip: () => void;
}) {
  const step = useRef<HTMLElement>(null);
  // The button pressed is gone with the step before: the keyboard goes on from this one.
  useEffect(() => {
    if (at > 1) step.current?.focus({ preventScroll: true });
  }, [at]);
  return (
    <section ref={step} className="welcome chapter-enter" aria-label="Welcome" tabIndex={-1}>
      <PlaceHead title={title} date={`Welcome to Sinai · ${at} of ${of}`} />
      <p className="welcome-words">{words}</p>
      <ul className="today-list">
        {choices.map(({ title: name, note, icon: Icon, value }) => (
          <TodayRow
            key={name}
            book={book}
            label={name}
            title={name}
            note={note}
            icon={<Icon size={18} strokeWidth={1.75} />}
            side={<ArrowRight className="today-arrow" size={18} strokeWidth={1.75} />}
            onPress={() => onPick(value)}
          />
        ))}
      </ul>
      <button type="button" className="today-way welcome-skip" onClick={onSkip}>
        Skip
      </button>
    </section>
  );
}

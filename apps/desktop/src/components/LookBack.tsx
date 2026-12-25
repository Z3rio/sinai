import { ArrowRight, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useCountsDays } from "../appearance";
import { bookName } from "../navigation";
import { localDate } from "../progress";
import { recall, remember } from "../remember";
import {
  type LookBack,
  lookBackOf,
  offeredPeriod,
  periodName,
  periodOf,
  worthOffering,
} from "../stats";
import type { Book, ReadChapter } from "../types";
import { useView } from "../workspace/pane";
import { usePicture } from "./VersePicture";

const count = new Intl.NumberFormat("en-GB");
const plural = (number: number, one: string) =>
  `${count.format(number)} ${number === 1 ? one : `${one}s`}`;

/**
 * Opens a look back as a picture, in the colour of the part of the Bible most was read in, or
 * where no book leads, of the part being read.
 */
function useShow(books: readonly Book[]) {
  const reading = useView("reading").location.book;
  const counted = useCountsDays();
  return (back: LookBack) =>
    usePicture.getState().show({
      // A reader who has the days in a row left out has none on the picture either.
      back: counted ? back : { ...back, row: 0 },
      book: back.most?.code ?? reading,
      most: back.most === null ? null : bookName(books, back.most.code),
    });
}

interface Props {
  books: readonly Book[];
  read: readonly ReadChapter[];
  now: number;
}

/**
 * The look back offered unasked, when it is worth having: the year around its end, a month in
 * the first days of the next, and only with enough read in it. The cross puts it away, for that
 * year or month, on this device. Nothing is said of what was not read.
 */
export function LookBackOffer({ books, read, now }: Props) {
  const today = localDate(now);
  const back = useMemo(() => {
    const period = offeredPeriod(today);
    return period === null ? null : lookBackOf(books, read, period, today);
  }, [books, read, today]);
  const [away, setAway] = useState(() => recall<string>("look-back"));
  const show = useShow(books);
  const heading = useId();
  if (back === null || !worthOffering(back) || away === back.period.id) return null;
  const { period } = back;
  return (
    <section className="home-panel look-back" aria-labelledby={heading}>
      <h2 id={heading} className="home-heading">
        A look back
      </h2>
      <p className="look-back-title">
        Your {period.kind === "year" ? period.id : periodName(period).split(" ")[0]} in Sinai
      </p>
      <p className="look-back-note">
        {plural(back.chapters, "chapter")} on {plural(back.read, "day")}, as a picture to keep or
        share.
      </p>
      <button type="button" className="today-way" onClick={() => show(back)}>
        See it
        <ArrowRight className="today-way-arrow" size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="look-back-away"
        aria-label="Not now"
        title="Not now"
        onClick={() => {
          remember("look-back", period.id);
          setAway(period.id);
        }}
      >
        <X size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </section>
  );
}

/** This month and this year as pictures, whenever they are wanted: those with something read. */
export function LookBackWays({ books, read, now }: Props) {
  const today = localDate(now);
  const backs = useMemo(
    () =>
      (["month", "year"] as const)
        .map((kind) => lookBackOf(books, read, periodOf(kind, today), today))
        .filter((back) => back.chapters > 0),
    [books, read, today],
  );
  const show = useShow(books);
  if (backs.length === 0) return null;
  return (
    <section className="home-panel" aria-labelledby="stats-picture">
      <h2 id="stats-picture" className="home-heading">
        As a picture
      </h2>
      <p className="look-back-note">Your reading so far, to keep or share.</p>
      <div className="look-back-ways">
        {backs.map((back) => (
          <button
            key={back.period.id}
            type="button"
            className="today-way"
            onClick={() => show(back)}
          >
            {back.period.kind === "month" ? "This month" : "This year"}
          </button>
        ))}
      </div>
    </section>
  );
}

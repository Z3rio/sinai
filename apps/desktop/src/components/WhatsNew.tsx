import { ArrowRight, X } from "lucide-react";
import { useEffect } from "react";
import { type NewsLine, useNews } from "../news";
import { showPlace } from "../places";
import { useSettings } from "../settings";

function go(to: NonNullable<NewsLine["to"]>) {
  if ("place" in to) showPlace(to.place);
  else useSettings.getState().show(to.settings);
}

/**
 * What is new in this version, once after the app has changed to it: two or three lines over
 * Today's list, each with a way to the thing. It stays for the visit, or until it is put away,
 * and is not there the next time the app opens.
 */
export function WhatsNew() {
  const news = useNews((state) => state.news);
  const shown = useNews((state) => state.shown);
  const dismiss = useNews((state) => state.dismiss);
  useEffect(() => {
    if (news !== null) shown();
  }, [news, shown]);
  if (news === null) return null;
  const name = `New in ${news.version}`;
  return (
    <section className="today-news" aria-label={name}>
      <p className="today-news-head caps">{name}</p>
      <button type="button" className="today-news-close" aria-label="Put away" onClick={dismiss}>
        <X size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <ul>
        {news.lines.map(({ text, way, to }) => (
          <li key={text}>
            <span>{text}</span>
            {way === undefined || to === undefined ? null : (
              <button type="button" className="today-news-way" onClick={() => go(to)}>
                {way}
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

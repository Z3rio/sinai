import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useReader } from "../store";
import { useUpdates } from "../updates";
import { SinaiMark } from "./SinaiMark";

/** Whether the About Sinai card is open. */
export const useAbout = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

/** What the app is built from and owes credit to, besides the translations it has. */
const CREDITS: { heading: string; lines: string[] }[] = [
  {
    heading: "Commentaries",
    lines: [
      "Matthew Henry's Concise Commentary and Jamieson, Fausset and Brown, public domain, from the CrossWire Bible Society.",
    ],
  },
  {
    heading: "Cross-references",
    lines: [
      "Cross References by OpenBible.info (CC BY 4.0), most of them from the Treasury of Scripture Knowledge, public domain.",
    ],
  },
  {
    heading: "Headings",
    lines: [
      "The section headings over the King James Version are the Berean Standard Bible's, public domain.",
    ],
  },
  {
    heading: "Themes",
    lines: [
      "Nave's Topical Bible by Orville J. Nave, public domain, from the CrossWire Bible Society.",
      "Which verses come first was chosen for Sinai, with the votes for OpenBible.info's cross-references (CC BY 4.0).",
    ],
  },
  {
    heading: "Who said it",
    lines: [
      "Recall's speakers are from Glyssen's list of who speaks in each verse, Copyright (c) 2014-2020 SIL LSDev and Faith Comes By Hearing, MIT License.",
    ],
  },
  {
    heading: "Hebrew and Greek",
    lines: [
      "James Strong's dictionaries of the Hebrew (1894) and Greek (1890) words, public domain, in the XML of Open Scriptures, David Troidl and Ulrik Petersen.",
    ],
  },
  {
    heading: "People and places",
    lines: [
      "TIPNR, data created by www.STEPBible.org based on work at Tyndale House Cambridge (CC BY 4.0).",
      "Bible Geocoding Data by OpenBible.info (CC BY 4.0).",
      "Easton's Bible Dictionary and Hitchcock's Bible Names Dictionary, public domain.",
      "The map is made with Natural Earth, public domain.",
    ],
  },
  {
    heading: "Type and icons",
    lines: [
      "Literata by TypeTogether, Inter by Rasmus Andersson and Noto Serif Hebrew by Google, under the SIL Open Font License.",
      "Lucide icons, under the ISC licence.",
    ],
  },
];

/** The app's name, mark, version and licence, and the credits for what it is made from. */
export function AboutDialog() {
  const open = useAbout((state) => state.open);
  const setOpen = useAbout((state) => state.setOpen);
  const modules = useReader((state) =>
    state.library.status === "ready" ? state.library.modules : null,
  );
  const [version, setVersion] = useState<string | null>(null);
  const done = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    done.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    // Outside the app's own window (a test, later a browser) there is no version to ask for.
    getVersion().then(setVersion, () => setVersion(null));
    return () => {
      window.removeEventListener("keydown", onKey);
      if (before instanceof HTMLElement) before.focus();
    };
  }, [open, setOpen]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center px-4 pt-[12vh]">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={() => setOpen(false)}
        className="scrim absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="about pop relative flex max-h-[76vh] w-full max-w-[440px] flex-col rounded-2xl border border-line-strong bg-raised shadow-[var(--shadow-pop)]"
      >
        <div className="min-h-0 overflow-y-auto px-6 pt-6 pb-2">
          <div className="flex items-center gap-3.5">
            <SinaiMark width={46} className="flex-none text-ink" />
            <div>
              <h2 id="about-title" className="font-semibold text-[17px] text-ink leading-tight">
                Sinai
              </h2>
              {version === null ? null : (
                <p className="text-[12.5px] text-faint tabular-nums">Version {version}</p>
              )}
            </div>
          </div>
          <p className="mt-4 text-[13px] text-muted leading-relaxed">
            A Bible to read and study. It works offline, with no account, and nothing about you
            leaves this device unless you turn on sync. Free software under the GNU General Public
            License, version 3 or later.
          </p>
          {/* The address itself, so it can be typed where the system cannot open it. */}
          <p className="mt-2 text-[13px] text-muted leading-relaxed">
            Help and questions:{" "}
            <a
              className="about-link"
              href="https://www.sinaibible.com/support"
              target="_blank"
              rel="noreferrer"
            >
              www.sinaibible.com/support
            </a>
          </p>
          <Updates />

          <h3 className="about-heading">Translations</h3>
          {modules === null || modules.length === 0 ? (
            <p className="about-line">None yet.</p>
          ) : (
            <ul>
              {modules.map((module) => (
                <li key={module.id} className="about-line">
                  <span className="text-ink">{module.name}</span>, {inSentence(module.license)}
                  {module.source === null ? "" : `. ${module.source.replace(/\.$/, "")}`}.
                </li>
              ))}
            </ul>
          )}
          {CREDITS.map((credit) => (
            <section key={credit.heading}>
              <h3 className="about-heading">{credit.heading}</h3>
              <ul>
                {credit.lines.map((line) => (
                  <li key={line} className="about-line">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <footer className="sync-foot">
          <button
            ref={done}
            type="button"
            className="sync-primary ml-auto"
            onClick={() => setOpen(false)}
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}

/** On a computer: whether Sinai looks for new versions, and a way to look now. */
function Updates() {
  const here = useUpdates((state) => state.here);
  const auto = useUpdates((state) => state.auto);
  const available = useUpdates((state) => state.available);
  const checking = useUpdates((state) => state.checking);
  const installing = useUpdates((state) => state.installing);
  const message = useUpdates((state) => state.message);
  const { setAuto, check, install } = useUpdates.getState();
  if (!here) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
      <label className="flex items-center gap-2 text-muted">
        <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
        Look for updates when Sinai starts
      </label>
      {available === null ? (
        <button
          type="button"
          className="bar-button ml-auto px-2"
          disabled={checking}
          onClick={() => void check()}
        >
          {checking ? "Looking…" : "Check now"}
        </button>
      ) : (
        <button
          type="button"
          className="bar-button ml-auto px-2 text-ink"
          disabled={installing}
          onClick={() => void install()}
        >
          {installing ? "Updating…" : `Update to ${available.version}`}
        </button>
      )}
      <p aria-live="polite" className="w-full text-faint">
        {message}
      </p>
    </div>
  );
}

/** "Public Domain" reads as "public domain" inside a sentence; a licence's own name stays. */
function inSentence(license: string): string {
  return license === "Public Domain" ? "public domain" : license;
}

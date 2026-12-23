import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";
import { useReader } from "../store";
import { useUpdates } from "../updates";
import { Setting, Toggle } from "./Setting";
import { SinaiMark } from "./SinaiMark";

/** What the app is built from and owes credit to, besides the translations it has. */
const CREDITS: { heading: string; lines: string[] }[] = [
  {
    heading: "Commentaries",
    lines: [
      "Matthew Henry's Concise Commentary and Jamieson, Fausset and Brown, public domain, from the CrossWire Bible Society.",
    ],
  },
  {
    heading: "Guides and introductions",
    lines: [
      "The guides to the chapters and the introductions to the books were written for Sinai. You may share and change them if you credit Sinai and pass them on under the same licence (CC BY-SA 4.0).",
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
      "The speakers in Recall and in reading aloud are from Glyssen's list of who speaks in each verse, Copyright (c) 2014-2020 SIL LSDev and Faith Comes By Hearing, MIT License.",
    ],
  },
  {
    heading: "Natural voices",
    lines: [
      "Phonon by Gradium, under the Apache License 2.0. The speech is made by a computer, on this device.",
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

/** The app's name, mark, version and licence, its updates, and the credits for what it is made from. */
export function AboutPage() {
  const modules = useReader((state) =>
    state.library.status === "ready" ? state.library.modules : null,
  );
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    // Outside the app's own window (a test) there is no version to ask for.
    getVersion().then(setVersion, () => {});
  }, []);

  return (
    <>
      <div className="mt-1 flex items-center gap-3.5">
        <SinaiMark width={46} className="flex-none text-ink" />
        <div>
          <p className="font-semibold text-[17px] text-ink leading-tight">Sinai</p>
          {version === null ? null : (
            <p className="text-[12.5px] text-faint tabular-nums">Version {version}</p>
          )}
        </div>
      </div>
      <p className="settings-words mt-4">
        A Bible to read and study. It works offline, with no account, and nothing about you leaves
        this device unless you turn on sync. Free software under the GNU General Public License,
        version 3 or later.
      </p>
      {/* The address itself, so it can be typed where the system cannot open it. */}
      <p className="settings-words mt-2">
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
    </>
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
    <div className="mt-4">
      <Toggle
        title="Look for updates"
        detail="Once a day at most, while Sinai is open. A new version shows as a button at the top of the window."
        on={auto}
        onChange={setAuto}
      />
      <Setting title="Updates" detail={message ?? "Nothing is installed until you press Update."}>
        {available === null ? (
          <button
            type="button"
            className="setting-button"
            disabled={checking}
            onClick={() => void check()}
          >
            {checking ? "Looking…" : "Check now"}
          </button>
        ) : (
          <button
            type="button"
            className="sync-primary"
            disabled={installing}
            onClick={() => void install()}
          >
            {installing ? "Updating…" : `Update to ${available.version}`}
          </button>
        )}
      </Setting>
    </div>
  );
}

/** "Public Domain" reads as "public domain" inside a sentence; a licence's own name stays. */
function inSentence(license: string): string {
  return license === "Public Domain" ? "public domain" : license;
}

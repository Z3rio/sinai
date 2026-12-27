import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Headphones,
  House,
  Library,
  type LucideIcon,
  Palette,
} from "lucide-react";
import { type ComponentType, useEffect } from "react";
import { canAddBibles } from "../api";
import { useAppearance } from "../appearance";
import { useCompact } from "../compact";
import { fetchSize, useKept } from "../film/kept";
import { useNaturalVoices } from "../naturalVoices";
import { localDate } from "../progress";
import { canRemind, onIphone, useReminder } from "../reminder";
import { type SettingsPage, useSettings } from "../settings";
import { useSpeech, watchVoices } from "../speech";
import { useReader } from "../store";
import { useSync } from "../sync";
import { type TakenIn, useWelcome } from "../welcome";
import { zoomsWindow } from "../zoom";
import { AboutPage } from "./AboutPage";
import { LAYOUTS, LOOKS, THEMES, useTextShape, WIDTHS, ZoomSteps } from "./AppearanceMenu";
import { Sheet } from "./Dock";
import { Modal } from "./Modal";
import { SpeedChoice, VoiceChoice } from "./ReadAloud";
import { DayTime } from "./ReadingPlan";
import { Segments } from "./Segments";
import { Setting, Toggle } from "./Setting";
import { SinaiMark } from "./SinaiMark";
import { SyncPage } from "./SyncPage";
import { TranslationList } from "./TranslationMenu";

const PAGES: { id: SettingsPage; label: string; icon?: LucideIcon; Page: ComponentType }[] = [
  { id: "reading", label: "Reading", icon: BookOpenText, Page: ReadingPage },
  { id: "look", label: "Appearance", icon: Palette, Page: LookPage },
  { id: "today", label: "Today", icon: House, Page: TodayPage },
  { id: "bibles", label: "Bibles", icon: Library, Page: BiblesPage },
  { id: "aloud", label: "Read aloud", icon: Headphones, Page: AloudPage },
  { id: "sync", label: "Sync", icon: Cloud, Page: SyncPage },
  { id: "about", label: "About Sinai", Page: AboutPage },
];

/** Everything the reader can choose: a window on a computer, a sheet on a phone. */
export function Settings() {
  const open = useSettings((state) => state.open);
  const compact = useCompact();
  if (!open) return null;
  return compact ? <SettingsSheet /> : <SettingsWindow />;
}

/** The pages down the left, the one chosen at the right. */
function SettingsWindow() {
  const chosen = useSettings((state) => state.page);
  const { show, close } = useSettings.getState();
  const page = PAGES.find(({ id }) => id === chosen) ?? PAGES[0];

  if (page === undefined) return null;
  return (
    <Modal label="Settings" className="settings" onClose={close}>
      <nav className="settings-pages" aria-label="Settings">
        <h2>Settings</h2>
        {PAGES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={id === page.id ? "page" : undefined}
            onClick={() => show(id)}
          >
            <span className="settings-icon">
              {Icon === undefined ? (
                <SinaiMark width={18} />
              ) : (
                <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
              )}
            </span>
            {label}
          </button>
        ))}
      </nav>
      {/* Each page opens at its top, not where the last one was scrolled to. */}
      <section key={page.id} className="settings-page" aria-labelledby="settings-title">
        <h3 id="settings-title">{page.label}</h3>
        <page.Page />
      </section>
    </Modal>
  );
}

/** The list of pages first; each opens in its place, with the way back above it. */
function SettingsSheet() {
  const chosen = useSettings((state) => state.page);
  const syncing = useSync((state) => state.status?.server != null);
  const { show, close } = useSettings.getState();
  const page = PAGES.find(({ id }) => id === chosen);
  return (
    <Sheet key={chosen} label="Settings" onClose={close} tall>
      {page === undefined ? null : (
        <button type="button" className="settings-back" onClick={() => show()}>
          <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Settings
        </button>
      )}
      <div className="sheet-head">
        <h2 className="sheet-title">{page?.label ?? "Settings"}</h2>
        <button type="button" className="sheet-done" onClick={close}>
          Done
        </button>
      </div>
      <div className="settings-sheet">
        {page === undefined ? (
          PAGES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className="sheet-row" onClick={() => show(id)}>
              <span className="settings-icon">
                {Icon === undefined ? (
                  <SinaiMark width={22} />
                ) : (
                  <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                )}
              </span>
              <span className="flex-1">{label}</span>
              {id === "sync" ? (
                <span className="text-faint">{syncing ? "On" : "Set up"}</span>
              ) : null}
              <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="text-faint" />
            </button>
          ))
        ) : (
          <page.Page />
        )}
      </div>
    </Sheet>
  );
}

function ReadingPage() {
  const compact = useCompact();
  const { wordsOfJesus, headings, set } = useAppearance();
  const { layout, width, setText } = useTextShape();
  const whole = zoomsWindow();
  return (
    <>
      <Setting
        title={whole ? "Zoom" : "Text size"}
        detail={
          whole
            ? "Everything in the window, larger or smaller."
            : "What you read: the Bible, your notes and the commentaries."
        }
      >
        <ZoomSteps />
      </Setting>
      <Setting title="Text" detail="Each verse on a line of its own, or as in a printed book.">
        <Segments
          options={LAYOUTS}
          value={layout}
          onChange={(value) => setText({ layout: value })}
        />
      </Setting>
      {/* A phone has no room to choose. */}
      {compact ? null : (
        <Setting title="Text width" detail="How far across the page the lines may run.">
          <Segments
            options={WIDTHS}
            value={width}
            onChange={(value) => setText({ width: value })}
          />
        </Setting>
      )}
      <Toggle
        title="Words of Jesus in red"
        detail="As in a red-letter Bible: red marks what he says, and nothing else."
        on={wordsOfJesus === "red"}
        onChange={(on) => set({ wordsOfJesus: on ? "red" : "plain" })}
      />
      <Toggle
        title="Section headings"
        detail="What each part is about, over the text: “The Baptism of Jesus”."
        on={headings === "shown"}
        onChange={(on) => set({ headings: on ? "shown" : "hidden" })}
      />
    </>
  );
}

function LookPage() {
  const compact = useCompact();
  const { theme, look, grain, set } = useAppearance();
  return (
    <>
      <Setting title="Theme" detail="Light, dark, or as the device is set.">
        <Segments options={THEMES} value={theme} onChange={(value) => set({ theme: value })} />
      </Setting>
      <Toggle
        title="Paper grain"
        detail="A fine texture over the page, as of paper."
        on={grain === "on"}
        onChange={(on) => set({ grain: on ? "on" : "off" })}
      />
      {compact ? null : (
        <Setting title="Window" detail="The page as a card on tinted ground, or out to the edges.">
          <Segments options={LOOKS} value={look} onChange={(value) => set({ look: value })} />
        </Setting>
      )}
    </>
  );
}

const TAKEN_IN: { value: TakenIn; label: string }[] = [
  { value: "read", label: "Read" },
  { value: "listen", label: "Listen" },
  { value: "watch", label: "Watch" },
];

/**
 * What Today begins with, and what the reading is given back: the days in a row, and the moment
 * a chapter is finished.
 */
function TodayPage() {
  const { streak, moment, set } = useAppearance();
  const first = useWelcome((state) => state.first);
  const setWelcome = useWelcome((state) => state.set);
  return (
    <>
      <Setting
        title="First on Today"
        detail="How you like to take the Bible in: the day’s chapter to read, the same chapter read aloud, or a film first where there is one."
      >
        <Segments
          options={TAKEN_IN}
          value={first}
          onChange={(value) => setWelcome({ first: value })}
        />
      </Setting>
      <Setting
        title="Time for a day"
        detail="How long a day with Sinai may take. A reading plan is spread for it, and Today keeps to it: what does not fit waits below the list. A plan you follow keeps its place."
        wide
      >
        <DayTime today={localDate(Date.now())} />
      </Setting>
      <Toggle
        title="Days in a row"
        detail="A flame and a count of the days you have read one after another: on Today, on Stats, among the milestones and when a chapter is finished. The days you have read are kept and shown either way."
        on={streak === "shown"}
        onChange={(on) => set({ streak: on ? "shown" : "hidden" })}
      />
      <Toggle
        title="The finished chapter"
        detail="A moment when you mark a chapter as read: how far the book has come, and the way on."
        on={moment === "on"}
        onChange={(on) => set({ moment: on ? "on" : "off" })}
      />
      {canRemind() ? <Reminder /> : null}
    </>
  );
}

/** The day's reminder, where the phone can show one: off until asked for, then its hour. */
function Reminder() {
  const { on, at, allowed, set, look } = useReminder();
  useEffect(look, [look]);
  return (
    <>
      <Toggle
        title="A reminder each day"
        detail="One notice a day with the day’s verse, at an hour you choose. It says nothing of days missed, and it stops by itself when Sinai has not been opened for two weeks."
        on={on}
        onChange={(on) => set({ on })}
      />
      {on ? (
        <Setting
          title="The hour"
          detail="By the phone’s clock. A day you have already read is left alone."
        >
          <input
            type="time"
            className="sync-field setting-time"
            aria-label="The hour of the reminder"
            value={at}
            onChange={(event) => {
              // Emptied, the field keeps the hour it had.
              if (event.target.value !== "") set({ at: event.target.value });
            }}
          />
        </Setting>
      ) : null}
      {on && !allowed ? (
        <p className="settings-words">
          The phone does not let Sinai show notices. Allow them in the phone’s settings, under{" "}
          {onIphone() ? "Notifications" : "Apps"} and Sinai.
        </p>
      ) : null}
    </>
  );
}

function BiblesPage() {
  const library = useReader((state) => state.library);
  const lead = useReader((state) => state.lead);
  if (library.status !== "ready") return null;
  return (
    <>
      <p className="settings-words">
        Press a Bible to read it.
        {canAddBibles()
          ? " You can add your own from a file: an e-Sword Bible (.bblx or .bbli) or a SWORD module (.zip)."
          : null}
      </p>
      <div className="settings-list">
        <TranslationList info={library.info} modules={library.modules} pane={lead} />
      </div>
    </>
  );
}

function AloudPage() {
  const { available, markHeard, setMarkHeard } = useSpeech();
  // The reader keeps the voices current, but it may not be on screen: a phone's home has none.
  useEffect(() => {
    void useNaturalVoices.getState().load();
    return watchVoices();
  }, []);
  if (!available) {
    return (
      <p className="settings-words">
        There are no voices on this device that speak without the internet. They are added in the
        system's speech settings; then open Sinai again.
      </p>
    );
  }
  return (
    <>
      <Setting title="Speed" detail="How fast the chapter is read.">
        <SpeedChoice />
      </Setting>
      <Toggle
        title="Mark as read after listening"
        detail="A chapter you have heard from beginning to end is marked as read by itself."
        on={markHeard === true}
        onChange={setMarkHeard}
      />
      <div className="settings-list">
        <VoiceChoice />
      </div>
      <KeptFilms />
    </>
  );
}

/**
 * The films fetched to this device, together: what they weigh, and a way to take them off. The
 * ones that came with the app are not among them. A browser, which fetches none, has no such row.
 */
function KeptFilms() {
  const films = useKept((state) => state.films);
  useEffect(() => {
    void useKept.getState().load();
  }, []);
  if (films.length === 0) return null;
  const kept = films.filter((film) => film.kept);
  const size = kept.reduce((sum, film) => sum + film.size, 0);
  return (
    <Setting
      title="Films on this device"
      detail={
        kept.length === 0
          ? "None fetched yet. A film that did not come with Sinai is fetched once, the first time you watch it, and kept here."
          : `${kept.length} fetched, ${fetchSize(size)}. A film taken off is fetched again the next time you watch it.`
      }
    >
      <button
        type="button"
        className="setting-button"
        disabled={kept.length === 0}
        onClick={() => void useKept.getState().remove()}
      >
        Remove
      </button>
    </Setting>
  );
}

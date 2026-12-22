import { Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import * as api from "../api";
import { useSync } from "../sync";
import { when } from "./NotesPanel";
import { Segments } from "./Segments";

/** Setting up sync, and seeing how it stands. */
export function SyncPage() {
  const syncing = useSync((state) => state.status?.server != null);
  // A key made a moment ago is shown straight away, so it can be written down.
  const [fresh, setFresh] = useState(false);
  return syncing ? <Syncing fresh={fresh} /> : <SetUp onMade={() => setFresh(true)} />;
}

const KEYS = [
  { value: "new", label: "New sync key" },
  { value: "mine", label: "Use a key I have" },
] as const;

function SetUp({ onMade }: { onMade: () => void }) {
  const start = useSync((state) => state.start);
  const [server, setServer] = useState("");
  const [kind, setKind] = useState<"new" | "mine">("new");
  const haveKey = kind === "mine";
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const failed = await start(server, haveKey ? key : null);
    setBusy(false);
    if (failed === null) {
      if (!haveKey) onMade();
    } else setProblem(failed);
  };

  return (
    <form onSubmit={(event) => void submit(event)}>
      <div>
        <p className="settings-words">
          Keep your notes and highlights the same on every device. They are locked before they leave
          this one, so the sync server only ever holds what it cannot read.
        </p>

        <label className="sync-label" htmlFor="sync-server">
          Server address
        </label>
        <input
          id="sync-server"
          className="sync-field"
          placeholder="your-sync.vercel.app"
          spellCheck={false}
          autoComplete="off"
          value={server}
          onChange={(event) => setServer(event.target.value)}
        />

        <fieldset className="mt-4" aria-label="Sync key">
          <Segments options={KEYS} value={kind} onChange={setKind} />
        </fieldset>
        {haveKey ? (
          <>
            <label className="sync-label" htmlFor="sync-key">
              Sync key from your other device
            </label>
            <input
              id="sync-key"
              className="sync-field sync-key"
              placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
              spellCheck={false}
              autoComplete="off"
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
          </>
        ) : (
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-faint">
            For your first device. A new key is made here; you enter it on your other devices.
          </p>
        )}

        <p role="alert" className="mt-3 min-h-[1lh] text-[12.5px] text-muted">
          {problem}
        </p>
      </div>
      <footer className="sync-foot">
        <button
          type="submit"
          className="sync-primary"
          disabled={busy || server.trim() === "" || (haveKey && key.trim() === "")}
        >
          {busy ? "Connecting…" : "Start syncing"}
        </button>
      </footer>
    </form>
  );
}

function Syncing({ fresh }: { fresh: boolean }) {
  const status = useSync((state) => state.status);
  const running = useSync((state) => state.running);
  const problem = useSync((state) => state.problem);
  const syncNow = useSync((state) => state.syncNow);
  const stop = useSync((state) => state.stop);
  const deleteSynced = useSync((state) => state.deleteSynced);
  const [key, setKey] = useState<string | null>(null);
  const [shown, setShown] = useState(fresh);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<"stop" | "delete" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [undeleted, setUndeleted] = useState<string | null>(null);

  useEffect(() => {
    void api.syncKey().then(setKey);
  }, []);

  useEffect(() => {
    if (fresh) setShown(true);
  }, [fresh]);

  const server = status?.server ?? "";
  const host = (() => {
    try {
      return new URL(server).host;
    } catch {
      return server;
    }
  })();

  return (
    <>
      <div>
        <div className="mt-1 flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
          <span
            aria-hidden="true"
            className={`size-2 flex-none rounded-full ${problem === null ? "bg-accent" : "bg-faint"}`}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">{host}</p>
            <p aria-live="polite" className="text-[12px] text-faint">
              {running
                ? "Syncing…"
                : problem !== null
                  ? problem
                  : status?.last == null
                    ? "Not synced yet"
                    : `Synced ${when(status.last)}`}
            </p>
          </div>
          <button
            type="button"
            className="bar-button flex-none gap-1.5 px-2.5"
            disabled={running}
            onClick={() => void syncNow()}
          >
            <RefreshCw
              size={13}
              strokeWidth={1.9}
              aria-hidden="true"
              className={running ? "animate-spin" : ""}
            />
            Sync now
          </button>
        </div>

        <p className="sync-label">Sync key</p>
        <div className="flex items-center gap-1">
          <output className="sync-field sync-key flex items-center" aria-label="Sync key">
            {key === null ? "" : shown ? key : key.replace(/[^-]/g, "•")}
          </output>
          <button
            type="button"
            className="icon-button flex-none"
            aria-label={shown ? "Hide the key" : "Show the key"}
            title={shown ? "Hide" : "Show"}
            onClick={() => setShown(!shown)}
          >
            {shown ? (
              <EyeOff size={15} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="icon-button flex-none"
            aria-label="Copy the key"
            title={copied ? "Copied" : "Copy"}
            onClick={() => {
              if (key === null) return;
              void navigator.clipboard?.writeText(key).then(() => setCopied(true));
            }}
          >
            <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <p className={`mt-2 text-[12.5px] leading-relaxed ${fresh ? "text-muted" : "text-faint"}`}>
          {fresh ? "Write this key down. " : ""}
          Enter it on your other devices to sync them with this one. Keep it somewhere safe: without
          it nobody can read your synced notes, not even the server.
        </p>
        <p aria-live="polite" className="mt-1 min-h-[1lh] text-[12px] text-faint">
          {copied ? "Copied." : ""}
        </p>
        {/* No room is kept for this: it moves the buttons from under a second click. */}
        <p role="alert" className="text-[12.5px] leading-relaxed text-muted">
          {confirming === "delete"
            ? "This deletes the copy of your notes on the server, for good. Your notes stay on every device, but none of them sync any more."
            : undeleted}
        </p>
      </div>
      <footer className="sync-foot">
        <button
          type="button"
          className={`bar-button px-3 ${confirming === "delete" ? "text-ink" : ""}`}
          disabled={running || deleting}
          onBlur={() => setConfirming(null)}
          onClick={() => {
            if (confirming !== "delete") {
              setUndeleted(null);
              setConfirming("delete");
              return;
            }
            setConfirming(null);
            setDeleting(true);
            void deleteSynced().then((failed) => {
              setDeleting(false);
              setUndeleted(failed);
            });
          }}
        >
          {deleting
            ? "Deleting…"
            : confirming === "delete"
              ? "Delete it for good?"
              : "Delete from the server"}
        </button>
        <button
          type="button"
          className={`bar-button px-3 ${confirming === "stop" ? "text-ink" : ""}`}
          disabled={deleting}
          onBlur={() => setConfirming(null)}
          onClick={() => {
            if (confirming === "stop") void stop();
            else setConfirming("stop");
          }}
        >
          {confirming === "stop" ? "Turn off sync here?" : "Turn off sync"}
        </button>
      </footer>
    </>
  );
}

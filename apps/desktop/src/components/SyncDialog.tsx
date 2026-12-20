import { Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import * as api from "../api";
import { useSync } from "../sync";
import { when } from "./NotesPanel";

/** Setting up sync, and seeing how it stands. */
export function SyncDialog() {
  const open = useSync((state) => state.dialogOpen);
  const setDialogOpen = useSync((state) => state.setDialogOpen);
  const syncing = useSync((state) => state.status?.server != null);
  // A key made a moment ago is shown straight away, so it can be written down.
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDialogOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      setFresh(false);
      if (before instanceof HTMLElement) before.focus();
    };
  }, [open, setDialogOpen]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center px-4 pt-[14vh]">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={() => setDialogOpen(false)}
        className="scrim absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sync-title"
        className="sync-dialog pop relative w-full max-w-[460px] rounded-2xl border border-line-strong bg-raised shadow-[var(--shadow-pop)]"
      >
        {syncing ? <Syncing fresh={fresh} /> : <SetUp onMade={() => setFresh(true)} />}
      </div>
    </div>
  );
}

function SetUp({ onMade }: { onMade: () => void }) {
  const start = useSync((state) => state.start);
  const setDialogOpen = useSync((state) => state.setDialogOpen);
  const [server, setServer] = useState("");
  const [haveKey, setHaveKey] = useState(false);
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
      <div className="px-6 pt-5">
        <h2 id="sync-title" className="text-[15px] font-semibold text-ink">
          Sync your notes
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          Keep your notes and highlights the same on every device. They are locked before they leave
          this one, so the sync server only ever holds what it cannot read.
        </p>

        <label className="sync-label" htmlFor="sync-server">
          Server address
        </label>
        <input
          id="sync-server"
          // biome-ignore lint/a11y/noAutofocus: the dialog exists to fill this in
          autoFocus
          className="sync-field"
          placeholder="your-sync.vercel.app"
          spellCheck={false}
          autoComplete="off"
          value={server}
          onChange={(event) => setServer(event.target.value)}
        />

        <fieldset className="m-0 mt-4 flex rounded-lg border-0 bg-hover p-0.5">
          <legend className="sr-only">Sync key</legend>
          {(
            [
              [false, "New sync key"],
              [true, "Use a key I have"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={haveKey === value}
              onClick={() => setHaveKey(value)}
              className={`h-7 flex-1 rounded-md text-[12.5px] transition-colors ${
                haveKey === value
                  ? "bg-raised font-medium text-ink shadow-[var(--shadow-chip)]"
                  : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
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
          type="button"
          className="bar-button ml-auto px-3"
          onClick={() => setDialogOpen(false)}
        >
          Cancel
        </button>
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
  const setDialogOpen = useSync((state) => state.setDialogOpen);
  const [key, setKey] = useState<string | null>(null);
  const [shown, setShown] = useState(fresh);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);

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
      <div className="px-6 pt-5">
        <h2 id="sync-title" className="text-[15px] font-semibold text-ink">
          Sync
        </h2>
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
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
      </div>
      <footer className="sync-foot">
        <button
          type="button"
          className={`bar-button px-3 ${confirming ? "text-ink" : ""}`}
          onBlur={() => setConfirming(false)}
          onClick={() => {
            if (confirming) void stop();
            else setConfirming(true);
          }}
        >
          {confirming ? "Turn off sync on this device?" : "Turn off sync"}
        </button>
        <button type="button" className="sync-primary ml-auto" onClick={() => setDialogOpen(false)}>
          Done
        </button>
      </footer>
    </>
  );
}

import { useEffect, useRef } from "react";
import { useCompact } from "./compact";
import { AboutDialog } from "./components/AboutDialog";
import { BookPage } from "./components/BookPage";
import { HomePage } from "./components/HomePage";
import { Palette } from "./components/Palette";
import { Reader } from "./components/Reader";
import { Sidebar } from "./components/Sidebar";
import { SinaiMark } from "./components/SinaiMark";
import { StudyDrawer } from "./components/StudyDrawer";
import { SyncDialog } from "./components/SyncDialog";
import { WindowBar } from "./components/WindowBar";
import { Workspace } from "./components/Workspace";
import { useSwipes } from "./gestures";
import { useNotes } from "./notes";
import { sectionOf } from "./sections";
import { useReader } from "./store";
import { TOOLS, useStudy } from "./study";
import { keepInSync } from "./sync";
import { lookForUpdates } from "./updates";
import { registerBuiltins } from "./workspace/builtins";
import { commandFor } from "./workspace/registry";

registerBuiltins();

export function App() {
  const library = useReader((state) => state.library);
  const start = useReader((state) => state.start);
  const sidebarOpen = useReader((state) => state.sidebarOpen);
  const sidebarView = useReader((state) => state.sidebarView);
  // On a phone the notes' state opens the drawer of study tools, at the tool used last.
  const notesOpen = useNotes((state) => state.panelOpen);
  const tool = useStudy((state) => state.tool);
  const page = useReader((state) => state.page);
  // A book's page wears the book's colour; home wears the colour of the place to go back to.
  const book = useReader((state) =>
    state.page.kind === "book" ? state.page.book : state.reading.location.book,
  );

  useEffect(() => {
    void start();
  }, [start]);

  useEffect(() => keepInSync(), []);
  useEffect(() => {
    void lookForUpdates();
  }, []);

  // On a phone the books and the study tools are drawers over the page: one at a time.
  const compact = useCompact();
  useEffect(() => {
    if (compact && notesOpen) useReader.setState({ sidebarOpen: false });
  }, [compact, notesOpen]);
  useEffect(() => {
    if (compact && sidebarOpen && useNotes.getState().panelOpen) {
      useNotes.getState().setPanelOpen(false);
    }
  }, [compact, sidebarOpen]);
  // There a finger pulls the drawers out from the edges and turns the chapter across the text.
  const shell = useRef<HTMLDivElement>(null);
  useSwipes(shell, compact);

  // The whole app wears the colour of the part of the Bible being read. The hue turns the
  // short way round the colour wheel, so going from one section to another never flashes
  // through the colours between them; it may therefore run past 360 or below 0.
  const hue = useRef<number | null>(null);
  useEffect(() => {
    const section = sectionOf({ code: book });
    const root = document.documentElement;
    const from = hue.current;
    const turn = from === null ? 0 : ((((section.hue - from) % 360) + 540) % 360) - 180;
    hue.current = from === null ? section.hue : from + turn;
    root.style.setProperty("--accent-h", String(hue.current));
    root.style.setProperty("--accent-c", String(section.chroma));
  }, [book]);

  // The keys of every command registered (see workspace/builtins.tsx).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const found = commandFor(event);
      if (found === undefined) return;
      event.preventDefault();
      found.run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      ref={shell}
      className="shell"
      // The window moves by the heads and, in Inset, by the ground around the page.
      data-tauri-drag-region
      data-sidebar={sidebarOpen ? "open" : "closed"}
      data-view={sidebarView}
      // On a computer the notes are a pane of the workspace; on a phone, the study drawer.
      data-notes={compact ? (notesOpen ? "open" : "closed") : undefined}
      data-workspace={compact ? undefined : ""}
    >
      {library.status === "ready" && !compact ? (
        <>
          <Sidebar books={library.books} />
          <div className="desk">
            <WindowBar />
            <Workspace />
          </div>
          <Palette books={library.books} />
          <SyncDialog />
          <AboutDialog />
        </>
      ) : library.status === "ready" ? (
        <>
          <Sidebar books={library.books} />
          {page.kind === "home" ? (
            <HomePage info={library.info} books={library.books} />
          ) : page.kind === "book" ? (
            // Each book's page opens at its top, not where the last one was left.
            <BookPage key={page.book} info={library.info} books={library.books} code={page.book} />
          ) : (
            <Reader info={library.info} books={library.books} />
          )}
          {compact && (sidebarOpen || notesOpen) ? (
            <button
              type="button"
              className="drawer-scrim"
              aria-label={sidebarOpen ? "Close the book list" : `Close ${TOOLS[tool].the}`}
              onClick={() => {
                if (sidebarOpen) useReader.getState().toggleSidebar();
                else useNotes.getState().setPanelOpen(false);
              }}
            />
          ) : null}
          <StudyDrawer books={library.books} />
          <Palette books={library.books} />
          <SyncDialog />
          <AboutDialog />
        </>
      ) : (
        <>
          <div className="sidebar" />
          <main className="pane">
            {library.status === "loading" ? (
              <div className="startup quiet-loading" role="status">
                <SinaiMark width={56} className="text-muted" />
                Loading…
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[44rem] px-14 pt-[108px]">
                <div role="alert" className="max-w-[520px] text-[14px]">
                  <SinaiMark width={40} className="mb-5 block text-muted" />
                  <h1 className="mb-2 font-semibold text-[20px] text-ink">
                    The Bible text isn't available
                  </h1>
                  <p className="text-muted">{library.message}</p>
                  <p className="mt-3 text-muted">
                    Build the module by running{" "}
                    <code className="rounded-[5px] bg-active px-1.5 py-0.5 text-[12.5px] text-ink">
                      pnpm modules
                    </code>{" "}
                    in the repository root, then restart the app.
                  </p>
                </div>
              </div>
            )}
          </main>
        </>
      )}
    </div>
  );
}

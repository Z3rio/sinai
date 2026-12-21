import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { chooseModule, openWindow } from "./api";
import { drawsOwnTitleBar, overlaysTitleBar } from "./components/WindowControls";
import { onNotebookWrite, writtenElsewhere } from "./notes";
import { useReader, viewOf } from "./store";
import { useWorkspace } from "./workspace/store";
import { textPanes } from "./workspace/wiring";

/*
 * The app's windows: the main one, and any window of its own a text was moved into
 * (remember.ts, src-tauri/src/own_windows.rs). They share one notebook, so a note, highlight or
 * mark made in one shows in the others: each tells the others when it writes, and reads the
 * notebook again when told. Only the main window syncs; it hears the others' writes too.
 *
 * They also share the translation being read, which search and the books go by: each window
 * takes it back for its own text when it comes to the front.
 */

const WRITTEN = "notebook-written";

const inApp = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Whether this is the app on a computer, which can open windows of its own. */
export const opensWindows = () => drawsOwnTitleBar() || overlaysTitleBar();

/**
 * Takes text pane `id` into a window of its own, at its place in its translation. The pane
 * leaves this window, unless it is the only text here.
 */
export async function takeOut(id: string): Promise<void> {
  const view = viewOf(useReader.getState(), id);
  const translation = view?.info?.id;
  if (view === undefined || translation === undefined) return;
  const leaves = textPanes() > 1;
  await openWindow(translation, view.reading.location);
  if (leaves) useWorkspace.getState().close(id);
}

/** Tells the other windows that the notebook changed, as after a sync brought changes in. */
export function tellOtherWindows(): void {
  if (inApp()) void emit(WRITTEN, getCurrentWebviewWindow().label);
}

/** Keeps this window's notes in step with the other windows'. Returns how to stop. */
export function joinWindows(): () => void {
  if (!inApp()) return () => {};
  const me = getCurrentWebviewWindow().label;
  const stopTelling = onNotebookWrite((here) => {
    if (here) void emit(WRITTEN, me);
  });
  const hearing = listen<string>(WRITTEN, ({ payload }) => {
    if (payload !== me) writtenElsewhere();
  });
  const onFront = () => {
    const { library } = useReader.getState();
    if (library.status === "ready") void chooseModule(library.info.id).catch(() => {});
  };
  window.addEventListener("focus", onFront);
  return () => {
    stopTelling();
    void hearing.then((stop) => stop());
    window.removeEventListener("focus", onFront);
  };
}

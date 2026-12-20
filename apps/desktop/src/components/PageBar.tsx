import { PanelLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useReader } from "../store";
import type { ModuleInfo } from "../types";
import { AppearanceMenu } from "./AppearanceMenu";
import { StudyButton } from "./StudyTools";
import { TranslationMenu } from "./TranslationMenu";

const NO_MODULES: readonly ModuleInfo[] = [];

/** The bar over the home screen and the book pages: the same controls as over the text. */
export function PageBar({ info, children }: { info: ModuleInfo; children: ReactNode }) {
  const sidebarOpen = useReader((state) => state.sidebarOpen);
  const toggleSidebar = useReader((state) => state.toggleSidebar);
  const modules = useReader((state) =>
    state.library.status === "ready" ? state.library.modules : NO_MODULES,
  );
  return (
    <header className="topbar" data-tauri-drag-region>
      <button
        type="button"
        className="icon-button"
        aria-label={sidebarOpen ? "Hide the book list" : "Show the book list"}
        aria-pressed={sidebarOpen}
        onClick={toggleSidebar}
      >
        <PanelLeft size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <div className="ml-1 flex h-7 min-w-0 items-center gap-2 px-2 text-muted">{children}</div>
      <div className="ml-auto flex flex-none items-center gap-0.5">
        <TranslationMenu info={info} modules={modules} />
        <StudyButton />
        <AppearanceMenu />
      </div>
    </header>
  );
}

import { useEffect } from "react";
import { Reader } from "./components/Reader";
import { Sidebar } from "./components/Sidebar";
import { useReader } from "./store";

export function App() {
  const library = useReader((state) => state.library);
  const start = useReader((state) => state.start);

  useEffect(() => {
    void start();
  }, [start]);

  return (
    <div className="flex h-full bg-canvas text-ink">
      {library.status === "ready" ? (
        <>
          <Sidebar books={library.books} />
          <Reader info={library.info} books={library.books} />
        </>
      ) : (
        <>
          <div className="w-[244px] flex-none border-line border-r bg-sidebar" />
          <main className="min-w-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[700px] px-14 pt-11">
              {library.status === "loading" ? (
                <p className="quiet-loading text-faint">Loading…</p>
              ) : (
                <div role="alert" className="max-w-[520px]">
                  <h1 className="mb-2 font-semibold text-[20px] text-ink">
                    The Bible text isn't available
                  </h1>
                  <p className="text-muted">{library.message}</p>
                  <p className="mt-3 text-muted">
                    Build the module by running{" "}
                    <code className="rounded bg-active px-1.5 py-0.5 text-[12.5px] text-ink">
                      pnpm modules
                    </code>{" "}
                    in the repository root, then restart the app.
                  </p>
                </div>
              )}
            </div>
          </main>
        </>
      )}
    </div>
  );
}
